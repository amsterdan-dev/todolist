package authuc_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	authuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/clock"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

type fakeUserRepo struct {
	users     map[string]*authdomain.User
	upsertErr error
	findErr   error
}

func (r *fakeUserRepo) FindByID(_ context.Context, id domainid.UserID) (*authdomain.User, error) {
	if r.findErr != nil {
		return nil, r.findErr
	}
	u, ok := r.users[id.String()]
	if !ok {
		return nil, authdomain.ErrUserNotFound
	}
	return u, nil
}

func (r *fakeUserRepo) Upsert(_ context.Context, user *authdomain.User) (*authdomain.User, error) {
	if r.upsertErr != nil {
		return nil, r.upsertErr
	}
	if r.users == nil {
		r.users = make(map[string]*authdomain.User)
	}
	r.users[user.ID().String()] = user
	return user, nil
}

type fakeIdentityGateway struct {
	verifiedIdentity authdomain.VerifiedIdentity
	verifyTokenErr   error
	sessionCookie    string
	sessionCookieErr error
	verifySessionUID domainid.UserID
	verifySessionErr error
	extractUID       domainid.UserID
	extractOK        bool
	revokedUIDs      []domainid.UserID
	revokeErr        error
	capturedTTL      time.Duration
}

func (g *fakeIdentityGateway) VerifyIDToken(_ context.Context, _ string) (authdomain.VerifiedIdentity, error) {
	return g.verifiedIdentity, g.verifyTokenErr
}

func (g *fakeIdentityGateway) CreateSessionCookie(_ context.Context, _ string, ttl time.Duration) (string, error) {
	g.capturedTTL = ttl
	return g.sessionCookie, g.sessionCookieErr
}

func (g *fakeIdentityGateway) VerifySessionCookie(_ context.Context, _ string) (domainid.UserID, error) {
	return g.verifySessionUID, g.verifySessionErr
}

func (g *fakeIdentityGateway) RevokeSessions(_ context.Context, userID domainid.UserID) error {
	g.revokedUIDs = append(g.revokedUIDs, userID)
	return g.revokeErr
}

func (g *fakeIdentityGateway) ExtractSubjectBestEffort(_ context.Context, _ string) (domainid.UserID, bool) {
	return g.extractUID, g.extractOK
}

func TestCreateSessionSuccessAndErrors(t *testing.T) {
	t.Parallel()

	now := time.Date(2027, 1, 2, 12, 0, 0, 0, time.UTC)
	uid, _ := domainid.ParseUserID("uid-123")
	identity, _ := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID:        uid,
		Email:         "ada@example.com",
		ClaimName:     "Ada",
		EmailVerified: true,
		Provider:      authdomain.ProviderGoogle,
		AuthTime:      now.Add(-time.Minute),
	})

	repo := &fakeUserRepo{}
	gw := &fakeIdentityGateway{verifiedIdentity: identity, sessionCookie: "signed-cookie"}
	uc := authuc.NewCreateSession(repo, gw, clock.Fixed(now))

	out, err := uc.Execute(context.Background(), authuc.CreateSessionInput{IDToken: "  token-1  ", Name: "Ada Lovelace"})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if out.User.ID != "uid-123" || out.User.Name != "Ada Lovelace" || out.User.Email != "ada@example.com" {
		t.Fatalf("unexpected user output: %+v", out.User)
	}
	if out.SessionCookie != "signed-cookie" || out.MaxAgeSeconds != 604800 || gw.capturedTTL != authdomain.SessionTTL {
		t.Fatalf("unexpected session output/ttl: %+v ttl=%v", out, gw.capturedTTL)
	}

	if _, err := uc.Execute(context.Background(), authuc.CreateSessionInput{IDToken: "   "}); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("expected INVALID_AUTH_TOKEN for blank token, got %v", err)
	}

	gwVerifyErr := &fakeIdentityGateway{verifyTokenErr: domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "revoked")}
	if _, err := authuc.NewCreateSession(repo, gwVerifyErr, clock.Fixed(now)).Execute(context.Background(), authuc.CreateSessionInput{IDToken: "t"}); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("expected gateway verify error propagated, got %v", err)
	}

	unverified, _ := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID: uid, Email: "ada@gmail.com", EmailVerified: false, Provider: authdomain.ProviderGoogle, AuthTime: now,
	})
	if _, err := authuc.NewCreateSession(repo, &fakeIdentityGateway{verifiedIdentity: unverified}, clock.Fixed(now)).Execute(context.Background(), authuc.CreateSessionInput{IDToken: "t"}); !errors.Is(err, domainerr.Forbidden(authdomain.CodeEmailNotVerified, "")) {
		t.Fatalf("expected EMAIL_NOT_VERIFIED, got %v", err)
	}

	badEmailIdentity, _ := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID: uid, Email: "not-an-email", EmailVerified: true, Provider: authdomain.ProviderPassword, AuthTime: now,
	})
	if _, err := authuc.NewCreateSession(repo, &fakeIdentityGateway{verifiedIdentity: badEmailIdentity}, clock.Fixed(now)).Execute(context.Background(), authuc.CreateSessionInput{IDToken: "t"}); !errors.Is(err, domainerr.InvalidInput(authdomain.CodeInvalidEmail, "")) {
		t.Fatalf("expected INVALID_EMAIL, got %v", err)
	}

	if _, err := uc.Execute(context.Background(), authuc.CreateSessionInput{IDToken: "t", Name: strings.Repeat("x", 81)}); !errors.Is(err, domainerr.InvalidInput(authdomain.CodeInvalidDisplayName, "")) {
		t.Fatalf("expected INVALID_DISPLAY_NAME, got %v", err)
	}

	dbErr := domainerr.Unavailable("UPSTREAM_UNAVAILABLE", "db down")
	if _, err := authuc.NewCreateSession(&fakeUserRepo{upsertErr: dbErr}, gw, clock.Fixed(now)).Execute(context.Background(), authuc.CreateSessionInput{IDToken: "t"}); !errors.Is(err, dbErr) {
		t.Fatalf("expected upsert error propagated, got %v", err)
	}

	cookieErr := domainerr.Unavailable("UPSTREAM_UNAVAILABLE", "firebase down")
	if _, err := authuc.NewCreateSession(repo, &fakeIdentityGateway{verifiedIdentity: identity, sessionCookieErr: cookieErr}, clock.Fixed(now)).Execute(context.Background(), authuc.CreateSessionInput{IDToken: "t"}); !errors.Is(err, cookieErr) {
		t.Fatalf("expected session cookie error propagated, got %v", err)
	}
}

func TestGetCurrentUserAuthenticateAndSignOut(t *testing.T) {
	t.Parallel()

	uid, _ := domainid.ParseUserID("uid-99")
	email, _ := authdomain.ParseEmail("grace@example.com")
	name, _ := authdomain.NewDisplayName("Grace Hopper")
	user, _ := authdomain.NewUser(uid, email, name, time.Now().UTC())

	repo := &fakeUserRepo{users: map[string]*authdomain.User{uid.String(): user}}
	getMe := authuc.NewGetCurrentUser(repo)

	out, err := getMe.Execute(context.Background(), uid)
	if err != nil || out.ID != "uid-99" || out.Name != "Grace Hopper" || out.Email != "grace@example.com" {
		t.Fatalf("unexpected GetCurrentUser result: (%+v, %v)", out, err)
	}

	if _, err := getMe.Execute(context.Background(), domainid.UserID{}); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeUnauthorized, "")) {
		t.Fatalf("expected UNAUTHORIZED for zero userID, got %v", err)
	}

	otherUID, _ := domainid.ParseUserID("uid-missing")
	if _, err := getMe.Execute(context.Background(), otherUID); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeUnauthorized, "")) {
		t.Fatalf("expected UNAUTHORIZED for missing user, got %v", err)
	}

	infraErr := domainerr.Unavailable("UPSTREAM_UNAVAILABLE", "db down")
	if _, err := authuc.NewGetCurrentUser(&fakeUserRepo{findErr: infraErr}).Execute(context.Background(), uid); !errors.Is(err, infraErr) {
		t.Fatalf("expected infra error propagated, got %v", err)
	}

	gw := &fakeIdentityGateway{verifySessionUID: uid, extractUID: uid, extractOK: true, revokeErr: errors.New("network blip")}
	authUC := authuc.NewAuthenticateSession(gw)
	gotUID, err := authUC.Execute(context.Background(), "  cookie-val  ")
	if err != nil || !gotUID.Equal(uid) {
		t.Fatalf("AuthenticateSession failed: (%v, %v)", gotUID, err)
	}
	if _, err := authUC.Execute(context.Background(), "   "); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeUnauthorized, "")) {
		t.Fatalf("expected UNAUTHORIZED for empty cookie, got %v", err)
	}

	signOutUC := authuc.NewSignOut(gw)
	if err := signOutUC.Execute(context.Background(), "   "); err != nil || len(gw.revokedUIDs) != 0 {
		t.Fatalf("blank cookie sign-out should not revoke: err=%v revoked=%d", err, len(gw.revokedUIDs))
	}
	if err := signOutUC.Execute(context.Background(), "cookie-val"); err != nil || len(gw.revokedUIDs) != 1 || !gw.revokedUIDs[0].Equal(uid) {
		t.Fatalf("valid cookie sign-out should best-effort revoke and return nil: err=%v revoked=%v", err, gw.revokedUIDs)
	}
	gwNoSub := &fakeIdentityGateway{extractOK: false}
	if err := authuc.NewSignOut(gwNoSub).Execute(context.Background(), "bad-cookie"); err != nil || len(gwNoSub.revokedUIDs) != 0 {
		t.Fatalf("unparseable cookie sign-out should succeed without revoke")
	}
}
