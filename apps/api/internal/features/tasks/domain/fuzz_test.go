package tasksdomain_test

import (
	"testing"
	"unicode/utf8"

	tasksdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

func FuzzParseCivilDate(f *testing.F) {
	for _, seed := range []string{"", "2024-02-29", "2025-02-29", "2027-01-02", "0000-01-01", "9999-12-31", "2027-13-40"} {
		f.Add(seed)
	}
	f.Fuzz(func(t *testing.T, raw string) {
		d, err := tasksdomain.ParseCivilDate(raw)
		if err != nil {
			return
		}
		if d.String() != raw {
			t.Fatalf("roundtrip mismatch: input %q formatted as %q", raw, d.String())
		}
	})
}

func FuzzTaskTitle(f *testing.F) {
	for _, seed := range []string{"", "   ", "Comprar café", "🚀", "a"} {
		f.Add(seed)
	}
	f.Fuzz(func(t *testing.T, raw string) {
		title, err := tasksdomain.NewTitle(raw)
		if err != nil {
			return
		}
		n := utf8.RuneCountInString(title.String())
		if n < tasksdomain.MinTitleRunes || n > tasksdomain.MaxTitleRunes {
			t.Fatalf("accepted title out of bounds: %d runes", n)
		}
	})
}

func FuzzTaskDescription(f *testing.F) {
	for _, seed := range []string{"", "   ", "Detalhes da tarefa", "💡"} {
		f.Add(seed)
	}
	f.Fuzz(func(t *testing.T, raw string) {
		desc, err := tasksdomain.NewDescription(&raw)
		if err != nil || desc == nil {
			return
		}
		if utf8.RuneCountInString(desc.String()) > tasksdomain.MaxDescriptionRunes {
			t.Fatalf("accepted description over max runes")
		}
	})
}

func FuzzBuildReorderPlan(f *testing.F) {
	f.Add(uint8(0), uint8(0))
	f.Add(uint8(3), uint8(1))
	f.Add(uint8(5), uint8(2))
	f.Fuzz(func(t *testing.T, count uint8, mode uint8) {
		n := int(count % 12)
		existing := make([]domainid.TaskID, n)
		for i := range n {
			id, err := domainid.NewTaskID()
			if err != nil {
				t.Fatalf("new task id: %v", err)
			}
			existing[i] = id
		}
		requested := make([]domainid.TaskID, n)
		copy(requested, existing)
		if n > 1 {
			switch mode % 3 {
			case 0:
				requested[0], requested[n-1] = requested[n-1], requested[0]
			case 1:
				requested[n-1] = requested[0]
			case 2:
				requested = requested[:n-1]
			}
		}
		plan, err := tasksdomain.BuildReorderPlan(existing, requested)
		if err != nil {
			return
		}
		if len(plan) != n {
			t.Fatalf("plan len %d != %d", len(plan), n)
		}
		for i, entry := range plan {
			if entry.Position.Int() != i {
				t.Fatalf("non-dense position %d at index %d", entry.Position.Int(), i)
			}
		}
	})
}
