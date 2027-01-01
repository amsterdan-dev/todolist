// Package config parses and validates environment configuration fail-fast for the API server and CLI.
package config

import (
	"errors"
	"fmt"
	"strconv"
	"strings"
)

// AppEnv represents the deployment environment of the API.
type AppEnv string

const (
	// EnvDevelopment is local development with Docker Compose and Firebase Auth Emulator.
	EnvDevelopment AppEnv = "development"
	// EnvStaging is the pre-production Cloud Run staging environment.
	EnvStaging AppEnv = "staging"
	// EnvProduction is the live production Cloud Run environment.
	EnvProduction AppEnv = "production"

	defaultPort           = 8080
	defaultPoolMaxConns   = 5
	maxPoolConns          = 50
	maxTCPPort            = 65535
	defaultDevAppURL      = "http://localhost:3000"
	defaultLogLevel       = "info"
	httpsPrefix           = "https://"
	httpPrefix            = "http://"
	emulatorHostEnvVar    = "FIREBASE_AUTH_EMULATOR_HOST"
	appURLEnvVar          = "APP_URL"
	appEnvVar             = "APP_ENV"
	portEnvVar            = "PORT"
	logLevelEnvVar        = "LOG_LEVEL"
	databaseURLEnvVar     = "DATABASE_URL"
	databaseDirectEnvVar  = "DATABASE_DIRECT_URL"
	poolMaxConnsEnvVar    = "DATABASE_POOL_MAX_CONNS"
	firebaseProjectEnvVar = "FIREBASE_PROJECT_ID"
	trustEdgeProxyEnvVar  = "TRUST_EDGE_PROXY"
	allowDBSeedEnvVar     = "ALLOW_DB_SEED"
)

// ServerConfig holds validated runtime settings for the HTTP API server.
type ServerConfig struct {
	AppEnv                   AppEnv
	Port                     int
	LogLevel                 string
	DatabaseURL              string
	DatabaseDirectURL        string
	DatabasePoolMaxConns     int32
	FirebaseProjectID        string
	FirebaseAuthEmulatorHost string
	AppURL                   string
	TrustEdgeProxy           bool
	AllowDBSeed              bool
}

// LoadPort reads and validates the HTTP port (default 8080) for lightweight CLI checks.
func LoadPort(getenv func(string) string) (int, error) {
	raw := strings.TrimSpace(getenv(portEnvVar))
	if raw == "" {
		return defaultPort, nil
	}
	port, err := strconv.Atoi(raw)
	if err != nil || port < 1 || port > maxTCPPort {
		return 0, fmt.Errorf("invalid %s %q: must be an integer between 1 and %d", portEnvVar, raw, maxTCPPort)
	}
	return port, nil
}

// LoadMigrateDirectURL reads DATABASE_DIRECT_URL strictly for the --migrate runner.
func LoadMigrateDirectURL(getenv func(string) string) (string, error) {
	raw := strings.TrimSpace(getenv(databaseDirectEnvVar))
	if raw == "" {
		return "", fmt.Errorf("%s is required for --migrate", databaseDirectEnvVar)
	}
	return raw, nil
}

// LoadServerFromEnv parses and validates ServerConfig using the provided lookup function.
func LoadServerFromEnv(getenv func(string) string) (ServerConfig, error) {
	env, err := parseAppEnv(getenv(appEnvVar))
	if err != nil {
		return ServerConfig{}, err
	}
	port, err := LoadPort(getenv)
	if err != nil {
		return ServerConfig{}, err
	}
	logLevel, err := parseLogLevel(getenv(logLevelEnvVar))
	if err != nil {
		return ServerConfig{}, err
	}
	poolMax, err := parsePoolMaxConns(getenv(poolMaxConnsEnvVar))
	if err != nil {
		return ServerConfig{}, err
	}
	return finalizeServerConfig(getenv, ServerConfig{
		AppEnv:               env,
		Port:                 port,
		LogLevel:             logLevel,
		DatabaseURL:          strings.TrimSpace(getenv(databaseURLEnvVar)),
		DatabaseDirectURL:    strings.TrimSpace(getenv(databaseDirectEnvVar)),
		DatabasePoolMaxConns: poolMax,
		FirebaseProjectID:    strings.TrimSpace(getenv(firebaseProjectEnvVar)),
	})
}

func finalizeServerConfig(getenv func(string) string, cfg ServerConfig) (ServerConfig, error) {
	trustEdge, err := parseBoolEnv(trustEdgeProxyEnvVar, getenv(trustEdgeProxyEnvVar))
	if err != nil {
		return ServerConfig{}, err
	}
	allowSeed, err := parseBoolEnv(allowDBSeedEnvVar, getenv(allowDBSeedEnvVar))
	if err != nil {
		return ServerConfig{}, err
	}
	appURL, err := parseAppURL(cfg.AppEnv, getenv(appURLEnvVar))
	if err != nil {
		return ServerConfig{}, err
	}

	cfg.TrustEdgeProxy = trustEdge
	cfg.AllowDBSeed = allowSeed
	cfg.AppURL = appURL
	cfg.FirebaseAuthEmulatorHost = strings.TrimSpace(getenv(emulatorHostEnvVar))

	if cfg.AppEnv == EnvProduction && cfg.FirebaseAuthEmulatorHost != "" {
		return ServerConfig{}, errors.New("FIREBASE_AUTH_EMULATOR_HOST must not be set when APP_ENV=production")
	}
	return cfg, nil
}

func parseAppEnv(raw string) (AppEnv, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return EnvDevelopment, nil
	}
	env := AppEnv(trimmed)
	switch env {
	case EnvDevelopment, EnvStaging, EnvProduction:
		return env, nil
	default:
		return "", fmt.Errorf("invalid %s %q: must be development, staging, or production", appEnvVar, raw)
	}
}

func parseLogLevel(raw string) (string, error) {
	trimmed := strings.ToLower(strings.TrimSpace(raw))
	if trimmed == "" {
		return defaultLogLevel, nil
	}
	switch trimmed {
	case "debug", "info", "warn", "error":
		return trimmed, nil
	default:
		return "", fmt.Errorf("invalid %s %q: must be debug, info, warn, or error", logLevelEnvVar, raw)
	}
}

func parsePoolMaxConns(raw string) (int32, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return defaultPoolMaxConns, nil
	}
	val, err := strconv.ParseInt(trimmed, 10, 32)
	if err != nil || val < 1 || val > maxPoolConns {
		return 0, fmt.Errorf("invalid %s %q: must be between 1 and %d", poolMaxConnsEnvVar, raw, maxPoolConns)
	}
	return int32(val), nil
}

func parseBoolEnv(name, raw string) (bool, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return false, nil
	}
	val, err := strconv.ParseBool(trimmed)
	if err != nil {
		return false, fmt.Errorf("invalid %s %q: must be a boolean", name, raw)
	}
	return val, nil
}

func parseAppURL(env AppEnv, raw string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		if env == EnvDevelopment {
			return defaultDevAppURL, nil
		}
		return "", fmt.Errorf("%s is required when APP_ENV=%s", appURLEnvVar, env)
	}
	if env != EnvDevelopment {
		if !strings.HasPrefix(trimmed, httpsPrefix) {
			return "", fmt.Errorf("%s must start with https:// when APP_ENV=%s", appURLEnvVar, env)
		}
		return trimmed, nil
	}
	if !strings.HasPrefix(trimmed, httpPrefix) && !strings.HasPrefix(trimmed, httpsPrefix) {
		return "", fmt.Errorf("%s must start with http:// or https://", appURLEnvVar)
	}
	return trimmed, nil
}
