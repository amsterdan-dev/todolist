import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: {
    'main/server': 'src/main/server.ts',
    'db/migrate': 'src/shared/infra/db/migrate.ts',
  },
  format: ['esm'],
  fixedExtension: false,
  platform: 'node',
  target: 'node24',
  clean: true,
  deps: {
    neverBundle: ['pino', 'pino-pretty', 'pg', 'pg-native'],
    alwaysBundle: ['@todolist/contracts'],
  },
});
