package listsdomain_test

import (
	"errors"
	"strings"
	"testing"
	"time"

	listsdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

func mustListID(t *testing.T) domainid.ListID {
	t.Helper()
	id, err := domainid.NewListID()
	if err != nil {
		t.Fatalf("new list id: %v", err)
	}
	return id
}

func mustUserID(t *testing.T, raw string) domainid.UserID {
	t.Helper()
	id, err := domainid.ParseUserID(raw)
	if err != nil {
		t.Fatalf("parse user id: %v", err)
	}
	return id
}

func TestListValueObjects(t *testing.T) {
	t.Parallel()

	title, err := listsdomain.NewTitle("  Compras da Semana  ")
	if err != nil || title.String() != "Compras da Semana" {
		t.Fatalf("got (%q, %v)", title.String(), err)
	}
	if _, err := listsdomain.NewTitle(strings.Repeat("ã", listsdomain.MaxTitleRunes)); err != nil {
		t.Fatalf("exact 80 runes must pass: %v", err)
	}
	for _, bad := range []string{"", "   ", strings.Repeat("ã", listsdomain.MaxTitleRunes+1)} {
		if _, err := listsdomain.NewTitle(bad); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListTitle, "")) {
			t.Fatalf("title %q: got %v, want INVALID_LIST_TITLE", bad, err)
		}
	}

	colors := []listsdomain.Color{
		listsdomain.ColorSlate,
		listsdomain.ColorBlue,
		listsdomain.ColorEmerald,
		listsdomain.ColorAmber,
		listsdomain.ColorRose,
		listsdomain.ColorViolet,
	}
	for _, c := range colors {
		got, err := listsdomain.ParseColor(" " + strings.ToUpper(string(c)) + " ")
		if err != nil || got != c {
			t.Fatalf("color %q: got (%q, %v)", c, got, err)
		}
	}
	if c, err := listsdomain.ParseColorOrDefault("   "); err != nil || c != listsdomain.DefaultColor {
		t.Fatalf("default color: got (%q, %v)", c, err)
	}
	if c, err := listsdomain.ParseColorOrDefault("violet"); err != nil || c != listsdomain.ColorViolet {
		t.Fatalf("explicit color: got (%q, %v)", c, err)
	}
	if _, err := listsdomain.ParseColor("neon"); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListColor, "")) {
		t.Fatalf("invalid color: got %v", err)
	}

	illustrations := []listsdomain.Illustration{
		listsdomain.IllustrationSunburst,
		listsdomain.IllustrationBotanical,
		listsdomain.IllustrationWave,
		listsdomain.IllustrationMountain,
		listsdomain.IllustrationRocket,
		listsdomain.IllustrationBooks,
		listsdomain.IllustrationCoffee,
		listsdomain.IllustrationMusic,
		listsdomain.IllustrationPalette,
		listsdomain.IllustrationCompass,
		listsdomain.IllustrationLightning,
		listsdomain.IllustrationGarden,
		listsdomain.IllustrationCity,
		listsdomain.IllustrationPaperPlane,
		listsdomain.IllustrationStars,
	}
	if len(illustrations) != 15 {
		t.Fatalf("expected 15 illustrations, got %d", len(illustrations))
	}
	for _, ill := range illustrations {
		got, err := listsdomain.ParseIllustration(" " + strings.ToUpper(string(ill)) + " ")
		if err != nil || got != ill {
			t.Fatalf("illustration %q: got (%q, %v)", ill, got, err)
		}
	}
	if ill, err := listsdomain.ParseIllustrationOrDefault("  "); err != nil || ill != listsdomain.DefaultIllustration {
		t.Fatalf("default illustration: got (%q, %v)", ill, err)
	}
	if ill, err := listsdomain.ParseIllustrationOrDefault("paper-plane"); err != nil || ill != listsdomain.IllustrationPaperPlane {
		t.Fatalf("explicit illustration: got (%q, %v)", ill, err)
	}
	if _, err := listsdomain.ParseIllustration("photo"); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListIllustration, "")) {
		t.Fatalf("invalid illustration: got %v", err)
	}

	pos0, err := listsdomain.NewPosition(0)
	if err != nil || pos0.Int() != 0 {
		t.Fatalf("pos0: got (%d, %v)", pos0.Int(), err)
	}
	if _, err := listsdomain.NewPosition(-1); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidPosition, "")) {
		t.Fatalf("negative pos: got %v", err)
	}
}

func TestTodoListAggregateAndMutations(t *testing.T) {
	t.Parallel()

	id := mustListID(t)
	uid := mustUserID(t, "uid-1")
	title, _ := listsdomain.NewTitle("Trabalho")
	pos, _ := listsdomain.NewPosition(2)
	brt := time.FixedZone("BRT", -3*3600)
	t0 := time.Date(2027, 1, 2, 10, 0, 0, 0, brt)

	l, err := listsdomain.NewTodoList(listsdomain.TodoListParams{
		ID:           id,
		UserID:       uid,
		Title:        title,
		Color:        listsdomain.ColorBlue,
		Illustration: listsdomain.IllustrationRocket,
		Position:     pos,
		Now:          t0,
	})
	if err != nil {
		t.Fatalf("NewTodoList failed: %v", err)
	}
	if !l.ID().Equal(id) || !l.UserID().Equal(uid) || l.Title().String() != "Trabalho" ||
		l.Color() != listsdomain.ColorBlue || l.Illustration() != listsdomain.IllustrationRocket ||
		l.Position().Int() != 2 || l.CreatedAt().Location() != time.UTC || !l.CreatedAt().Equal(t0) || !l.UpdatedAt().Equal(t0) {
		t.Fatalf("unexpected list fields")
	}

	newTitle, _ := listsdomain.NewTitle("Estudos")
	t1 := t0.Add(time.Hour)
	if err := l.UpdateDetails(newTitle, listsdomain.ColorEmerald, listsdomain.IllustrationBooks, t1); err != nil {
		t.Fatalf("UpdateDetails failed: %v", err)
	}
	if l.Title().String() != "Estudos" || l.Color() != listsdomain.ColorEmerald || l.Illustration() != listsdomain.IllustrationBooks || !l.UpdatedAt().Equal(t1) {
		t.Fatalf("UpdateDetails did not mutate fields")
	}
	if err := l.UpdateDetails(listsdomain.Title{}, listsdomain.ColorBlue, listsdomain.IllustrationStars, t1); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListTitle, "")) {
		t.Fatalf("expected INVALID_LIST_TITLE on empty title")
	}
	if err := l.UpdateDetails(newTitle, "invalid", listsdomain.IllustrationStars, t1); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListColor, "")) {
		t.Fatalf("expected INVALID_LIST_COLOR")
	}
	if err := l.UpdateDetails(newTitle, listsdomain.ColorRose, "invalid", t1); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListIllustration, "")) {
		t.Fatalf("expected INVALID_LIST_ILLUSTRATION")
	}

	pos5, _ := listsdomain.NewPosition(5)
	t2 := t1.Add(time.Minute)
	if err := l.UpdatePosition(pos5, t2); err != nil || l.Position().Int() != 5 || !l.UpdatedAt().Equal(t2) {
		t.Fatalf("UpdatePosition failed: err=%v pos=%d", err, l.Position().Int())
	}

	// Rehydration invariant failures.
	if _, err := listsdomain.RehydrateTodoList(listsdomain.TodoListSnapshot{UserID: uid, Title: title, Color: listsdomain.ColorSlate, Illustration: listsdomain.IllustrationSunburst}); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidID, "")) {
		t.Fatalf("expected INVALID_ID")
	}
	if _, err := listsdomain.RehydrateTodoList(listsdomain.TodoListSnapshot{ID: id, Title: title, Color: listsdomain.ColorSlate, Illustration: listsdomain.IllustrationSunburst}); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidUserID, "")) {
		t.Fatalf("expected INVALID_USER_ID")
	}
	if _, err := listsdomain.RehydrateTodoList(listsdomain.TodoListSnapshot{ID: id, UserID: uid, Color: listsdomain.ColorSlate, Illustration: listsdomain.IllustrationSunburst}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListTitle, "")) {
		t.Fatalf("expected INVALID_LIST_TITLE")
	}
	if _, err := listsdomain.RehydrateTodoList(listsdomain.TodoListSnapshot{ID: id, UserID: uid, Title: title, Color: "bad", Illustration: listsdomain.IllustrationSunburst}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListColor, "")) {
		t.Fatalf("expected INVALID_LIST_COLOR")
	}
	if _, err := listsdomain.RehydrateTodoList(listsdomain.TodoListSnapshot{ID: id, UserID: uid, Title: title, Color: listsdomain.ColorSlate, Illustration: "bad"}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListIllustration, "")) {
		t.Fatalf("expected INVALID_LIST_ILLUSTRATION")
	}
}

func TestListPoliciesAndErrorCodes(t *testing.T) {
	t.Parallel()

	if err := listsdomain.EnsureWithinLimit(199); err != nil {
		t.Fatalf("199 lists must be allowed: %v", err)
	}
	if err := listsdomain.EnsureWithinLimit(200); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeListLimitReached, "")) {
		t.Fatalf("200 lists must fail with LIST_LIMIT_REACHED, got %v", err)
	}

	id1, id2, id3, foreign := mustListID(t), mustListID(t), mustListID(t), mustListID(t)
	plan, err := listsdomain.BuildReorderPlan([]domainid.ListID{id1, id2, id3}, []domainid.ListID{id3, id1, id2})
	if err != nil {
		t.Fatalf("valid reorder failed: %v", err)
	}
	if len(plan) != 3 || !plan[0].ID.Equal(id3) || plan[0].Position.Int() != 0 ||
		!plan[1].ID.Equal(id1) || plan[1].Position.Int() != 1 ||
		!plan[2].ID.Equal(id2) || plan[2].Position.Int() != 2 {
		t.Fatalf("unexpected reorder plan: %+v", plan)
	}

	// Exact max 200 items succeeds; 201 items fails.
	ids200 := make([]domainid.ListID, 0, listsdomain.MaxListsPerUser)
	for range listsdomain.MaxListsPerUser {
		ids200 = append(ids200, mustListID(t))
	}
	if _, err := listsdomain.BuildReorderPlan(ids200, ids200); err != nil {
		t.Fatalf("200-item reorder must pass: %v", err)
	}
	ids201 := append(ids200, mustListID(t))
	if _, err := listsdomain.BuildReorderPlan(ids201, ids201); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListReorder, "")) {
		t.Fatalf("201-item reorder must fail")
	}

	for _, tc := range []struct {
		name      string
		existing  []domainid.ListID
		requested []domainid.ListID
	}{
		{"empty", nil, nil},
		{"length mismatch", []domainid.ListID{id1, id2}, []domainid.ListID{id1}},
		{"unknown foreign id", []domainid.ListID{id1, id2}, []domainid.ListID{id1, foreign}},
		{"duplicate id", []domainid.ListID{id1, id2}, []domainid.ListID{id1, id1}},
	} {
		if _, err := listsdomain.BuildReorderPlan(tc.existing, tc.requested); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListReorder, "")) {
			t.Fatalf("case %s: got %v, want INVALID_LIST_REORDER", tc.name, err)
		}
	}

	codes := listsdomain.ErrorCodes()
	if len(codes) != 6 {
		t.Fatalf("expected 6 list error codes, got %d", len(codes))
	}
	codes[0] = "MUTATED"
	if listsdomain.ErrorCodes()[0] != listsdomain.CodeInvalidListTitle {
		t.Fatalf("expected ErrorCodes defensive copy")
	}
}
