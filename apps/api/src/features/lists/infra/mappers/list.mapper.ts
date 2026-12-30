import type { ListOutput, ListSummaryOutput } from '@todolist/contracts';

import type { ListRecord, ListSummaryDto } from '../../app/dtos/list.dto';

export function toListOutput(record: ListRecord): ListOutput {
  return {
    id: record.id,
    userId: record.userId,
    title: record.title,
    color: record.color,
    illustration: record.illustration,
    position: record.position,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toListSummaryOutput(summary: ListSummaryDto): ListSummaryOutput {
  return {
    ...toListOutput(summary),
    totalTasks: summary.totalTasks,
    pendingTasks: summary.pendingTasks,
    completedTasks: summary.completedTasks,
  };
}
