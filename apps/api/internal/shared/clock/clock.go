// Package clock provides an injectable UTC clock abstraction for deterministic domain and usecase logic.
package clock

import "time"

// Clock provides the current instant in UTC.
type Clock interface {
	Now() time.Time
}

// System implements Clock using time.Now().UTC().
type System struct{}

// Now returns the current system time normalized to UTC.
func (System) Now() time.Time {
	return time.Now().UTC()
}

type fixedClock struct {
	current time.Time
}

// Fixed returns a deterministic Clock that always returns t normalized to UTC.
func Fixed(t time.Time) Clock {
	return fixedClock{current: t.UTC()}
}

func (c fixedClock) Now() time.Time {
	return c.current
}

type funcClock func() time.Time

// Func adapts a function into a Clock, normalizing returned timestamps to UTC.
func Func(fn func() time.Time) Clock {
	return funcClock(fn)
}

func (f funcClock) Now() time.Time {
	return f().UTC()
}
