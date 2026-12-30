import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { user } from './auth.schema';

export const lists = pgTable(
  'lists',
  {
    id: uuid('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 80 }).notNull(),
    color: varchar('color', { length: 20 }).notNull().default('slate'),
    illustration: varchar('illustration', { length: 32 }).notNull().default('sunburst'),
    position: integer('position').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('lists_user_id_position_idx').on(table.userId, table.position),
    check('lists_position_non_negative', sql`${table.position} >= 0`),
  ],
);
