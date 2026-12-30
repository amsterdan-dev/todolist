import type { Position } from '../../../../shared/domain/value-objects/position.vo';
import type { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import type { UserId } from '../../../../shared/domain/value-objects/user-id.vo';
import type { ListTitle } from '../value-objects/list-title.vo';
import type { ListColor, ListIllustration } from './list-options';

export interface ListSnapshot {
  id: string;
  userId: string;
  title: string;
  color: ListColor;
  illustration: ListIllustration;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateListProps {
  userId: string;
  title: string;
  color?: string;
  illustration?: string;
  position?: number;
  now?: Date;
}

export interface ListState {
  id: UniqueId;
  userId: UserId;
  title: ListTitle;
  color: ListColor;
  illustration: ListIllustration;
  position: Position;
  createdAt: Date;
  updatedAt: Date;
}
