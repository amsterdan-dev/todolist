import { z } from 'zod';

import { baseContract } from '../errors';

export const enabledProvidersOutputSchema = z.object({
  google: z.boolean(),
  github: z.boolean(),
});
export type EnabledProvidersOutput = z.infer<typeof enabledProvidersOutputSchema>;

export const authContract = {
  getEnabledProviders: baseContract
    .route({ method: 'GET', path: '/auth/providers' })
    .output(enabledProvidersOutputSchema),
};
