package listsdomain

import (
	"strings"
	"unicode/utf8"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

// MaxTitleRunes is the maximum UTF-8 rune count of a list title.
const MaxTitleRunes = 80

// Title is a validated, trimmed TodoList title (1..80 UTF-8 runes).
type Title struct {
	value string
}

// NewTitle validates and trims a list title.
func NewTitle(raw string) (Title, error) {
	trimmed := strings.TrimSpace(raw)
	runes := utf8.RuneCountInString(trimmed)
	if runes == 0 || runes > MaxTitleRunes {
		return Title{}, domainerr.InvalidInput(
			CodeInvalidListTitle,
			"list title must be between 1 and 80 characters",
		)
	}
	return Title{value: trimmed}, nil
}

// String returns the canonical trimmed title.
func (t Title) String() string {
	return t.value
}

// Color represents the closed AA color palette for TodoList cards.
type Color string

// Allowed AA list card colors.
const (
	ColorSlate   Color = "slate"
	ColorBlue    Color = "blue"
	ColorEmerald Color = "emerald"
	ColorAmber   Color = "amber"
	ColorRose    Color = "rose"
	ColorViolet  Color = "violet"

	// DefaultColor is applied when color is omitted on list creation.
	DefaultColor = ColorSlate
)

// ParseColor validates raw into a closed Color enum value.
func ParseColor(raw string) (Color, error) {
	c := Color(strings.TrimSpace(strings.ToLower(raw)))
	switch c {
	case ColorSlate, ColorBlue, ColorEmerald, ColorAmber, ColorRose, ColorViolet:
		return c, nil
	default:
		return "", domainerr.InvalidInput(CodeInvalidListColor, "unsupported list color")
	}
}

// ParseColorOrDefault returns DefaultColor when raw is blank, otherwise validates strictly.
func ParseColorOrDefault(raw string) (Color, error) {
	if strings.TrimSpace(raw) == "" {
		return DefaultColor, nil
	}
	return ParseColor(raw)
}

// Illustration represents the closed set of 15 bespoke 2D SVG list covers in v1.
type Illustration string

// Allowed 2D SVG cover illustrations in v1 (15 options).
const (
	IllustrationSunburst   Illustration = "sunburst"
	IllustrationBotanical  Illustration = "botanical"
	IllustrationWave       Illustration = "wave"
	IllustrationMountain   Illustration = "mountain"
	IllustrationRocket     Illustration = "rocket"
	IllustrationBooks      Illustration = "books"
	IllustrationCoffee     Illustration = "coffee"
	IllustrationMusic      Illustration = "music"
	IllustrationPalette    Illustration = "palette"
	IllustrationCompass    Illustration = "compass"
	IllustrationLightning  Illustration = "lightning"
	IllustrationGarden     Illustration = "garden"
	IllustrationCity       Illustration = "city"
	IllustrationPaperPlane Illustration = "paper-plane"
	IllustrationStars      Illustration = "stars"

	// DefaultIllustration is applied when illustration is omitted on list creation.
	DefaultIllustration = IllustrationSunburst
)

var validIllustrations = map[Illustration]struct{}{
	IllustrationSunburst:   {},
	IllustrationBotanical:  {},
	IllustrationWave:       {},
	IllustrationMountain:   {},
	IllustrationRocket:     {},
	IllustrationBooks:      {},
	IllustrationCoffee:     {},
	IllustrationMusic:      {},
	IllustrationPalette:    {},
	IllustrationCompass:    {},
	IllustrationLightning:  {},
	IllustrationGarden:     {},
	IllustrationCity:       {},
	IllustrationPaperPlane: {},
	IllustrationStars:      {},
}

// ParseIllustration validates raw into one of the 15 allowed SVG illustrations.
func ParseIllustration(raw string) (Illustration, error) {
	ill := Illustration(strings.TrimSpace(strings.ToLower(raw)))
	if _, ok := validIllustrations[ill]; !ok {
		return "", domainerr.InvalidInput(CodeInvalidListIllustration, "unsupported list illustration")
	}
	return ill, nil
}

// ParseIllustrationOrDefault returns DefaultIllustration when raw is blank, otherwise validates strictly.
func ParseIllustrationOrDefault(raw string) (Illustration, error) {
	if strings.TrimSpace(raw) == "" {
		return DefaultIllustration, nil
	}
	return ParseIllustration(raw)
}

// Position is a non-negative zero-based ordering index for a TodoList.
type Position struct {
	value int
}

// NewPosition constructs a Position ensuring value >= 0.
func NewPosition(value int) (Position, error) {
	if value < 0 {
		return Position{}, domainerr.InvalidInput(domainerr.CodeInvalidPosition, "position must be non-negative")
	}
	return Position{value: value}, nil
}

// Int returns the integer position value.
func (p Position) Int() int {
	return p.value
}
