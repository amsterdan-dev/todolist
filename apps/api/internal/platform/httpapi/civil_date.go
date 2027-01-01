package httpapi

import (
	"encoding/json"
	"fmt"
	"time"

	"github.com/danielgtaylor/huma/v2"
)

const civilDateLayout = "2006-01-02"

// CivilDateDTO represents a YYYY-MM-DD calendar date in HTTP DTOs while keeping domain CivilDate pure.
type CivilDateDTO string

// Schema implements huma.SchemaProvider for OpenAPI 3.1 nullable calendar date fields.
func (CivilDateDTO) Schema(_ huma.Registry) *huma.Schema {
	return &huma.Schema{
		Type:        huma.TypeString,
		Nullable:    true,
		Format:      "date",
		Pattern:     `^\d{4}-\d{2}-\d{2}$`,
		Description: "Calendar date in YYYY-MM-DD format without timezone.",
	}
}

// UnmarshalJSON validates that the JSON value is a real YYYY-MM-DD calendar date.
func (d *CivilDateDTO) UnmarshalJSON(data []byte) error {
	var raw string
	if err := json.Unmarshal(data, &raw); err != nil {
		return fmt.Errorf("invalid date string: %w", err)
	}
	if len(raw) != len(civilDateLayout) {
		return fmt.Errorf("invalid date %q: expected YYYY-MM-DD", raw)
	}
	if _, err := time.Parse(civilDateLayout, raw); err != nil {
		return fmt.Errorf("invalid calendar date %q: %w", raw, err)
	}
	*d = CivilDateDTO(raw)
	return nil
}

// String returns the YYYY-MM-DD representation.
func (d CivilDateDTO) String() string {
	return string(d)
}
