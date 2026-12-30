export type ListColorValue = 'slate' | 'blue' | 'emerald' | 'amber' | 'rose' | 'violet';

export type ListIllustrationValue =
  | 'sunburst'
  | 'botanical'
  | 'wave'
  | 'mountain'
  | 'rocket'
  | 'books'
  | 'coffee'
  | 'music'
  | 'palette'
  | 'compass'
  | 'lightning'
  | 'garden'
  | 'city'
  | 'paper-plane'
  | 'stars';

export interface ListRecord {
  id: string;
  userId: string;
  title: string;
  color: ListColorValue;
  illustration: ListIllustrationValue;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListSummaryDto extends ListRecord {
  totalTasks: number;
  pendingTasks: number;
  completedTasks: number;
}

export interface CreateListCommand {
  userId: string;
  title: string;
  color?: ListColorValue;
  illustration?: ListIllustrationValue;
}

export interface UpdateListCommand {
  userId: string;
  listId: string;
  title?: string;
  color?: ListColorValue;
  illustration?: ListIllustrationValue;
}

export interface ReorderListsCommand {
  userId: string;
  orderedListIds: string[];
}

export interface DeleteListCommand {
  userId: string;
  listId: string;
}
