// Package httpapi provides feature-agnostic HTTP/Huma v2 primitives, RFC 9457 errors, IP normalization, and rate limiting.
package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"sync"

	"github.com/danielgtaylor/huma/v2"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

// Edge error codes owned by the HTTP edge / infrastructure layer.
const (
	CodeValidationFailed    domainerr.Code = "VALIDATION_FAILED"
	CodeForbidden           domainerr.Code = "FORBIDDEN"
	CodeMethodNotAllowed    domainerr.Code = "METHOD_NOT_ALLOWED"
	CodePayloadTooLarge     domainerr.Code = "PAYLOAD_TOO_LARGE"
	CodeTooManyRequests     domainerr.Code = "TOO_MANY_REQUESTS"
	CodeUpstreamUnavailable domainerr.Code = "UPSTREAM_UNAVAILABLE"
	CodeNotReady            domainerr.Code = "NOT_READY"
	CodeInternalServerError domainerr.Code = "INTERNAL_SERVER_ERROR"

	problemContentType = "application/problem+json"
	jsonContentType    = "application/json"
)

// EdgeErrorCodes returns a copy of all HTTP/edge error codes.
func EdgeErrorCodes() []domainerr.Code {
	return []domainerr.Code{
		CodeValidationFailed,
		CodeForbidden,
		CodeMethodNotAllowed,
		CodePayloadTooLarge,
		CodeTooManyRequests,
		CodeUpstreamUnavailable,
		CodeNotReady,
		CodeInternalServerError,
	}
}

// ApiErrorCode is the closed OpenAPI 3.1 enum of stable UPPER_SNAKE_CASE API error codes.
//
//revive:disable-next-line:var-naming
type ApiErrorCode string

// Schema implements huma.SchemaProvider, referencing #/components/schemas/ApiErrorCode.
func (ApiErrorCode) Schema(r huma.Registry) *huma.Schema {
	if _, exists := r.Map()["ApiErrorCode"]; !exists {
		r.Map()["ApiErrorCode"] = &huma.Schema{
			Type:        huma.TypeString,
			Title:       "ApiErrorCode",
			Description: "Stable UPPER_SNAKE_CASE error code returned by the TodoList API.",
		}
	}
	return &huma.Schema{Ref: "#/components/schemas/ApiErrorCode"}
}

// ApiProblemDetails represents an RFC 9457 Problem Details error response.
//
//revive:disable-next-line:var-naming
type ApiProblemDetails struct {
	Type      string              `json:"type,omitempty"`
	Title     string              `json:"title,omitempty"`
	Status    int                 `json:"status"`
	Detail    string              `json:"detail,omitempty"`
	Code      ApiErrorCode        `json:"code"`
	RequestID string              `json:"requestId,omitempty"`
	Errors    []*huma.ErrorDetail `json:"errors,omitempty"`
}

// Error implements the error interface.
func (p *ApiProblemDetails) Error() string {
	if p.Detail != "" {
		return string(p.Code) + ": " + p.Detail
	}
	return string(p.Code)
}

// GetStatus implements huma.StatusError.
func (p *ApiProblemDetails) GetStatus() int {
	return p.Status
}

// ContentType implements huma.ContentTypeFilter so JSON errors are serialized as application/problem+json.
func (p *ApiProblemDetails) ContentType(ct string) string {
	if ct == jsonContentType {
		return problemContentType
	}
	return ct
}

// NewProblem constructs a standardized RFC 9457 ApiProblemDetails payload.
func NewProblem(status int, code domainerr.Code, detail string, requestID string, errs ...*huma.ErrorDetail) *ApiProblemDetails {
	return &ApiProblemDetails{
		Type:      "about:blank",
		Title:     http.StatusText(status),
		Status:    status,
		Detail:    detail,
		Code:      ApiErrorCode(code),
		RequestID: requestID,
		Errors:    errs,
	}
}

// MapDomainError converts a semantic domain error into an RFC 9457 ApiProblemDetails response.
func MapDomainError(err error, requestID string) *ApiProblemDetails {
	var domErr *domainerr.Error
	if !errors.As(err, &domErr) {
		return NewProblem(
			http.StatusInternalServerError,
			CodeInternalServerError,
			"An unexpected internal error occurred.",
			requestID,
		)
	}
	status := statusFromDomainKind(domErr.Kind)
	return NewProblem(status, domErr.Code, domErr.Message, requestID)
}

func statusFromDomainKind(kind domainerr.Kind) int {
	switch kind {
	case domainerr.KindInvalidInput:
		return http.StatusBadRequest
	case domainerr.KindUnauthenticated:
		return http.StatusUnauthorized
	case domainerr.KindForbidden:
		return http.StatusForbidden
	case domainerr.KindNotFound:
		return http.StatusNotFound
	case domainerr.KindUnavailable:
		return http.StatusServiceUnavailable
	default:
		return http.StatusInternalServerError
	}
}

var configureErrorFactoryOnce sync.Once

// ConfigureHumaErrorFactory registers the RFC 9457 error constructor with Huma v2 exactly once.
func ConfigureHumaErrorFactory() {
	configureErrorFactoryOnce.Do(func() {
		huma.NewError = buildHumaProblem
	})
}

func buildHumaProblem(status int, message string, errs ...error) huma.StatusError {
	details := make([]*huma.ErrorDetail, 0, len(errs))
	for _, err := range errs {
		if err == nil {
			continue
		}
		var detail *huma.ErrorDetail
		if errors.As(err, &detail) {
			details = append(details, detail)
			continue
		}
		details = append(details, &huma.ErrorDetail{Message: err.Error()})
	}
	if len(details) == 0 {
		details = nil
	}
	return NewProblem(status, edgeCodeForHTTPStatus(status), message, "", details...)
}

func edgeCodeForHTTPStatus(status int) domainerr.Code {
	switch status {
	case http.StatusBadRequest, http.StatusUnprocessableEntity:
		return CodeValidationFailed
	case http.StatusForbidden:
		return CodeForbidden
	case http.StatusMethodNotAllowed:
		return CodeMethodNotAllowed
	case http.StatusRequestEntityTooLarge:
		return CodePayloadTooLarge
	case http.StatusTooManyRequests:
		return CodeTooManyRequests
	case http.StatusServiceUnavailable:
		return CodeUpstreamUnavailable
	default:
		return CodeInternalServerError
	}
}

// WriteProblem writes an RFC 9457 JSON response directly to an http.ResponseWriter.
func WriteProblem(w http.ResponseWriter, problem *ApiProblemDetails, extraHeaders ...[2]string) {
	w.Header().Set("Content-Type", problemContentType)
	w.Header().Set("Cache-Control", "private, no-store")
	for _, hdr := range extraHeaders {
		if hdr[0] != "" && hdr[1] != "" {
			w.Header().Set(hdr[0], hdr[1])
		}
	}
	w.WriteHeader(problem.Status)
	_ = json.NewEncoder(w).Encode(problem)
}
