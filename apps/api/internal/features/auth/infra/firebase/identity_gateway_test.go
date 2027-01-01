package authfirebase

import (
	"context"
	"errors"
	"net"
	"testing"
	"time"

	fbauth "firebase.google.com/go/v4/auth"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

type fakeFirebaseClient struct {
	idToken        *fbauth.Token
	idTokenErr     error
	sessionCookie  string
	cookieErr      error
	sessionToken   *fbauth.Token
	sessionErr     error
	revokeErr      error
	hasDeadline    bool
	lastDeadline   time.Time
	revokedUID     string
	capturedCookie string
}

func (f *fakeFirebaseClient) VerifyIDTokenAndCheckRevoked(ctx context.Context, _ string) (*fbauth.Token, error) {
	f.lastDeadline, f.hasDeadline = ctx.Deadline()
	return f.idToken, f.idTokenErr
}

func (f *fakeFirebaseClient) SessionCookie(ctx context.Context, _ string, _ time.Duration) (string, error) {
	f.lastDeadline, f.hasDeadline = ctx.Deadline()
	return f.sessionCookie, f.cookieErr
}

func (f *fakeFirebaseClient) VerifySessionCookieAndCheckRevoked(ctx context.Context, cookie string) (*fbauth.Token, error) {
	f.lastDeadline, f.hasDeadline = ctx.Deadline()
	f.capturedCookie = cookie
	return f.sessionToken, f.sessionErr
}

func (f *fakeFirebaseClient) RevokeRefreshTokens(ctx context.Context, uid string) error {
	f.lastDeadline, f.hasDeadline = ctx.Deadline()
	f.revokedUID = uid
	return f.revokeErr
}

type fakeNetError struct{}

func (fakeNetError) Error() string   { return "network timeout" }
func (fakeNetError) Timeout() bool   { return true }
func (fakeNetError) Temporary() bool { return true }

var _ net.Error = fakeNetError{}

func TestVerifyIDTokenTranslationAndErrors(t *testing.T) {
	t.Parallel()

	authTS := int64(1798891200)
	fc := &fakeFirebaseClient{
		idToken: &fbauth.Token{
			UID:      "fb-uid-1",
			AuthTime: authTS,
			Firebase: fbauth.FirebaseInfo{SignInProvider: "google.com"},
			Claims: map[string]any{
				"email":          "ada@example.com",
				"name":           "Ada",
				"email_verified": true,
			},
		},
	}
	gw := NewIdentityGateway(fc)
	identity, err := gw.VerifyIDToken(context.Background(), "id-tok")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !fc.hasDeadline {
		t.Fatalf("expected bounded timeout deadline on SDK call")
	}
	if remaining := time.Until(fc.lastDeadline); remaining < 4*time.Second || remaining > 6*time.Second {
		t.Fatalf("expected ~6s deadline, got remaining=%v", remaining)
	}
	if identity.UserID().String() != "fb-uid-1" || identity.Email() != "ada@example.com" || identity.ClaimName() != "Ada" {
		t.Fatalf("unexpected identity fields: %+v", identity)
	}
	if !identity.EmailVerified() || identity.Provider() != authdomain.ProviderGoogle || !identity.AuthTime().Equal(time.Unix(authTS, 0).UTC()) {
		t.Fatalf("unexpected provider/authTime: %+v", identity)
	}

	nilClaimsGW := NewIdentityGateway(&fakeFirebaseClient{
		idToken: &fbauth.Token{
			UID:      "fb-uid-2",
			AuthTime: 0,
			Firebase: fbauth.FirebaseInfo{SignInProvider: "password"},
		},
	})
	id2, err := nilClaimsGW.VerifyIDToken(context.Background(), "t")
	if err != nil || id2.Email() != "" || id2.EmailVerified() || !id2.AuthTime().IsZero() {
		t.Fatalf("unexpected nil claims handling: (%+v, %v)", id2, err)
	}

	badTypeClaimsGW := NewIdentityGateway(&fakeFirebaseClient{
		idToken: &fbauth.Token{
			UID:      "fb-uid-3",
			AuthTime: authTS,
			Firebase: fbauth.FirebaseInfo{SignInProvider: "github.com"},
			Claims:   map[string]any{"email": 123, "email_verified": "yes"},
		},
	})
	id3, err := badTypeClaimsGW.VerifyIDToken(context.Background(), "t")
	if err != nil || id3.Email() != "" || id3.EmailVerified() {
		t.Fatalf("expected non-matching claim types to default safely")
	}

	if _, err := NewIdentityGateway(&fakeFirebaseClient{idToken: nil}).VerifyIDToken(context.Background(), "t"); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("expected INVALID_AUTH_TOKEN for nil token")
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{idToken: &fbauth.Token{UID: ""}}).VerifyIDToken(context.Background(), "t"); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("expected INVALID_AUTH_TOKEN for empty UID")
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{idTokenErr: context.DeadlineExceeded}).VerifyIDToken(context.Background(), "t"); !errors.Is(err, domainerr.Unavailable(codeUpstreamUnavailable, "")) {
		t.Fatalf("expected UPSTREAM_UNAVAILABLE on timeout, got %v", err)
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{idTokenErr: fakeNetError{}}).VerifyIDToken(context.Background(), "t"); !errors.Is(err, domainerr.Unavailable(codeUpstreamUnavailable, "")) {
		t.Fatalf("expected UPSTREAM_UNAVAILABLE on net.Error, got %v", err)
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{idTokenErr: errors.New("503 service unavailable")}).VerifyIDToken(context.Background(), "t"); !errors.Is(err, domainerr.Unavailable(codeUpstreamUnavailable, "")) {
		t.Fatalf("expected UPSTREAM_UNAVAILABLE on 503 error, got %v", err)
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{idTokenErr: errors.New("invalid jwt signature")}).VerifyIDToken(context.Background(), "t"); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("expected INVALID_AUTH_TOKEN on semantic token failure, got %v", err)
	}
}

func TestSessionCookieVerifyRevokeAndBestEffort(t *testing.T) {
	t.Parallel()

	fc := &fakeFirebaseClient{
		sessionCookie: "signed-session-cookie",
		sessionToken:  &fbauth.Token{UID: "uid-42"},
	}
	gw := NewIdentityGateway(fc)

	cookie, err := gw.CreateSessionCookie(context.Background(), "id-tok", authdomain.SessionTTL)
	if err != nil || cookie != "signed-session-cookie" {
		t.Fatalf("CreateSessionCookie failed: (%q, %v)", cookie, err)
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{sessionCookie: ""}).CreateSessionCookie(context.Background(), "t", authdomain.SessionTTL); !errors.Is(err, domainerr.Unavailable(codeUpstreamUnavailable, "")) {
		t.Fatalf("expected UPSTREAM_UNAVAILABLE for empty cookie")
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{cookieErr: errors.New("connection refused")}).CreateSessionCookie(context.Background(), "t", authdomain.SessionTTL); !errors.Is(err, domainerr.Unavailable(codeUpstreamUnavailable, "")) {
		t.Fatalf("expected UPSTREAM_UNAVAILABLE on connection refused")
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{cookieErr: errors.New("bad id token")}).CreateSessionCookie(context.Background(), "t", authdomain.SessionTTL); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("expected INVALID_AUTH_TOKEN on semantic cookie mint error")
	}

	uid, err := gw.VerifySessionCookie(context.Background(), "cookie-abc")
	if err != nil || uid.String() != "uid-42" || fc.capturedCookie != "cookie-abc" {
		t.Fatalf("VerifySessionCookie failed: (%v, %v)", uid, err)
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{sessionToken: nil}).VerifySessionCookie(context.Background(), "c"); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeUnauthorized, "")) {
		t.Fatalf("expected UNAUTHORIZED for nil session token")
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{sessionToken: &fbauth.Token{UID: ""}}).VerifySessionCookie(context.Background(), "c"); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeUnauthorized, "")) {
		t.Fatalf("expected UNAUTHORIZED for empty UID in session")
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{sessionErr: context.Canceled}).VerifySessionCookie(context.Background(), "c"); !errors.Is(err, domainerr.Unavailable(codeUpstreamUnavailable, "")) {
		t.Fatalf("expected UPSTREAM_UNAVAILABLE on canceled ctx")
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{sessionErr: errors.New("unexpected EOF")}).VerifySessionCookie(context.Background(), "c"); !errors.Is(err, domainerr.Unavailable(codeUpstreamUnavailable, "")) {
		t.Fatalf("expected UPSTREAM_UNAVAILABLE on unexpected EOF")
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{sessionErr: errors.New("502 bad gateway")}).VerifySessionCookie(context.Background(), "c"); !errors.Is(err, domainerr.Unavailable(codeUpstreamUnavailable, "")) {
		t.Fatalf("expected UPSTREAM_UNAVAILABLE on 502")
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{sessionErr: errors.New("504 gateway timeout")}).VerifySessionCookie(context.Background(), "c"); !errors.Is(err, domainerr.Unavailable(codeUpstreamUnavailable, "")) {
		t.Fatalf("expected UPSTREAM_UNAVAILABLE on 504")
	}
	if _, err := NewIdentityGateway(&fakeFirebaseClient{sessionErr: errors.New("revoked cookie")}).VerifySessionCookie(context.Background(), "c"); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeUnauthorized, "")) {
		t.Fatalf("expected UNAUTHORIZED on semantic session error")
	}

	if gotUID, ok := gw.ExtractSubjectBestEffort(context.Background(), "cookie-abc"); !ok || gotUID.String() != "uid-42" {
		t.Fatalf("expected ExtractSubjectBestEffort success")
	}
	if _, ok := NewIdentityGateway(&fakeFirebaseClient{sessionErr: errors.New("bad")}).ExtractSubjectBestEffort(context.Background(), "bad"); ok {
		t.Fatalf("expected ExtractSubjectBestEffort false on error")
	}

	parsedUID, _ := domainid.ParseUserID("uid-42")
	if err := gw.RevokeSessions(context.Background(), parsedUID); err != nil || fc.revokedUID != "uid-42" {
		t.Fatalf("RevokeSessions failed: err=%v uid=%q", err, fc.revokedUID)
	}
	if err := NewIdentityGateway(&fakeFirebaseClient{revokeErr: context.DeadlineExceeded}).RevokeSessions(context.Background(), parsedUID); !errors.Is(err, domainerr.Unavailable(codeUpstreamUnavailable, "")) {
		t.Fatalf("expected UPSTREAM_UNAVAILABLE on revoke timeout")
	}
	if isTransientFirebaseError(nil) {
		t.Fatalf("nil error must not be transient")
	}
}
