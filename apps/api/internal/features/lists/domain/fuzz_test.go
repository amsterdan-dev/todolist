package listsdomain_test

import (
	"testing"
	"unicode/utf8"

	listsdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

func FuzzListTitle(f *testing.F) {
	f.Add("")
	f.Add("   ")
	f.Add("Trabalho")
	f.Add("Lista com emoji 🚀 e acentos áéíóú")

	f.Fuzz(func(t *testing.T, raw string) {
		title, err := listsdomain.NewTitle(raw)
		if err != nil {
			return
		}
		runes := utf8.RuneCountInString(title.String())
		if runes < 1 || runes > listsdomain.MaxTitleRunes {
			t.Fatalf("accepted out-of-bounds title with %d runes", runes)
		}
	})
}

func FuzzBuildReorderPlan(f *testing.F) {
	f.Add(uint8(0), uint8(0))
	f.Add(uint8(1), uint8(1))
	f.Add(uint8(5), uint8(5))
	f.Add(uint8(4), uint8(3))

	f.Fuzz(func(t *testing.T, existingCount uint8, shift uint8) {
		n := int(existingCount % 16)
		existing := make([]domainid.ListID, 0, n)
		for range n {
			id, err := domainid.NewListID()
			if err != nil {
				t.Fatalf("new list id: %v", err)
			}
			existing = append(existing, id)
		}
		requested := make([]domainid.ListID, n)
		if n > 0 {
			off := int(shift) % n
			for i := range n {
				requested[i] = existing[(i+off)%n]
			}
		}

		plan, err := listsdomain.BuildReorderPlan(existing, requested)
		if n == 0 {
			if err == nil {
				t.Fatalf("expected error on empty reorder")
			}
			return
		}
		if err != nil {
			t.Fatalf("valid permutation failed: %v", err)
		}
		if len(plan) != n {
			t.Fatalf("plan length %d != %d", len(plan), n)
		}
		for i, entry := range plan {
			if entry.Position.Int() != i || !entry.ID.Equal(requested[i]) {
				t.Fatalf("plan mismatch at %d: %+v", i, entry)
			}
		}
	})
}
