package listsuc_test

import (
	"context"
	"errors"
	"slices"
	"testing"
	"time"

	listsdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/domain"
	listsuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/clock"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

type fakeListRepo struct {
	lists          map[domainid.ListID]*listsdomain.TodoList
	countOverride  int
	lockErr        error
	lockIDsErr     error
	createErr      error
	findErr        error
	findAllErr     error
	updateErr      error
	saveOrderErr   error
	deleteErr      error
	existsErr      error
	inTx           bool
	rolledBackSnap map[domainid.ListID]*listsdomain.TodoList
}

func newFakeListRepo() *fakeListRepo {
	return &fakeListRepo{lists: make(map[domainid.ListID]*listsdomain.TodoList)}
}

func (r *fakeListRepo) cloneState() map[domainid.ListID]*listsdomain.TodoList {
	snap := make(map[domainid.ListID]*listsdomain.TodoList, len(r.lists))
	for k, v := range r.lists {
		cp, _ := listsdomain.RehydrateTodoList(listsdomain.TodoListSnapshot{
			ID:           v.ID(),
			UserID:       v.UserID(),
			Title:        v.Title(),
			Color:        v.Color(),
			Illustration: v.Illustration(),
			Position:     v.Position(),
			CreatedAt:    v.CreatedAt(),
			UpdatedAt:    v.UpdatedAt(),
		})
		snap[k] = cp
	}
	return snap
}

type fakeStatefulTransactor struct {
	repo      *fakeListRepo
	commits   int
	rollbacks int
}

func (t *fakeStatefulTransactor) WithinTx(ctx context.Context, fn func(ctx context.Context) error) error {
	snapshot := t.repo.cloneState()
	t.repo.inTx = true
	err := fn(ctx)
	t.repo.inTx = false
	if err != nil {
		t.repo.lists = snapshot
		t.repo.rolledBackSnap = snapshot
		t.rollbacks++
		return err
	}
	t.commits++
	return nil
}

func (r *fakeListRepo) LockOwnerOrdering(_ context.Context, userID domainid.UserID) (listsdomain.OwnerOrderingState, error) {
	if !r.inTx {
		return listsdomain.OwnerOrderingState{}, errors.New("tx required")
	}
	if r.lockErr != nil {
		return listsdomain.OwnerOrderingState{}, r.lockErr
	}
	count := 0
	maxPos := -1
	for _, l := range r.lists {
		if l.UserID().Equal(userID) {
			count++
			if l.Position().Int() > maxPos {
				maxPos = l.Position().Int()
			}
		}
	}
	if r.countOverride > 0 {
		count = r.countOverride
	}
	nextPos, _ := listsdomain.NewPosition(maxPos + 1)
	return listsdomain.OwnerOrderingState{Count: count, NextPosition: nextPos}, nil
}

func (r *fakeListRepo) LockOwnerListIDs(_ context.Context, userID domainid.UserID) ([]domainid.ListID, error) {
	if !r.inTx {
		return nil, errors.New("tx required")
	}
	if r.lockIDsErr != nil {
		return nil, r.lockIDsErr
	}
	all, _ := r.FindAllByOwner(context.Background(), userID)
	ids := make([]domainid.ListID, 0, len(all))
	for _, l := range all {
		ids = append(ids, l.ID())
	}
	return ids, nil
}

func (r *fakeListRepo) Create(_ context.Context, list *listsdomain.TodoList) (*listsdomain.TodoList, error) {
	if r.createErr != nil {
		return nil, r.createErr
	}
	r.lists[list.ID()] = list
	return list, nil
}

func (r *fakeListRepo) FindByIDAndOwner(_ context.Context, id domainid.ListID, userID domainid.UserID) (*listsdomain.TodoList, error) {
	if r.findErr != nil {
		return nil, r.findErr
	}
	item, ok := r.lists[id]
	if !ok || !item.UserID().Equal(userID) {
		return nil, listsdomain.ErrListNotFound
	}
	return item, nil
}

func (r *fakeListRepo) FindAllByOwner(_ context.Context, userID domainid.UserID) ([]*listsdomain.TodoList, error) {
	if r.findAllErr != nil {
		return nil, r.findAllErr
	}
	out := make([]*listsdomain.TodoList, 0)
	for _, item := range r.lists {
		if item.UserID().Equal(userID) {
			out = append(out, item)
		}
	}
	slices.SortFunc(out, func(a, b *listsdomain.TodoList) int {
		return a.Position().Int() - b.Position().Int()
	})
	return out, nil
}

func (r *fakeListRepo) Update(_ context.Context, list *listsdomain.TodoList) (*listsdomain.TodoList, error) {
	if r.updateErr != nil {
		return nil, r.updateErr
	}
	r.lists[list.ID()] = list
	return list, nil
}

func (r *fakeListRepo) SaveOrder(_ context.Context, userID domainid.UserID, plan []listsdomain.ReorderEntry, updatedAt time.Time) error {
	if !r.inTx {
		return errors.New("tx required")
	}
	if r.saveOrderErr != nil {
		return r.saveOrderErr
	}
	for _, entry := range plan {
		item := r.lists[entry.ID]
		if item != nil && item.UserID().Equal(userID) {
			_ = item.UpdatePosition(entry.Position, updatedAt)
		}
	}
	return nil
}

func (r *fakeListRepo) Delete(_ context.Context, id domainid.ListID, userID domainid.UserID) error {
	if r.deleteErr != nil {
		return r.deleteErr
	}
	item, ok := r.lists[id]
	if !ok || !item.UserID().Equal(userID) {
		return listsdomain.ErrListNotFound
	}
	delete(r.lists, id)
	return nil
}

func (r *fakeListRepo) ExistsForOwner(_ context.Context, id domainid.ListID, userID domainid.UserID) (bool, error) {
	if r.existsErr != nil {
		return false, r.existsErr
	}
	item, ok := r.lists[id]
	return ok && item.UserID().Equal(userID), nil
}

type fakeCountsReader struct {
	counts map[domainid.ListID]listsuc.TaskCounts
	err    error
	calls  int
}

func (f *fakeCountsReader) CountByListIDs(_ context.Context, _ []domainid.ListID) (map[domainid.ListID]listsuc.TaskCounts, error) {
	f.calls++
	if f.err != nil {
		return nil, f.err
	}
	return f.counts, nil
}

func TestCreateListAndLimitsAndRollback(t *testing.T) {
	t.Parallel()

	now := time.Date(2027, 1, 2, 12, 0, 0, 0, time.UTC)
	uid, _ := domainid.ParseUserID("uid-1")
	repo := newFakeListRepo()
	txMgr := &fakeStatefulTransactor{repo: repo}
	uc := listsuc.NewCreateList(repo, txMgr, clock.Fixed(now))

	out1, err := uc.Execute(context.Background(), listsuc.CreateListInput{
		UserID: uid,
		Title:  "  Casa  ",
	})
	if err != nil {
		t.Fatalf("CreateList default failed: %v", err)
	}
	if out1.Title != "Casa" || out1.Color != "slate" || out1.Illustration != "sunburst" || out1.Position != 0 || txMgr.commits != 1 {
		t.Fatalf("unexpected out1: %+v", out1)
	}

	out2, err := uc.Execute(context.Background(), listsuc.CreateListInput{
		UserID:       uid,
		Title:        "Trabalho",
		Color:        "blue",
		Illustration: "rocket",
	})
	if err != nil || out2.Position != 1 || out2.Color != "blue" || out2.Illustration != "rocket" {
		t.Fatalf("unexpected out2: (%+v, %v)", out2, err)
	}

	// Input validation errors before transaction.
	if _, err := uc.Execute(context.Background(), listsuc.CreateListInput{UserID: uid, Title: ""}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListTitle, "")) {
		t.Fatalf("expected INVALID_LIST_TITLE, got %v", err)
	}
	if _, err := uc.Execute(context.Background(), listsuc.CreateListInput{UserID: uid, Title: "Ok", Color: "bad"}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListColor, "")) {
		t.Fatalf("expected INVALID_LIST_COLOR, got %v", err)
	}
	if _, err := uc.Execute(context.Background(), listsuc.CreateListInput{UserID: uid, Title: "Ok", Illustration: "bad"}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListIllustration, "")) {
		t.Fatalf("expected INVALID_LIST_ILLUSTRATION, got %v", err)
	}
	if _, err := uc.Execute(context.Background(), listsuc.CreateListInput{Title: "No User"}); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidUserID, "")) {
		t.Fatalf("expected INVALID_USER_ID on zero userID, got %v", err)
	}

	// Limit 200 rolls back transaction.
	repo.countOverride = 200
	if _, err := uc.Execute(context.Background(), listsuc.CreateListInput{UserID: uid, Title: "Over"}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeListLimitReached, "")) {
		t.Fatalf("expected LIST_LIMIT_REACHED, got %v", err)
	}
	repo.countOverride = 0

	// Lock error & create error roll back cleanly.
	repo.lockErr = errors.New("lock timeout")
	if _, err := uc.Execute(context.Background(), listsuc.CreateListInput{UserID: uid, Title: "LockFail"}); err == nil {
		t.Fatalf("expected lock error")
	}
	repo.lockErr = nil

	repo.createErr = errors.New("db down")
	if _, err := uc.Execute(context.Background(), listsuc.CreateListInput{UserID: uid, Title: "CreateFail"}); err == nil {
		t.Fatalf("expected create error")
	}
	if txMgr.rollbacks != 4 {
		t.Fatalf("expected 4 rollbacks, got %d", txMgr.rollbacks)
	}
}

func TestListReadUpdateReorderDeleteAndOwnership(t *testing.T) {
	t.Parallel()

	t0 := time.Date(2027, 1, 2, 12, 0, 0, 0, time.UTC)
	t1 := t0.Add(time.Hour)
	uid, _ := domainid.ParseUserID("uid-owner")
	otherUID, _ := domainid.ParseUserID("uid-other")
	repo := newFakeListRepo()
	txMgr := &fakeStatefulTransactor{repo: repo}
	counts := &fakeCountsReader{counts: map[domainid.ListID]listsuc.TaskCounts{}}

	listAll := listsuc.NewListUserLists(repo, counts)
	getByID := listsuc.NewGetListByID(repo, counts)
	create := listsuc.NewCreateList(repo, txMgr, clock.Fixed(t0))
	update := listsuc.NewUpdateList(repo, clock.Fixed(t1))
	reorder := listsuc.NewReorderLists(repo, txMgr, clock.Fixed(t1))
	del := listsuc.NewDeleteList(repo)
	checkOwn := listsuc.NewCheckListOwnership(repo)

	// Empty list returns non-nil empty slice without calling TaskCountsReader.
	empty, err := listAll.Execute(context.Background(), uid)
	if err != nil || empty == nil || len(empty) != 0 || counts.calls != 0 {
		t.Fatalf("unexpected empty list result: len=%d calls=%d err=%v", len(empty), counts.calls, err)
	}

	l1, _ := create.Execute(context.Background(), listsuc.CreateListInput{UserID: uid, Title: "One"})
	l2, _ := create.Execute(context.Background(), listsuc.CreateListInput{UserID: uid, Title: "Two"})
	id1, _ := domainid.ParseListID(l1.ID)
	id2, _ := domainid.ParseListID(l2.ID)
	counts.counts[id1] = listsuc.TaskCounts{Total: 5, Completed: 3}

	summaries, err := listAll.Execute(context.Background(), uid)
	if err != nil || len(summaries) != 2 || summaries[0].TotalTasks != 5 || summaries[0].CompletedTasks != 3 {
		t.Fatalf("unexpected summaries: %+v err=%v", summaries, err)
	}

	single, err := getByID.Execute(context.Background(), uid, id1)
	if err != nil || single.TotalTasks != 5 || single.CompletedTasks != 3 {
		t.Fatalf("GetListByID failed: %+v err=%v", single, err)
	}
	if _, err := getByID.Execute(context.Background(), otherUID, id1); !errors.Is(err, domainerr.NotFound(listsdomain.CodeListNotFound, "")) {
		t.Fatalf("expected LIST_NOT_FOUND for foreign owner, got %v", err)
	}

	// UpdateList success & errors.
	updated, err := update.Execute(context.Background(), listsuc.UpdateListInput{
		UserID:       uid,
		ListID:       id1,
		Title:        "One Edited",
		Color:        "rose",
		Illustration: "stars",
	})
	if err != nil || updated.Title != "One Edited" || updated.Color != "rose" || updated.Illustration != "stars" || !updated.UpdatedAt.Equal(t1) {
		t.Fatalf("UpdateList failed: (%+v, %v)", updated, err)
	}
	if _, err := update.Execute(context.Background(), listsuc.UpdateListInput{UserID: uid, ListID: id1, Title: "", Color: "rose", Illustration: "stars"}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListTitle, "")) {
		t.Fatalf("expected INVALID_LIST_TITLE")
	}
	if _, err := update.Execute(context.Background(), listsuc.UpdateListInput{UserID: uid, ListID: id1, Title: "X", Color: "bad", Illustration: "stars"}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListColor, "")) {
		t.Fatalf("expected INVALID_LIST_COLOR")
	}
	if _, err := update.Execute(context.Background(), listsuc.UpdateListInput{UserID: uid, ListID: id1, Title: "X", Color: "rose", Illustration: "bad"}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListIllustration, "")) {
		t.Fatalf("expected INVALID_LIST_ILLUSTRATION")
	}
	if _, err := update.Execute(context.Background(), listsuc.UpdateListInput{UserID: otherUID, ListID: id1, Title: "X", Color: "rose", Illustration: "stars"}); !errors.Is(err, domainerr.NotFound(listsdomain.CodeListNotFound, "")) {
		t.Fatalf("expected LIST_NOT_FOUND on update foreign")
	}

	// ReorderLists success & validation.
	if err := reorder.Execute(context.Background(), listsuc.ReorderListsInput{
		UserID:         uid,
		OrderedListIDs: []string{l2.ID, l1.ID},
	}); err != nil {
		t.Fatalf("ReorderLists failed: %v", err)
	}
	reordered, _ := listAll.Execute(context.Background(), uid)
	if reordered[0].ID != l2.ID || reordered[0].Position != 0 || reordered[1].ID != l1.ID || reordered[1].Position != 1 {
		t.Fatalf("unexpected reordered state: %+v", reordered)
	}
	if err := reorder.Execute(context.Background(), listsuc.ReorderListsInput{UserID: uid, OrderedListIDs: nil}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListReorder, "")) {
		t.Fatalf("expected INVALID_LIST_REORDER on empty")
	}
	over201 := make([]string, 201)
	if err := reorder.Execute(context.Background(), listsuc.ReorderListsInput{UserID: uid, OrderedListIDs: over201}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListReorder, "")) {
		t.Fatalf("expected INVALID_LIST_REORDER on >200")
	}
	if err := reorder.Execute(context.Background(), listsuc.ReorderListsInput{UserID: uid, OrderedListIDs: []string{"not-a-uuid"}}); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidID, "")) {
		t.Fatalf("expected INVALID_ID on bad uuid")
	}
	if err := reorder.Execute(context.Background(), listsuc.ReorderListsInput{UserID: uid, OrderedListIDs: []string{l1.ID}}); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeInvalidListReorder, "")) {
		t.Fatalf("expected INVALID_LIST_REORDER on partial ids")
	}

	// CheckListOwnership.
	if err := checkOwn.EnsureOwned(context.Background(), id1, uid); err != nil {
		t.Fatalf("expected owned: %v", err)
	}
	if err := checkOwn.EnsureOwned(context.Background(), id1, otherUID); !errors.Is(err, domainerr.NotFound(listsdomain.CodeListNotFound, "")) {
		t.Fatalf("expected LIST_NOT_FOUND for other owner")
	}

	// DeleteList.
	if err := del.Execute(context.Background(), otherUID, id1); !errors.Is(err, domainerr.NotFound(listsdomain.CodeListNotFound, "")) {
		t.Fatalf("expected LIST_NOT_FOUND on delete foreign")
	}
	if err := del.Execute(context.Background(), uid, id1); err != nil {
		t.Fatalf("DeleteList failed: %v", err)
	}

	// Repository / reader error propagation branches.
	repo.findAllErr = errors.New("db err")
	if _, err := listAll.Execute(context.Background(), uid); err == nil {
		t.Fatalf("expected FindAllByOwner error")
	}
	repo.findAllErr = nil

	counts.err = errors.New("counts err")
	if _, err := listAll.Execute(context.Background(), uid); err == nil {
		t.Fatalf("expected counts error in ListUserLists")
	}
	if _, err := getByID.Execute(context.Background(), uid, id2); err == nil {
		t.Fatalf("expected counts error in GetListByID")
	}
	counts.err = nil

	repo.findErr = errors.New("find err")
	if _, err := getByID.Execute(context.Background(), uid, id2); err == nil {
		t.Fatalf("expected find error in GetListByID")
	}
	if _, err := update.Execute(context.Background(), listsuc.UpdateListInput{UserID: uid, ListID: id2, Title: "T", Color: "blue", Illustration: "stars"}); err == nil {
		t.Fatalf("expected find error in UpdateList")
	}
	repo.findErr = nil

	repo.updateErr = listsdomain.ErrListNotFound
	if _, err := update.Execute(context.Background(), listsuc.UpdateListInput{UserID: uid, ListID: id2, Title: "T", Color: "blue", Illustration: "stars"}); !errors.Is(err, domainerr.NotFound(listsdomain.CodeListNotFound, "")) {
		t.Fatalf("expected LIST_NOT_FOUND when Update races with delete")
	}
	repo.updateErr = errors.New("update err")
	if _, err := update.Execute(context.Background(), listsuc.UpdateListInput{UserID: uid, ListID: id2, Title: "T", Color: "blue", Illustration: "stars"}); err == nil {
		t.Fatalf("expected update error")
	}
	repo.updateErr = nil

	repo.lockIDsErr = errors.New("lock err")
	if err := reorder.Execute(context.Background(), listsuc.ReorderListsInput{UserID: uid, OrderedListIDs: []string{l2.ID}}); err == nil {
		t.Fatalf("expected lockIDs error")
	}
	repo.lockIDsErr = nil

	repo.saveOrderErr = errors.New("save order err")
	if err := reorder.Execute(context.Background(), listsuc.ReorderListsInput{UserID: uid, OrderedListIDs: []string{l2.ID}}); err == nil {
		t.Fatalf("expected saveOrder error")
	}
	repo.saveOrderErr = nil

	repo.deleteErr = errors.New("delete err")
	if err := del.Execute(context.Background(), uid, id2); err == nil {
		t.Fatalf("expected delete error")
	}
	repo.deleteErr = nil

	repo.existsErr = errors.New("exists err")
	if err := checkOwn.EnsureOwned(context.Background(), id2, uid); err == nil {
		t.Fatalf("expected exists error")
	}
}
