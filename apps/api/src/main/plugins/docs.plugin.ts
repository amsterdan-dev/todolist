import { OpenAPIGenerator } from '@orpc/openapi';
import { ZodToJsonSchemaConverter } from '@orpc/zod/zod4';
import { appContract } from '@todolist/contracts';
import type { FastifyInstance } from 'fastify';

const SCALAR_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>TodoList API Docs</title>
</head>
<body>
  <script id="api-reference" data-url="/docs/openapi.json"></script>
  <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
</body>
</html>`;

export async function docsPlugin(fastify: FastifyInstance): Promise<void> {
  const generator = new OpenAPIGenerator({
    schemaConverters: [new ZodToJsonSchemaConverter()],
  });

  fastify.get('/docs/openapi.json', async () => {
    return generator.generate(appContract, {
      info: { title: 'TodoList API', version: '1.0.0' },
      servers: [{ url: '/rpc' }],
    });
  });

  fastify.get('/docs', (_request, reply) => {
    return reply.type('text/html; charset=utf-8').send(SCALAR_HTML);
  });
}
