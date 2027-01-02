import type { IllustrationKey, ListId, PaletteColor } from '@/shared/kernel';

export interface TodoList {
  readonly id: ListId;
  readonly title: string;
  readonly color: PaletteColor;
  readonly illustration: IllustrationKey;
  readonly position: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ListSummary extends TodoList {
  readonly totalTasks: number;
  readonly completedTasks: number;
}

export interface CreateListPayload {
  readonly title: string;
  readonly color?: PaletteColor;
  readonly illustration?: IllustrationKey;
}

export interface UpdateListPayload {
  readonly listId: ListId;
  readonly title: string;
  readonly color: PaletteColor;
  readonly illustration: IllustrationKey;
}
