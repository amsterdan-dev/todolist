// Package authhttp exposes Huma v2 HTTP routes and session authentication middleware for the auth Bounded Context.
package authhttp

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	authuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/httpapi"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/observability"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/authctx"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

const (
	// SessionCookieName is the HttpOnly cookie carrying the Firebase Session Cookie.
	SessionCookieName = "todolist_session"

	maxAuthBodyBytes = 64 * 1024
	retryAfterFive   = "5"
)

// SessionCreator is the 1-method consumer interface for creating a session.
type SessionCreator interface {
	Execute(ctx context.Context, input authuc.CreateSessionInput) (authuc.SessionOutput, error)
}

// CurrentUserGetter is the 1-method consumer interface for loading the current user profile.
type CurrentUserGetter interface {
	Execute(ctx context.Context, userID domainid.UserID) (authuc.UserOutput, error)
}

// SessionAuthenticator is the 1-method consumer interface for verifying a session cookie.
type SessionAuthenticator interface {
	Execute(ctx context.Context, sessionCookie string) (domainid.UserID, error)
}

// SessionSignOuter is the 1-method consumer interface for idempotent sign-out.
type SessionSignOuter interface {
	Execute(ctx context.Context, sessionCookie string) error
}

// HandlerDeps bundles the minimal consumer interfaces and cookie security settings.
type HandlerDeps struct {
	CreateSession  SessionCreator
	GetCurrentUser CurrentUserGetter
	SignOut        SessionSignOuter
	SecureCookie   bool
}

// UserResponse is the public HTTP DTO for an authenticated user.
type UserResponse struct {
	ID    string `json:"id" example:"demo-user-0001"`
	Name  string `json:"name" example:"Ada Lovelace"`
	Email string `json:"email" format:"email" example:"ada@example.com"`
}

type createSessionRequest struct {
	Body struct {
		IDToken string `json:"idToken" minLength:"1" doc:"Short-lived Firebase ID token."`
		Name    string `json:"name,omitempty" maxLength:"80" doc:"Optional display name supplied during sign-up."`
	}
}

type createSessionResponse struct {
	SetCookie []*http.Cookie `header:"Set-Cookie"`
	Body      UserResponse
}

type getMeResponse struct {
	Body UserResponse
}

type signOutRequest struct {
	SessionCookie http.Cookie `cookie:"todolist_session"`
}

type signOutResponse struct {
	SetCookie []*http.Cookie `header:"Set-Cookie"`
}

// RegisterPublicRoutes registers POST /api/auth/session and POST /api/auth/sign-out on the public auth Huma group.
func RegisterPublicRoutes(api huma.API, deps HandlerDeps) {
	huma.Register(api, huma.Operation{
		OperationID:  "createAuthSession",
		Method:       http.MethodPost,
		Path:         "/api/auth/session",
		Summary:      "Exchange Firebase ID token for HttpOnly session cookie",
		Tags:         []string{"Auth"},
		MaxBodyBytes: maxAuthBodyBytes,
		Errors: []int{
			http.StatusBadRequest,
			http.StatusUnauthorized,
			http.StatusForbidden,
			http.StatusRequestEntityTooLarge,
			http.StatusUnprocessableEntity,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleCreateSession(deps))

	huma.Register(api, huma.Operation{
		OperationID:   "signOutAuthSession",
		Method:        http.MethodPost,
		Path:          "/api/auth/sign-out",
		Summary:       "Sign out and clear the session cookie (idempotent)",
		Tags:          []string{"Auth"},
		DefaultStatus: http.StatusNoContent,
		MaxBodyBytes:  maxAuthBodyBytes,
		Errors:        []int{http.StatusTooManyRequests, http.StatusInternalServerError},
	}, handleSignOut(deps))
}

// RegisterAuthenticatedRoutes registers GET /api/auth/me on the authenticated Huma group.
func RegisterAuthenticatedRoutes(api huma.API, deps HandlerDeps) {
	huma.Register(api, huma.Operation{
		OperationID: "getCurrentUser",
		Method:      http.MethodGet,
		Path:        "/api/auth/me",
		Summary:     "Get the currently authenticated user profile",
		Tags:        []string{"Auth"},
		Errors: []int{
			http.StatusUnauthorized,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleGetMe(deps))
}

// RequireSessionMiddleware verifies the HttpOnly session cookie on Huma operations and stores domainid.UserID in authctx.
func RequireSessionMiddleware(api huma.API, auth SessionAuthenticator) func(huma.Context, func(huma.Context)) {
	return func(hctx huma.Context, next func(huma.Context)) {
		cookie, err := huma.ReadCookie(hctx, SessionCookieName)
		if err != nil || cookie.Value == "" {
			writeUnauthorized(api, hctx)
			return
		}
		uid, err := auth.Execute(hctx.Context(), cookie.Value)
		if err != nil {
			writeAuthMiddlewareError(api, hctx, err)
			return
		}
		next(huma.WithContext(hctx, authctx.WithUserID(hctx.Context(), uid)))
	}
}

func handleCreateSession(deps HandlerDeps) func(context.Context, *createSessionRequest) (*createSessionResponse, error) {
	return func(ctx context.Context, req *createSessionRequest) (*createSessionResponse, error) {
		out, err := deps.CreateSession.Execute(ctx, authuc.CreateSessionInput{
			IDToken: req.Body.IDToken,
			Name:    req.Body.Name,
		})
		if err != nil {
			return nil, mapError(ctx, err)
		}
		return &createSessionResponse{
			SetCookie: []*http.Cookie{buildSessionCookie(out.SessionCookie, out.MaxAgeSeconds, deps.SecureCookie)},
			Body:      toUserResponse(out.User),
		}, nil
	}
}

func handleGetMe(deps HandlerDeps) func(context.Context, *struct{}) (*getMeResponse, error) {
	return func(ctx context.Context, _ *struct{}) (*getMeResponse, error) {
		uid, ok := authctx.UserID(ctx)
		if !ok {
			return nil, httpapi.NewProblem(
				http.StatusUnauthorized,
				"UNAUTHORIZED",
				"Authentication required.",
				observability.RequestIDFromContext(ctx),
			)
		}
		out, err := deps.GetCurrentUser.Execute(ctx, uid)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		return &getMeResponse{Body: toUserResponse(out)}, nil
	}
}

func handleSignOut(deps HandlerDeps) func(context.Context, *signOutRequest) (*signOutResponse, error) {
	return func(ctx context.Context, req *signOutRequest) (*signOutResponse, error) {
		_ = deps.SignOut.Execute(ctx, req.SessionCookie.Value)
		return &signOutResponse{
			SetCookie: []*http.Cookie{buildClearSessionCookie(deps.SecureCookie)},
		}, nil
	}
}

func buildSessionCookie(value string, maxAge int, secure bool) *http.Cookie {
	return &http.Cookie{ //nolint:gosec // G124: Secure is true in staging/production via APP_ENV; false only on local dev HTTP
		Name:     SessionCookieName,
		Value:    value,
		Path:     "/",
		Domain:   "",
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   secure,
		SameSite: http.SameSiteLaxMode,
	}
}

func buildClearSessionCookie(secure bool) *http.Cookie {
	return &http.Cookie{ //nolint:gosec // G124: Secure is true in staging/production via APP_ENV; false only on local dev HTTP
		Name:     SessionCookieName,
		Value:    "",
		Path:     "/",
		Domain:   "",
		MaxAge:   -1,
		Expires:  time.Unix(0, 0).UTC(),
		HttpOnly: true,
		Secure:   secure,
		SameSite: http.SameSiteLaxMode,
	}
}

func writeUnauthorized(api huma.API, hctx huma.Context) {
	reqID := observability.RequestIDFromContext(hctx.Context())
	problem := httpapi.NewProblem(http.StatusUnauthorized, "UNAUTHORIZED", "Authentication required.", reqID)
	writeProblemResponse(api, hctx, problem)
}

func writeAuthMiddlewareError(api huma.API, hctx huma.Context, err error) {
	reqID := observability.RequestIDFromContext(hctx.Context())
	problem := httpapi.MapDomainError(err, reqID)
	writeProblemResponse(api, hctx, problem)
}

func writeProblemResponse(api huma.API, hctx huma.Context, problem *httpapi.ApiProblemDetails) {
	if problem.GetStatus() == http.StatusServiceUnavailable {
		hctx.SetHeader("Retry-After", retryAfterFive)
	}
	hctx.SetHeader("Content-Type", "application/problem+json")
	hctx.SetHeader("Cache-Control", "private, no-store")
	hctx.SetStatus(problem.GetStatus())
	_ = api.Marshal(hctx.BodyWriter(), "application/json", problem)
}

func mapError(ctx context.Context, err error) error {
	problem := httpapi.MapDomainError(err, observability.RequestIDFromContext(ctx))
	if problem.GetStatus() == http.StatusServiceUnavailable {
		return huma.ErrorWithHeaders(problem, http.Header{"Retry-After": []string{retryAfterFive}})
	}
	return problem
}

func toUserResponse(u authuc.UserOutput) UserResponse {
	return UserResponse{
		ID:    u.ID,
		Name:  u.Name,
		Email: u.Email,
	}
}

var _ domainerr.Code = httpapi.CodeValidationFailed
