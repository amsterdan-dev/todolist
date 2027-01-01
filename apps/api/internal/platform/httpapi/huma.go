package httpapi

import (
	"reflect"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"
	"github.com/go-chi/chi/v5"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

// APIOptions configures the Huma v2 OpenAPI 3.1 engine.
type APIOptions struct {
	AppEnv     string
	ErrorCodes []domainerr.Code
}

// NewAPI initializes a Huma v2 API over Chi with strict OpenAPI 3.1 hygiene and closed ApiErrorCode schema.
func NewAPI(router chi.Router, opts APIOptions) huma.API {
	ConfigureHumaErrorFactory()

	cfg := huma.DefaultConfig("TodoList API", "1.0.0")
	cfg.CreateHooks = nil
	cfg.SchemasPath = ""

	if opts.AppEnv == "development" {
		cfg.DocsRenderer = huma.DocsRendererScalar
		cfg.DocsPath = "/docs"
		cfg.OpenAPIPath = "/openapi"
	} else {
		cfg.DocsPath = ""
		cfg.OpenAPIPath = ""
	}

	api := humachi.New(router, cfg)
	registerErrorSchemas(api.OpenAPI().Components.Schemas, opts.ErrorCodes)
	return api
}

func registerErrorSchemas(registry huma.Registry, codes []domainerr.Code) {
	enumValues := make([]any, 0, len(codes))
	for _, code := range codes {
		enumValues = append(enumValues, string(code))
	}
	registry.Map()["ApiErrorCode"] = &huma.Schema{
		Type:        huma.TypeString,
		Title:       "ApiErrorCode",
		Description: "Stable UPPER_SNAKE_CASE error code returned by the TodoList API.",
		Enum:        enumValues,
	}
	registry.Schema(reflect.TypeFor[ApiProblemDetails](), true, "")
}
