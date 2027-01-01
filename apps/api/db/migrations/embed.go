// Package migrations embeds pure SQL DDL migrations for goose/v3.
package migrations

import "embed"

// FS embeds all versioned SQL migration files.
//
//go:embed *.sql
var FS embed.FS
