import { Position } from '../../../../shared/domain/value-objects/position.vo';
import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { UserId } from '../../../../shared/domain/value-objects/user-id.vo';
import { ListTitle } from '../value-objects/list-title.vo';
import { assertListColor, assertListIllustration } from './list-options';
import type { CreateListProps, ListSnapshot, ListState } from './list-types';

export class List {
  private readonly state: ListState;

  private constructor(state: ListState) {
    this.state = state;
  }

  static create(props: CreateListProps): List {
    const timestamp = props.now ?? new Date();
    return new List({
      id: UniqueId.create(),
      userId: UserId.fromString(props.userId),
      title: ListTitle.create(props.title),
      color: assertListColor(props.color ?? 'slate'),
      illustration: assertListIllustration(props.illustration ?? 'sunburst'),
      position: Position.create(props.position ?? 0),
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  }

  static reconstitute(snapshot: ListSnapshot): List {
    return new List({
      id: UniqueId.fromString(snapshot.id),
      userId: UserId.fromString(snapshot.userId),
      title: ListTitle.create(snapshot.title),
      color: assertListColor(snapshot.color),
      illustration: assertListIllustration(snapshot.illustration),
      position: Position.create(snapshot.position),
      createdAt: snapshot.createdAt,
      updatedAt: snapshot.updatedAt,
    });
  }

  rename(newTitle: string, now: Date = new Date()): void {
    this.state.title = ListTitle.create(newTitle);
    this.state.updatedAt = now;
  }

  changeColor(color: string, now: Date = new Date()): void {
    this.state.color = assertListColor(color);
    this.state.updatedAt = now;
  }

  changeIllustration(illustration: string, now: Date = new Date()): void {
    this.state.illustration = assertListIllustration(illustration);
    this.state.updatedAt = now;
  }

  updatePosition(position: number, now: Date = new Date()): void {
    this.state.position = Position.create(position);
    this.state.updatedAt = now;
  }

  toSnapshot(): ListSnapshot {
    return {
      id: this.state.id.toString(),
      userId: this.state.userId.toString(),
      title: this.state.title.toString(),
      color: this.state.color,
      illustration: this.state.illustration,
      position: this.state.position.toNumber(),
      createdAt: this.state.createdAt,
      updatedAt: this.state.updatedAt,
    };
  }
}
