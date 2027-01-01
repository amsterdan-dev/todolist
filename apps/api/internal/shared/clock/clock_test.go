package clock_test

import (
	"testing"
	"time"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/clock"
)

func TestSystemClockReturnsUTC(t *testing.T) {
	t.Parallel()

	before := time.Now().UTC().Add(-time.Second)
	got := (clock.System{}).Now()
	after := time.Now().UTC().Add(time.Second)

	if got.Location() != time.UTC {
		t.Fatalf("expected UTC location, got %v", got.Location())
	}
	if got.Before(before) || got.After(after) {
		t.Fatalf("system clock %v outside expected bounds [%v, %v]", got, before, after)
	}
}

func TestFixedClockNormalizesToUTC(t *testing.T) {
	t.Parallel()

	brt := time.FixedZone("BRT", -3*60*60)
	local := time.Date(2027, 1, 15, 10, 30, 0, 0, brt)

	c := clock.Fixed(local)
	got := c.Now()

	if got.Location() != time.UTC {
		t.Fatalf("expected UTC location, got %v", got.Location())
	}
	if !got.Equal(local) {
		t.Fatalf("got %v, want instant equal to %v", got, local)
	}
	if got.Hour() != 13 {
		t.Fatalf("expected hour 13 UTC, got %d", got.Hour())
	}
}

func TestFuncClockNormalizesToUTC(t *testing.T) {
	t.Parallel()

	calls := 0
	zone := time.FixedZone("CET", 1*60*60)
	base := time.Date(2027, 6, 1, 12, 0, 0, 0, zone)

	c := clock.Func(func() time.Time {
		calls++
		return base.Add(time.Duration(calls) * time.Minute)
	})

	first := c.Now()
	second := c.Now()

	if first.Location() != time.UTC || second.Location() != time.UTC {
		t.Fatalf("expected UTC locations, got %v and %v", first.Location(), second.Location())
	}
	if second.Sub(first) != time.Minute {
		t.Fatalf("expected 1m delta, got %v", second.Sub(first))
	}
}
