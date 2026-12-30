import { and, eq } from 'drizzle-orm';

import type { AppDatabase } from '../../../../shared/infra/db/client';
import { lists } from '../../../../shared/infra/db/schema/lists.schema';
import type { ListOwnershipChecker } from '../../app/interfaces/list-ownership-checker.interface';

export class DrizzleListOwnershipChecker implements ListOwnershipChecker {
  private readonly db: AppDatabase;

  constructor(db: AppDatabase) {
    this.db = db;
  }

  async isOwnedByUser(listId: string, userId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: lists.id })
      .from(lists)
      .where(and(eq(lists.id, listId), eq(lists.userId, userId)))
      .limit(1);
    return rows.length > 0;
  }
}
