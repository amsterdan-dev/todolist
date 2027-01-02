// Package app is the single Composition Root wiring features, platform adapters, OpenAPI error catalog, and CLI runners.
package app

import (
	"slices"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	listsdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/domain"
	tasksdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/httpapi"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

// AllErrorCodes aggregates every domain and edge error code deterministically into the closed ApiErrorCode catalog.
func AllErrorCodes() []domainerr.Code {
	groups := [][]domainerr.Code{
		domainerr.BaseErrorCodes(),
		authdomain.ErrorCodes(),
		listsdomain.ErrorCodes(),
		tasksdomain.ErrorCodes(),
		httpapi.EdgeErrorCodes(),
	}

	seen := make(map[domainerr.Code]struct{})
	catalog := make([]domainerr.Code, 0)
	for _, group := range groups {
		for _, code := range group {
			if _, exists := seen[code]; exists {
				continue
			}
			seen[code] = struct{}{}
			catalog = append(catalog, code)
		}
	}
	slices.Sort(catalog)
	return catalog
}
