package app_test

import (
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"

	"gopkg.in/yaml.v3"

	"github.com/amsterdan-dev/todolist/apps/api/internal/app"
	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	listsdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/domain"
	tasksdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/httpapi"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

const apiModulePath = "github.com/amsterdan-dev/todolist/apps/api"

type golangciDoc struct {
	Linters struct {
		Settings struct {
			Depguard struct {
				Rules map[string]struct {
					Files []string `yaml:"files"`
				} `yaml:"rules"`
			} `yaml:"depguard"`
		} `yaml:"settings"`
		Exclusions struct {
			Rules []struct {
				Path    string   `yaml:"path"`
				Linters []string `yaml:"linters"`
			} `yaml:"rules"`
		} `yaml:"exclusions"`
	} `yaml:"linters"`
}

type gremlinsDoc struct {
	Unleash struct {
		Threshold struct {
			Packages map[string]struct {
				Efficacy       float64 `yaml:"efficacy"`
				MutantCoverage float64 `yaml:"mutant-coverage"`
			} `yaml:"packages"`
		} `yaml:"threshold"`
	} `yaml:"unleash"`
}

func apiRoot(t *testing.T) string {
	t.Helper()
	wd, err := os.Getwd()
	if err != nil {
		t.Fatalf("getwd: %v", err)
	}
	return filepath.Clean(filepath.Join(wd, "..", ".."))
}

func discoverFeatures(t *testing.T, root string) []string {
	t.Helper()
	featuresDir := filepath.Join(root, "internal", "features")
	entries, err := os.ReadDir(featuresDir)
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		t.Fatalf("read internal/features: %v", err)
	}
	features := make([]string, 0, len(entries))
	for _, entry := range entries {
		if entry.IsDir() {
			features = append(features, entry.Name())
		}
	}
	return features
}

// Fitness Function 1: every feature directory must have depguard isolation rules,
// every depguard file glob must use the **/ prefix, and depguard must never be excluded.
func TestEveryFeatureHasDepguardRules(t *testing.T) {
	t.Parallel()

	root := apiRoot(t)
	raw, err := os.ReadFile(filepath.Join(root, ".golangci.yaml"))
	if err != nil {
		t.Fatalf("read .golangci.yaml: %v", err)
	}
	var doc golangciDoc
	if err := yaml.Unmarshal(raw, &doc); err != nil {
		t.Fatalf("parse .golangci.yaml: %v", err)
	}

	rules := doc.Linters.Settings.Depguard.Rules
	if len(rules) < 15 {
		t.Fatalf("expected at least 15 depguard rules, got %d", len(rules))
	}
	for name, rule := range rules {
		if len(rule.Files) == 0 {
			t.Fatalf("depguard rule %q has no files globs", name)
		}
		for _, glob := range rule.Files {
			if !strings.HasPrefix(glob, "**/") {
				t.Fatalf("depguard rule %q glob %q must start with **/", name, glob)
			}
		}
	}
	for _, excl := range doc.Linters.Exclusions.Rules {
		if slices.Contains(excl.Linters, "depguard") {
			t.Fatalf("depguard must never be disabled in exclusions (path=%q)", excl.Path)
		}
	}

	for _, feature := range discoverFeatures(t, root) {
		ucRule := "usecase-" + feature + "-pure"
		isoRule := "feature-" + feature + "-isolation"
		if _, ok := rules[ucRule]; !ok {
			t.Fatalf("feature %q is missing depguard rule %q in .golangci.yaml", feature, ucRule)
		}
		if _, ok := rules[isoRule]; !ok {
			t.Fatalf("feature %q is missing depguard rule %q in .golangci.yaml", feature, isoRule)
		}
	}
}

// Fitness Function 2: every shared/platform package and every implemented feature package
// must have explicit thresholds in .gremlins.yaml.
func TestEveryFeatureHasGremlinsPackageThreshold(t *testing.T) {
	t.Parallel()

	root := apiRoot(t)
	raw, err := os.ReadFile(filepath.Join(root, ".gremlins.yaml"))
	if err != nil {
		t.Fatalf("read .gremlins.yaml: %v", err)
	}
	var doc gremlinsDoc
	if err := yaml.Unmarshal(raw, &doc); err != nil {
		t.Fatalf("parse .gremlins.yaml: %v", err)
	}

	pkgs := doc.Unleash.Threshold.Packages
	requiredBase := []string{
		apiModulePath + "/internal/shared/...",
		apiModulePath + "/internal/platform/config",
		apiModulePath + "/internal/platform/httpapi",
		apiModulePath + "/internal/platform/observability",
	}
	for _, pkg := range requiredBase {
		if _, ok := pkgs[pkg]; !ok {
			t.Fatalf("missing required gremlins threshold for %q", pkg)
		}
	}

	for _, feature := range discoverFeatures(t, root) {
		for _, sub := range []string{"domain", "usecase", "infra/http", "infra/firebase"} {
			dir := filepath.Join(root, "internal", "features", feature, filepath.FromSlash(sub))
			if _, err := os.Stat(dir); err == nil {
				fullPkg := apiModulePath + "/internal/features/" + feature + "/" + sub
				if _, ok := pkgs[fullPkg]; !ok {
					t.Fatalf("feature package %q missing threshold in .gremlins.yaml", fullPkg)
				}
			}
		}
	}
}

// Fitness Function 3: every sqlc query file under db/queries/ may only reference its own feature table.
func TestSQLQueriesRespectFeatureTableOwnership(t *testing.T) {
	t.Parallel()

	root := apiRoot(t)
	queriesDir := filepath.Join(root, "db", "queries")
	entries, err := os.ReadDir(queriesDir)
	if os.IsNotExist(err) {
		return
	}
	if err != nil {
		t.Fatalf("read db/queries: %v", err)
	}

	tableOwner := map[string]string{
		"auth.sql":  "users",
		"lists.sql": "lists",
		"tasks.sql": "tasks",
	}
	commentPattern := regexp.MustCompile(`(?m)--.*$`)
	doUpdateSetPattern := regexp.MustCompile(`(?i)\bDO\s+UPDATE\s+SET\b`)
	tableRefPattern := regexp.MustCompile(`(?i)\b(?:FROM|JOIN|INTO|UPDATE)\s+([a-z_][a-z0-9_]*)`)

	for _, entry := range entries {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".sql") {
			continue
		}
		allowedTable, known := tableOwner[entry.Name()]
		if !known {
			t.Fatalf("unexpected query file %q: register its table ownership in architecture_test.go", entry.Name())
		}
		content, err := os.ReadFile(filepath.Join(queriesDir, entry.Name()))
		if err != nil {
			t.Fatalf("read %s: %v", entry.Name(), err)
		}
		cleaned := doUpdateSetPattern.ReplaceAllString(commentPattern.ReplaceAllString(string(content), ""), "")
		matches := tableRefPattern.FindAllStringSubmatch(cleaned, -1)
		for _, match := range matches {
			ref := strings.ToLower(match[1])
			if ref != allowedTable && ref != "unnest" {
				t.Fatalf("query file %s references foreign table %q (only %q allowed)", entry.Name(), ref, allowedTable)
			}
		}
	}
}

// Fitness Function 4: closed ApiErrorCode catalog must include every domain/edge code and match OpenAPI 3.1 schema.
func TestApiErrorCodeCatalogComplete(t *testing.T) {
	t.Parallel()

	catalog := app.AllErrorCodes()
	required := append(domainerr.BaseErrorCodes(), authdomain.ErrorCodes()...)
	required = append(required, listsdomain.ErrorCodes()...)
	required = append(required, tasksdomain.ErrorCodes()...)
	required = append(required, httpapi.EdgeErrorCodes()...)
	for _, code := range required {
		if !slices.Contains(catalog, code) {
			t.Fatalf("error code %q missing from app.AllErrorCodes()", code)
		}
	}

	_, api := app.NewRouter(app.RouterOptions{AppEnv: "development"})
	spec := api.OpenAPI()
	if spec.Components == nil || spec.Components.Schemas == nil {
		t.Fatalf("expected OpenAPI components.schemas")
	}
	errorCodeSchema := spec.Components.Schemas.Map()["ApiErrorCode"]
	if errorCodeSchema == nil {
		t.Fatalf("expected #/components/schemas/ApiErrorCode in OpenAPI spec")
	}
	if len(errorCodeSchema.Enum) != len(catalog) {
		t.Fatalf("OpenAPI ApiErrorCode enum has %d items, want %d", len(errorCodeSchema.Enum), len(catalog))
	}
	for i, code := range catalog {
		if errorCodeSchema.Enum[i] != string(code) {
			t.Fatalf("enum mismatch at %d: got %v, want %q", i, errorCodeSchema.Enum[i], code)
		}
	}
}
