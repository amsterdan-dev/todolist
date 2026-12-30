import { UniqueId } from '../../../shared/domain/value-objects/unique-id.vo';
import type { ListColor, ListIllustration } from '../domain/entities/list-options';
import type { ListSnapshot } from '../domain/entities/list-types';
import { List } from '../domain/entities/list.entity';

export class ListBuilder {
  private snapshot: ListSnapshot;

  private constructor() {
    const now = new Date('2026-12-30T12:00:00.000Z');
    this.snapshot = {
      id: UniqueId.create().toString(),
      userId: 'user-default',
      title: 'Default List',
      color: 'slate',
      illustration: 'sunburst',
      position: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  static aList(): ListBuilder {
    return new ListBuilder();
  }

  withUserId(userId: string): this {
    this.snapshot.userId = userId;
    return this;
  }

  withTitle(title: string): this {
    this.snapshot.title = title;
    return this;
  }

  withColor(color: ListColor): this {
    this.snapshot.color = color;
    return this;
  }

  withIllustration(illustration: ListIllustration): this {
    this.snapshot.illustration = illustration;
    return this;
  }

  withPosition(position: number): this {
    this.snapshot.position = position;
    return this;
  }

  build(): List {
    return List.reconstitute({ ...this.snapshot });
  }

  buildSnapshot(): ListSnapshot {
    return this.build().toSnapshot();
  }
}
