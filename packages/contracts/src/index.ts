import { z } from 'zod';

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.enum(['api', 'web']),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export function createHealthPayload(service: HealthResponse['service']): HealthResponse {
  return healthResponseSchema.parse({ status: 'ok', service });
}
