import { and, asc, eq, sql } from 'drizzle-orm';

import type { AppDatabase } from '../../../../shared/infra/db/client';
import { lists } from '../../../../shared/infra/db/schema/lists.schema';
import { tasks } from '../../../../shared/infra/db/schema/tasks.schema';
import type {
  ListColorValue,
  ListIllustrationValue,
  ListRecord,
  ListSummaryDto,
} from '../../app/dtos/list.dto';
import type {
  CreateListParams,
  ListsRepository,
  UpdateListParams,
} from '../../app/interfaces/lists-repository.interface';

function toListRecord(row: typeof lists.$inferSelect): ListRecord {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    color: row.color as ListColorValue,
    illustration: row.illustration as ListIllustrationValue,
    position: row.position,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function buildUpdatePayload(params: UpdateListParams) {
  const payload: Partial<typeof lists.$inferInsert> = { updatedAt: new Date() };
  if (params.title !== undefined) {
    payload.title = params.title;
  }
  if (params.color !== undefined) {
    payload.color = params.color;
  }
  if (params.illustration !== undefined) {
    payload.illustration = params.illustration;
  }
  return payload;
}

export class DrizzleListsRepository implements ListsRepository {
  private readonly db: AppDatabase;

  constructor(db: AppDatabase) {
    this.db = db;
  }

  async findSummariesByUserId(userId: string): Promise<ListSummaryDto[]> {
    const rows = await this.db
      .select({
        list: lists,
        totalTasks: sql<number>`count(${tasks.id})::int`,
        completedTasks: sql<number>`count(${tasks.id}) filter (where ${tasks.status} = 'completed')::int`,
      })
      .from(lists)
      .leftJoin(tasks, eq(tasks.listId, lists.id))
      .where(eq(lists.userId, userId))
      .groupBy(lists.id)
      .orderBy(asc(lists.position), asc(lists.createdAt));

    return rows.map(({ list, totalTasks, completedTasks }) => ({
      ...toListRecord(list),
      totalTasks,
      completedTasks,
      pendingTasks: totalTasks - completedTasks,
    }));
  }

  async findIdsByUserId(userId: string): Promise<string[]> {
    const rows = await this.db.select({ id: lists.id }).from(lists).where(eq(lists.userId, userId));
    return rows.map((row) => row.id);
  }

  async createAtEnd(params: CreateListParams): Promise<ListRecord> {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtextextended(${`lists:${params.userId}`}, 0))`,
      );
      const maxRow = await tx
        .select({ nextPos: sql<number>`coalesce(max(${lists.position}) + 1, 0)::int` })
        .from(lists)
        .where(eq(lists.userId, params.userId));
      const position = maxRow[0]?.nextPos ?? 0;
      const inserted = await tx
        .insert(lists)
        .values({ ...params, position })
        .returning();
      const created = inserted[0];
      if (!created) {
        throw new Error('Failed to insert list');
      }
      return toListRecord(created);
    });
  }

  async updateByIdAndUserId(params: UpdateListParams): Promise<ListRecord | null> {
    const updated = await this.db
      .update(lists)
      .set(buildUpdatePayload(params))
      .where(and(eq(lists.id, params.listId), eq(lists.userId, params.userId)))
      .returning();
    const row = updated[0];
    return row ? toListRecord(row) : null;
  }

  async reorderByUserId(userId: string, orderedListIds: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtextextended(${`lists:${userId}`}, 0))`,
      );
      const values = orderedListIds.map((id, idx) => sql`(${id}::uuid, ${idx}::int)`);
      await tx.execute(sql`
        UPDATE lists AS target
        SET position = mapping.pos, updated_at = now()
        FROM (VALUES ${sql.join(values, sql`, `)}) AS mapping(id, pos)
        WHERE target.id = mapping.id AND target.user_id = ${userId}
      `);
    });
  }

  async deleteByIdAndUserId(userId: string, listId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(lists)
      .where(and(eq(lists.id, listId), eq(lists.userId, userId)))
      .returning({ id: lists.id });
    return deleted.length > 0;
  }
}
