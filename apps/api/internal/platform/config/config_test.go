package config_test

import (
	"strings"
	"testing"

	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/config"
)

func mapEnv(values map[string]string) func(string) string {
	return func(key string) string {
		return values[key]
	}
}

func TestLoadPort(t *testing.T) {
	t.Parallel()

	p, err := config.LoadPort(mapEnv(map[string]string{}))
	if err != nil || p != 8080 {
		t.Fatalf("default port: got (%d, %v), want (8080, nil)", p, err)
	}

	p, err = config.LoadPort(mapEnv(map[string]string{"PORT": " 3001 "}))
	if err != nil || p != 3001 {
		t.Fatalf("explicit port: got (%d, %v), want (3001, nil)", p, err)
	}

	p, err = config.LoadPort(mapEnv(map[string]string{"PORT": "1"}))
	if err != nil || p != 1 {
		t.Fatalf("min port: got (%d, %v), want (1, nil)", p, err)
	}

	p, err = config.LoadPort(mapEnv(map[string]string{"PORT": "65535"}))
	if err != nil || p != 65535 {
		t.Fatalf("max port: got (%d, %v), want (65535, nil)", p, err)
	}

	for _, invalid := range []string{"0", "-1", "65536", "abc"} {
		if _, err := config.LoadPort(mapEnv(map[string]string{"PORT": invalid})); err == nil {
			t.Fatalf("expected error for PORT=%q", invalid)
		}
	}
}

func TestLoadMigrateDirectURL(t *testing.T) {
	t.Parallel()

	u, err := config.LoadMigrateDirectURL(mapEnv(map[string]string{"DATABASE_DIRECT_URL": "  postgres://host/db  "}))
	if err != nil || u != "postgres://host/db" {
		t.Fatalf("got (%q, %v), want (postgres://host/db, nil)", u, err)
	}
	if _, err := config.LoadMigrateDirectURL(mapEnv(map[string]string{})); err == nil {
		t.Fatalf("expected error when DATABASE_DIRECT_URL is missing")
	}
}

func TestLoadServerFromEnvDefaults(t *testing.T) {
	t.Parallel()

	cfg, err := config.LoadServerFromEnv(mapEnv(map[string]string{}))
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if cfg.AppEnv != config.EnvDevelopment {
		t.Fatalf("got AppEnv %q, want development", cfg.AppEnv)
	}
	if cfg.Port != 8080 {
		t.Fatalf("got Port %d, want 8080", cfg.Port)
	}
	if cfg.LogLevel != "info" {
		t.Fatalf("got LogLevel %q, want info", cfg.LogLevel)
	}
	if cfg.DatabasePoolMaxConns != 5 {
		t.Fatalf("got DatabasePoolMaxConns %d, want 5", cfg.DatabasePoolMaxConns)
	}
	if cfg.AppURL != "http://localhost:3000" {
		t.Fatalf("got AppURL %q, want http://localhost:3000", cfg.AppURL)
	}
	if cfg.TrustEdgeProxy || cfg.AllowDBSeed {
		t.Fatalf("expected TrustEdgeProxy and AllowDBSeed to default false")
	}
}

func TestLoadServerFromEnvValidNonDev(t *testing.T) {
	t.Parallel()

	cfg, err := config.LoadServerFromEnv(mapEnv(map[string]string{
		"APP_ENV":                 "production",
		"PORT":                    "8080",
		"LOG_LEVEL":               "WARN",
		"DATABASE_URL":            "postgres://u:p@host/db",
		"DATABASE_DIRECT_URL":     "postgres://u:p@direct/db",
		"DATABASE_POOL_MAX_CONNS": "10",
		"FIREBASE_PROJECT_ID":     "prod-project",
		"APP_URL":                 "https://todolist.example.com",
		"TRUST_EDGE_PROXY":        "true",
		"ALLOW_DB_SEED":           "false",
	}))
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if cfg.AppEnv != config.EnvProduction || cfg.LogLevel != "warn" || cfg.DatabasePoolMaxConns != 10 {
		t.Fatalf("unexpected parsed config: %+v", cfg)
	}
	if !cfg.TrustEdgeProxy || cfg.AllowDBSeed {
		t.Fatalf("unexpected booleans: %+v", cfg)
	}
	if cfg.FirebaseProjectID != "prod-project" || cfg.DatabaseURL != "postgres://u:p@host/db" || cfg.DatabaseDirectURL != "postgres://u:p@direct/db" {
		t.Fatalf("unexpected connection strings: %+v", cfg)
	}
}

func TestLoadServerFromEnvSecurityFailFast(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name    string
		env     map[string]string
		wantSub string
	}{
		{
			name: "emulator forbidden in production",
			env: map[string]string{
				"APP_ENV":                     "production",
				"APP_URL":                     "https://todolist.example.com",
				"FIREBASE_AUTH_EMULATOR_HOST": "firebase-auth:9099",
			},
			wantSub: "FIREBASE_AUTH_EMULATOR_HOST",
		},
		{
			name: "staging requires https APP_URL",
			env: map[string]string{
				"APP_ENV": "staging",
				"APP_URL": "http://staging.example.com",
			},
			wantSub: "https://",
		},
		{
			name: "production requires APP_URL",
			env: map[string]string{
				"APP_ENV": "production",
			},
			wantSub: "APP_URL is required",
		},
		{
			name: "dev rejects non-http scheme",
			env: map[string]string{
				"APP_ENV": "development",
				"APP_URL": "ftp://localhost:3000",
			},
			wantSub: "http:// or https://",
		},
		{
			name:    "invalid app env",
			env:     map[string]string{"APP_ENV": "qa"},
			wantSub: "APP_ENV",
		},
		{
			name:    "invalid port",
			env:     map[string]string{"PORT": "99999"},
			wantSub: "PORT",
		},
		{
			name:    "invalid log level",
			env:     map[string]string{"LOG_LEVEL": "trace"},
			wantSub: "LOG_LEVEL",
		},
		{
			name:    "pool max conns too low",
			env:     map[string]string{"DATABASE_POOL_MAX_CONNS": "0"},
			wantSub: "DATABASE_POOL_MAX_CONNS",
		},
		{
			name:    "pool max conns too high",
			env:     map[string]string{"DATABASE_POOL_MAX_CONNS": "51"},
			wantSub: "DATABASE_POOL_MAX_CONNS",
		},
		{
			name:    "invalid trust edge proxy",
			env:     map[string]string{"TRUST_EDGE_PROXY": "yes"},
			wantSub: "TRUST_EDGE_PROXY",
		},
		{
			name:    "invalid allow db seed",
			env:     map[string]string{"ALLOW_DB_SEED": "nope"},
			wantSub: "ALLOW_DB_SEED",
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			_, err := config.LoadServerFromEnv(mapEnv(tc.env))
			if err == nil {
				t.Fatalf("expected error containing %q, got nil", tc.wantSub)
			}
			if !strings.Contains(err.Error(), tc.wantSub) {
				t.Fatalf("got error %q, want substring %q", err.Error(), tc.wantSub)
			}
		})
	}
}

func TestLoadServerFromEnvBoundaries(t *testing.T) {
	t.Parallel()

	cfg, err := config.LoadServerFromEnv(mapEnv(map[string]string{
		"APP_ENV":                 "development",
		"APP_URL":                 "https://localhost:3000",
		"LOG_LEVEL":               "debug",
		"DATABASE_POOL_MAX_CONNS": "1",
		"ALLOW_DB_SEED":           "true",
	}))
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if cfg.DatabasePoolMaxConns != 1 || cfg.LogLevel != "debug" || !cfg.AllowDBSeed {
		t.Fatalf("unexpected config: %+v", cfg)
	}

	cfgMax, err := config.LoadServerFromEnv(mapEnv(map[string]string{
		"APP_ENV":                 "staging",
		"APP_URL":                 "https://staging.example.com",
		"LOG_LEVEL":               "error",
		"DATABASE_POOL_MAX_CONNS": "50",
	}))
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if cfgMax.DatabasePoolMaxConns != 50 || cfgMax.AppEnv != config.EnvStaging {
		t.Fatalf("unexpected config: %+v", cfgMax)
	}
}
