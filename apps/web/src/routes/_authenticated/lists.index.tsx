import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router';
import { useCallback, useState } from 'react';
import { resolveAppErrorMessage } from '@/app/error-catalog';
import { listSummariesQueryOptions, ListsWorkspace, type ListSummary } from '@/features/lists';
import { CoverTransitionOverlay } from '@/shared/components/layout/cover-transition-overlay';

export const Route = createFileRoute('/_authenticated/lists/')({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(
      listSummariesQueryOptions(context.container.listRepository),
    ),
  component: ListsRoute,
});

function ListsRoute() {
  const navigate = useNavigate();
  const router = useRouter();
  const [openingList, setOpeningList] = useState<ListSummary | null>(null);

  const handleOpenList = useCallback(
    (list: ListSummary) => {
      setOpeningList(list);
      void router.preloadRoute({ to: '/lists/$listId', params: { listId: list.id } });
    },
    [router],
  );

  const handleCovered = useCallback(() => {
    if (!openingList) {
      return;
    }
    const targetId = openingList.id;
    void navigate({ to: '/lists/$listId', params: { listId: targetId } }).finally(() => {
      setOpeningList(null);
    });
  }, [navigate, openingList]);

  return (
    <>
      <ListsWorkspace onOpenList={handleOpenList} resolveError={resolveAppErrorMessage} />
      <CoverTransitionOverlay
        mode="fullscreen"
        active={
          openingList
            ? {
                illustration: openingList.illustration,
                color: openingList.color,
                title: openingList.title,
              }
            : null
        }
        onCovered={handleCovered}
      />
    </>
  );
}
