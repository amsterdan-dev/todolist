// Package authfirebase is the Anti-Corruption Layer encapsulating the Firebase Admin Auth SDK.
package authfirebase

import (
	"context"
	"fmt"
	"time"

	firebase "firebase.google.com/go/v4"
	fbauth "firebase.google.com/go/v4/auth"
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
