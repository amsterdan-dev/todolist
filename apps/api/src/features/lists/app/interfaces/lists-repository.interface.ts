import type {
  ListColorValue,
  ListIllustrationValue,
  ListRecord,
  ListSummaryDto,
} from '../dtos/list.dto';

export interface CreateListParams {
  id: string;
  userId: string;
  title: string;
  color: ListColorValue;
  illustration: ListIllustrationValue;
}

export interface UpdateListParams {
  userId: string;
  listId: string;
  title?: string;
  color?: ListColorValue;
  illustration?: ListIllustrationValue;
}

export interface ListsRepository {
  findSummariesByUserId(userId: string): Promise<ListSummaryDto[]>;
  findIdsByUserId(userId: string): Promise<string[]>;
  createAtEnd(params: CreateListParams): Promise<ListRecord>;
  updateByIdAndUserId(params: UpdateListParams): Promise<ListRecord | null>;
  reorderByUserId(userId: string, orderedListIds: string[]): Promise<void>;
  deleteByIdAndUserId(userId: string, listId: string): Promise<boolean>;
}
