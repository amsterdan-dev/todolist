// Package authfirebase is the Anti-Corruption Layer encapsulating the Firebase Admin Auth SDK.
package authfirebase

import (
	"context"
	"fmt"
	"time"

	firebase "firebase.google.com/go/v4"
	fbauth "firebase.google.com/go/v4/auth"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

type sdkClientAdapter struct {
	client *fbauth.Client
}

// NewSDKGateway initializes the Firebase Admin Auth SDK with explicit ProjectID (using ADC in Cloud Run or Emulator in dev).
func NewSDKGateway(ctx context.Context, projectID string) (*IdentityGateway, error) {
	if projectID == "" {
		return nil, fmt.Errorf("firebase project ID is required")
	}
	fbApp, err := firebase.NewApp(ctx, &firebase.Config{ProjectID: projectID})
	if err != nil {
		return nil, fmt.Errorf("initialize firebase app: %w", err)
	}
	authClient, err := fbApp.Auth(ctx)
	if err != nil {
		return nil, fmt.Errorf("initialize firebase auth client: %w", err)
	}
	return NewIdentityGateway(&sdkClientAdapter{client: authClient}), nil
}

func (a *sdkClientAdapter) VerifyIDTokenAndCheckRevoked(ctx context.Context, idToken string) (*fbauth.Token, error) {
	return a.client.VerifyIDTokenAndCheckRevoked(ctx, idToken)
}

func (a *sdkClientAdapter) SessionCookie(ctx context.Context, idToken string, expiresIn time.Duration) (string, error) {
	return a.client.SessionCookie(ctx, idToken, expiresIn)
}

func (a *sdkClientAdapter) VerifySessionCookieAndCheckRevoked(ctx context.Context, sessionCookie string) (*fbauth.Token, error) {
	return a.client.VerifySessionCookieAndCheckRevoked(ctx, sessionCookie)
}

func (a *sdkClientAdapter) RevokeRefreshTokens(ctx context.Context, uid string) error {
	return a.client.RevokeRefreshTokens(ctx, uid)
}

// EnsureDevSeedUser idempotently gets or creates a verified development user in the Firebase Auth Emulator.
func EnsureDevSeedUser(
	ctx context.Context,
	projectID, email, password, displayName string,
) (domainid.UserID, error) {
	if projectID == "" {
		return domainid.UserID{}, fmt.Errorf("firebase project ID is required")
	}
	fbApp, err := firebase.NewApp(ctx, &firebase.Config{ProjectID: projectID})
	if err != nil {
		return domainid.UserID{}, fmt.Errorf("initialize firebase app: %w", err)
	}
	authClient, err := fbApp.Auth(ctx)
	if err != nil {
		return domainid.UserID{}, fmt.Errorf("initialize firebase auth client: %w", err)
	}
	existing, err := authClient.GetUserByEmail(ctx, email)
	if err == nil {
		return domainid.ParseUserID(existing.UID)
	}
	if !fbauth.IsUserNotFound(err) {
		return domainid.UserID{}, fmt.Errorf("lookup seed user: %w", err)
	}
	params := (&fbauth.UserToCreate{}).
		Email(email).
		EmailVerified(true).
		Password(password).
		DisplayName(displayName)
	created, err := authClient.CreateUser(ctx, params)
	if err != nil {
		return domainid.UserID{}, fmt.Errorf("create seed user: %w", err)
	}
	return domainid.ParseUserID(created.UID)
}
