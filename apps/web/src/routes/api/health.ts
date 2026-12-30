import { createFileRoute } from '@tanstack/react-router';
import { createHealthPayload } from '@todolist/contracts';

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: () => Response.json(createHealthPayload('web')),
    },
  },
});
