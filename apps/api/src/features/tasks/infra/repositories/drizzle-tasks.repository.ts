import { and, asc, eq, sql } from 'drizzle-orm';

import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import type { AppDatabase } from '../../../../shared/infra/db/client';
import { lists } from '../../../../shared/infra/db/schema/lists.schema';
import { tasks } from '../../../../shared/infra/db/schema/tasks.schema';
import type { TaskRecord, TaskStatusValue } from '../../app/dtos/task.dto';
import type {
  CreateTaskParams,
  FindTasksParams,
  TasksRepository,
  UpdateTaskParams,
} from '../../app/interfaces/tasks-repository.interface';
import { buildTaskUpdatePayload, toTaskRecord } from '../mappers/task.mapper';

function rethrowCreateError(error: unknown, listId: string): never {
  const pgError = error as { code?: string; cause?: { code?: string } } | null;
  if (pgError?.code === '23503' || pgError?.cause?.code === '23503') {
    throw new ListNotFoundError(listId);
  }
  throw error;
}

export class DrizzleTasksRepository implements TasksRepository {
  private readonly db: AppDatabase;

  constructor(db: AppDatabase) {
    this.db = db;
  }

  async findByListId(params: FindTasksParams): Promise<TaskRecord[]> {
    const conditions = [eq(tasks.listId, params.listId)];
    if (params.status) {
      conditions.push(eq(tasks.status, params.status));
    }
    if (params.priority) {
      conditions.push(eq(tasks.priority, params.priority));
    }
    const rows = await this.db
      .select()
      .from(tasks)
      .where(and(...conditions))
      .orderBy(asc(tasks.position), asc(tasks.createdAt));
    return rows.map(toTaskRecord);
  }

  async findIdsByListId(listId: string): Promise<string[]> {
    const rows = await this.db.select({ id: tasks.id }).from(tasks).where(eq(tasks.listId, listId));
    return rows.map((row) => row.id);
  }

  async findByIdForUser(taskId: string, userId: string): Promise<TaskRecord | null> {
    const rows = await this.db
      .select({ task: tasks })
      .from(tasks)
      .innerJoin(lists, eq(lists.id, tasks.listId))
      .where(and(eq(tasks.id, taskId), eq(lists.userId, userId)))
      .limit(1);
    const first = rows[0];
    return first ? toTaskRecord(first.task) : null;
  }

  async createAtEnd(params: CreateTaskParams): Promise<TaskRecord> {
    try {
      return await this.insertTaskUnderLock(params);
    } catch (error) {
      rethrowCreateError(error, params.listId);
    }
  }

  private async insertTaskUnderLock(params: CreateTaskParams): Promise<TaskRecord> {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtextextended(${`tasks:${params.listId}`}, 0))`,
      );
      const maxRow = await tx
        .select({ nextPos: sql<number>`coalesce(max(${tasks.position}) + 1, 0)::int` })
        .from(tasks)
        .where(eq(tasks.listId, params.listId));
      const inserted = await tx
        .insert(tasks)
        .values({ ...params, position: maxRow[0]?.nextPos ?? 0 })
        .returning();
      const created = inserted[0];
      if (!created) {
        throw new Error('Failed to insert task');
      }
      return toTaskRecord(created);
    });
  }

  async updateForUser(params: UpdateTaskParams): Promise<TaskRecord | null> {
    const owned = await this.findByIdForUser(params.taskId, params.userId);
    if (!owned) {
      return null;
    }
    const updated = await this.db
      .update(tasks)
      .set(buildTaskUpdatePayload(params))
      .where(eq(tasks.id, params.taskId))
      .returning();
    const row = updated[0];
    return row ? toTaskRecord(row) : null;
  }

  async updateStatusForUser(
    taskId: string,
    status: TaskStatusValue,
    completedAt: Date | null,
  ): Promise<TaskRecord | null> {
    const updated = await this.db
      .update(tasks)
      .set({ status, completedAt, updatedAt: new Date() })
      .where(eq(tasks.id, taskId))
      .returning();
    const row = updated[0];
    return row ? toTaskRecord(row) : null;
  }

  async reorderByListId(listId: string, orderedTaskIds: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtextextended(${`tasks:${listId}`}, 0))`,
      );
      const values = orderedTaskIds.map((id, idx) => sql`(${id}::uuid, ${idx}::int)`);
      await tx.execute(sql`
        UPDATE tasks AS target
        SET position = mapping.pos, updated_at = now()
        FROM (VALUES ${sql.join(values, sql`, `)}) AS mapping(id, pos)
        WHERE target.id = mapping.id AND target.list_id = ${listId}::uuid
      `);
    });
  }

  async deleteForUser(taskId: string, userId: string): Promise<boolean> {
    const owned = await this.findByIdForUser(taskId, userId);
    if (!owned) {
      return false;
    }
    const deleted = await this.db
      .delete(tasks)
      .where(eq(tasks.id, taskId))
      .returning({ id: tasks.id });
    return deleted.length > 0;
  }
}
