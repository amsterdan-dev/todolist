import type { ListSummaryOutput } from '@todolist/contracts';

import { Sheet, SheetContent, SheetTitle } from '../../../shared/components/ui/sheet/index';
import { ListIllustrationArt } from '../../../shared/illustrations/index';
import { cn } from '../../../shared/lib/cn';
import { LIST_COLOR_PALETTE } from '../../../shared/lib/list-palette';

export interface ListSwitcherSheetProps {
  open: boolean;
  activeListId: string;
  lists: ListSummaryOutput[];
  onOpenChange: (open: boolean) => void;
  onSelectList: (listId: string) => void;
}

export function ListSwitcherSheet({
  open,
  activeListId,
  lists,
  onOpenChange,
  onSelectList,
}: ListSwitcherSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetTitle className="font-display text-lg font-extrabold text-foreground">
          Suas listas
        </SheetTitle>
        <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
          {lists.map((list) => {
            const palette = LIST_COLOR_PALETTE[list.color];
            const isCurrent = list.id === activeListId;
            return (
              <button
                key={list.id}
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onSelectList(list.id);
                }}
                className={cn(
                  'flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-all cursor-pointer',
                  palette.cardBg,
                  isCurrent ? 'border-foreground ring-2 ring-foreground/20' : palette.cardBorder,
                )}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface/75 p-1 dark:bg-black/20">
                  <ListIllustrationArt illustration={list.illustration} className="size-8" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-sm font-bold', palette.accentText)}>
                    {list.title}
                  </span>
                  <span className={cn('block text-xs opacity-80 tabular-nums', palette.accentText)}>
                    {list.completedTasks}/{list.totalTasks} concluídas
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}
