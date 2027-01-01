package authuc

// CreateSessionInput carries the raw credentials submitted to POST /api/auth/session.
type CreateSessionInput struct {
	IDToken string
	Name    string
}

// UserOutput is the HTTP-safe user projection returned across the usecase boundary.
type UserOutput struct {
	ID    string
	Name  string
	Email string
}

// SessionOutput carries the authenticated user and minted session cookie metadata.
type SessionOutput struct {
	User          UserOutput
	SessionCookie string
	MaxAgeSeconds int
}
