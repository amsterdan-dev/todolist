package db

import (
	"errors"
	"io"
	"net"
	"strings"

	"github.com/jackc/pgx/v5/pgconn"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

const (
	sqlStateForeignKeyViolation = "23503"
	sqlStateAdminShutdown       = "57P01"
	sqlStateCannotConnectNow    = "57P03"
	sqlStateTooManyConnections  = "53300"
	codeUpstreamUnavailable     = domainerr.Code("UPSTREAM_UNAVAILABLE")
)

// IsForeignKeyViolation reports whether err represents PostgreSQL SQLSTATE 23503.
func IsForeignKeyViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == sqlStateForeignKeyViolation
}

// IsUnavailableError reports whether err is a transient connectivity or database availability failure.
func IsUnavailableError(err error) bool {
	if err == nil {
		return false
	}
	if errors.Is(err, io.EOF) || errors.Is(err, io.ErrUnexpectedEOF) {
		return true
	}
	var connectErr *pgconn.ConnectError
	if errors.As(err, &connectErr) {
		return true
	}
	var netErr net.Error
	if errors.As(err, &netErr) {
		return true
	}
	return isUnavailablePgState(err)
}

func isUnavailablePgState(err error) bool {
	var pgErr *pgconn.PgError
	if !errors.As(err, &pgErr) {
		return false
	}
	if strings.HasPrefix(pgErr.Code, "08") {
		return true
	}
	switch pgErr.Code {
	case sqlStateAdminShutdown, sqlStateCannotConnectNow, sqlStateTooManyConnections:
		return true
	default:
		return false
	}
}

// TranslateError converts transient PostgreSQL/Neon outages into domainerr.KindUnavailable (503).
func TranslateError(err error) error {
	if err == nil {
		return nil
	}
	if IsUnavailableError(err) {
		return domainerr.Unavailable(codeUpstreamUnavailable, "Database is temporarily unavailable. Please try again.")
	}
	return err
}
