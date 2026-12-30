import { describe, expect, it } from 'vite-plus/test';

import { InvalidPositionError } from '../../../../shared/domain/errors/invalid-position.error';
import { InvalidUserIdError } from '../../../../shared/domain/errors/invalid-user-id.error';
import { ListBuilder } from '../../__tests__/list.builder';
import { InvalidListColorError } from '../errors/invalid-list-color.error';
import { InvalidListIllustrationError } from '../errors/invalid-list-illustration.error';
import { InvalidListTitleError } from '../errors/invalid-list-title.error';
import { ALLOWED_LIST_COLORS, ALLOWED_LIST_ILLUSTRATIONS } from './list-options';
import { List } from './list.entity';

describe('List entity', () => {
  it('creates with defaults and supports rename, color, illustration and position updates', () => {
    const createdAt = new Date('2026-12-30T10:00:00.000Z');
    const updatedAt = new Date('2026-12-30T11:00:00.000Z');
    const list = List.create({ userId: 'usr-1', title: '  Groceries  ', now: createdAt });
    const initial = list.toSnapshot();

    expect(initial.title).toBe('Groceries');
    expect(initial.color).toBe('slate');
    expect(initial.illustration).toBe('sunburst');
    expect(initial.position).toBe(0);
    expect(ALLOWED_LIST_COLORS).toHaveLength(6);
    expect(ALLOWED_LIST_ILLUSTRATIONS).toHaveLength(15);

    list.rename('Market', updatedAt);
    list.changeColor('violet', updatedAt);
    list.changeIllustration('rocket', updatedAt);
    list.updatePosition(3, updatedAt);

    const next = list.toSnapshot();
    expect(next.title).toBe('Market');
    expect(next.color).toBe('violet');
    expect(next.illustration).toBe('rocket');
    expect(next.position).toBe(3);
    expect(next.updatedAt).toEqual(updatedAt);
  });

  it('reconstitutes cleanly via ListBuilder and preserves snapshot', () => {
    const built = ListBuilder.aList()
      .withUserId('usr-42')
      .withTitle('Study')
      .withColor('emerald')
      .withIllustration('books')
      .withPosition(2)
      .build();
    const snapshot = built.toSnapshot();
    expect(List.reconstitute(snapshot).toSnapshot()).toEqual(snapshot);
  });

  it('rejects invalid title, color, illustration, userId and position', () => {
    expect(() => List.create({ userId: '  ', title: 'Ok' })).toThrow(InvalidUserIdError);
    expect(() => List.create({ userId: 'u1', title: '   ' })).toThrow(InvalidListTitleError);
    expect(() => List.create({ userId: 'u1', title: 'a'.repeat(81) })).toThrow(
      InvalidListTitleError,
    );
    expect(() => List.create({ userId: 'u1', title: 'Ok', color: 'neon' })).toThrow(
      InvalidListColorError,
    );
    expect(() => List.create({ userId: 'u1', title: 'Ok', illustration: 'photo' })).toThrow(
      InvalidListIllustrationError,
    );
    expect(() => List.create({ userId: 'u1', title: 'Ok', position: -2 })).toThrow(
      InvalidPositionError,
    );
  });
});
