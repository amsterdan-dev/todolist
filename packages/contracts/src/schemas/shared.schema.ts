import { z } from 'zod';

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidCivilDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const candidate = new Date(Date.UTC(year, month - 1, day));
  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
}

export const uuidSchema = z.uuid();

export const isoDateSchema = z
  .string()
  .regex(ISO_DATE_PATTERN, 'Expected YYYY-MM-DD')
  .refine(isValidCivilDate, 'Invalid calendar date');

export const isoTimestampSchema = z.iso.datetime();

export const okResponseSchema = z.object({
  ok: z.literal(true),
});

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.enum(['api', 'web']),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export function createHealthPayload(service: HealthResponse['service']): HealthResponse {
  return healthResponseSchema.parse({ status: 'ok', service });
}
