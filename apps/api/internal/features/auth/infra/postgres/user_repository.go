// Package authpg implements PostgreSQL persistence for the auth Bounded Context using isolated sqlcgen.
package authpg

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/infra/postgres/sqlcgen"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/db"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// UserRepository persists authdomain.User aggregates strictly against the users table.
type UserRepository struct {
	pool *pgxpool.Pool
}

// NewUserRepository constructs a PostgreSQL-backed UserRepository.
func NewUserRepository(pool *pgxpool.Pool) *UserRepository {
	return &UserRepository{pool: pool}
}

// FindByID loads a persisted User by Firebase UID or returns authdomain.ErrUserNotFound.
func (r *UserRepository) FindByID(ctx context.Context, id domainid.UserID) (*authdomain.User, error) {
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	row, err := q.FindUserByID(ctx, id.String())
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, authdomain.ErrUserNotFound
		}
		return nil, db.TranslateError(err)
	}
	return rehydrateUserRow(row)
}

// Upsert inserts or updates a User atomically, preserving existing non-empty names.
func (r *UserRepository) Upsert(ctx context.Context, user *authdomain.User) (*authdomain.User, error) {
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	row, err := q.UpsertUser(ctx, sqlcgen.UpsertUserParams{
		ID:        user.ID().String(),
		Email:     user.Email().String(),
		Name:      user.DisplayName().String(),
		CreatedAt: user.CreatedAt(),
		UpdatedAt: user.UpdatedAt(),
	})
	if err != nil {
		return nil, db.TranslateError(err)
	}
	return rehydrateUserRow(row)
}

func rehydrateUserRow(row sqlcgen.User) (*authdomain.User, error) {
	uid, err := domainid.ParseUserID(row.ID)
	if err != nil {
		return nil, err
	}
	email, err := authdomain.ParseEmail(row.Email)
	if err != nil {
		return nil, err
	}
	displayName, err := authdomain.NewDisplayName(row.Name)
	if err != nil {
		return nil, err
	}
	return authdomain.RehydrateUser(authdomain.UserSnapshot{
		ID:          uid,
		Email:       email,
		DisplayName: displayName,
		CreatedAt:   row.CreatedAt,
		UpdatedAt:   row.UpdatedAt,
	})
}
