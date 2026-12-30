import { z } from 'zod';

import { isoTimestampSchema, uuidSchema } from './shared.schema';

export const LIST_COLORS = ['slate', 'blue', 'emerald', 'amber', 'rose', 'violet'] as const;
export type ListColor = (typeof LIST_COLORS)[number];
export const listColorSchema = z.enum(LIST_COLORS);

export const LIST_ILLUSTRATIONS = [
  'sunburst',
  'botanical',
  'wave',
  'mountain',
  'rocket',
  'books',
  'coffee',
  'music',
  'palette',
  'compass',
  'lightning',
  'garden',
  'city',
  'paper-plane',
  'stars',
] as const;
export type ListIllustration = (typeof LIST_ILLUSTRATIONS)[number];
export const listIllustrationSchema = z.enum(LIST_ILLUSTRATIONS);

export const MAX_REORDER_LISTS = 200;

export const listOutputSchema = z.object({
  id: uuidSchema,
  userId: z.string().min(1),
  title: z.string().min(1).max(80),
  color: listColorSchema,
  illustration: listIllustrationSchema,
  position: z.number().int().min(0),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});
export type ListOutput = z.infer<typeof listOutputSchema>;

export const listSummarySchema = listOutputSchema.extend({
  totalTasks: z.number().int().min(0),
  pendingTasks: z.number().int().min(0),
  completedTasks: z.number().int().min(0),
});
export type ListSummaryOutput = z.infer<typeof listSummarySchema>;

export const createListInputSchema = z.object({
  title: z.string().trim().min(1).max(80),
  color: listColorSchema.optional(),
  illustration: listIllustrationSchema.optional(),
});
export type CreateListInput = z.infer<typeof createListInputSchema>;

export const updateListInputSchema = z.object({
  listId: uuidSchema,
  title: z.string().trim().min(1).max(80).optional(),
  color: listColorSchema.optional(),
  illustration: listIllustrationSchema.optional(),
});
export type UpdateListInput = z.infer<typeof updateListInputSchema>;

export const reorderListsInputSchema = z.object({
  orderedListIds: z.array(uuidSchema).min(1).max(MAX_REORDER_LISTS),
});
export type ReorderListsInput = z.infer<typeof reorderListsInputSchema>;

export const deleteListInputSchema = z.object({
  listId: uuidSchema,
});
export type DeleteListInput = z.infer<typeof deleteListInputSchema>;
