import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite-plus';

const isVitest = Boolean(process.env.VITEST);

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: true,
    port: 3000,
    allowedHosts: ['localhost', '127.0.0.1', 'web'],
  },
  plugins: [
    tailwindcss(),
    ...(!isVitest
      ? [
          tanstackStart(),
          nitro({
            preset: 'node-server',
            devServer: {
              accessControl: false,
            },
          }),
        ]
      : []),
    react(),
  ],
  fmt: {
    singleQuote: true,
    semi: true,
    trailingComma: 'all',
    ignorePatterns: [
      'src/shared/api/gen/**',
      'src/routeTree.gen.ts',
      'reports/**',
      'coverage/**',
      '.output/**',
      '.nitro/**',
      '.tanstack/**',
      '.stryker-tmp/**',
    ],
  },
  lint: {
    options: {
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [{ name: 'eslint-js', specifier: 'oxlint-plugin-eslint' }],
    ignorePatterns: [
      'src/shared/api/gen/**',
      'src/routeTree.gen.ts',
      'reports/**',
      'coverage/**',
      '.output/**',
      '.nitro/**',
      '.tanstack/**',
      '.stryker-tmp/**',
    ],
    rules: {
      'typescript/no-explicit-any': 'error',
      'typescript/no-floating-promises': 'error',
      'typescript/consistent-type-imports': 'error',
      'eslint/no-console': 'error',
      'eslint/eqeqeq': 'error',
      'eslint/curly': 'error',
      'eslint/max-lines': ['error', { max: 150, skipBlankLines: true, skipComments: true }],
      'eslint/max-depth': ['error', 2],
      'eslint/max-params': ['error', 4],
      'eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'motion/react',
              importNames: ['motion'],
              message: 'Use `m` from `motion/react-m` inside <LazyMotion features={domMax}>.',
            },
          ],
        },
      ],
      'eslint-js/no-restricted-syntax': [
        'error',
        {
          selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
          message:
            'dangerouslySetInnerHTML is forbidden; use safe React children or static <ScriptOnce>.',
        },
      ],
    },
    overrides: [
      {
        files: ['src/**/*.ts'],
        rules: {
          'eslint/max-lines-per-function': [
            'error',
            { max: 40, skipBlankLines: true, skipComments: true },
          ],
        },
      },
      {
        files: ['src/**/*.tsx'],
        rules: {
          'eslint/max-lines-per-function': [
            'error',
            { max: 80, skipBlankLines: true, skipComments: true },
          ],
        },
      },
      {
        files: [
          'src/shared/kernel/**/*.ts',
          'src/features/*/domain/**/*.ts',
          'src/features/*/application/**/*.{ts,tsx}',
        ],
        rules: {
          'eslint/no-restricted-globals': [
            'error',
            'window',
            'document',
            'localStorage',
            'sessionStorage',
            'navigator',
            'location',
            'history',
            'fetch',
            'XMLHttpRequest',
          ],
        },
      },
      {
        files: ['src/shared/kernel/**/*.ts', 'src/features/*/domain/**/*.ts'],
        rules: {
          'eslint-js/no-restricted-syntax': [
            'error',
            {
              selector: 'NewExpression[callee.name="Date"][arguments.length=0]',
              message:
                'Inject a Clock instead of calling new Date() inside pure kernel/domain layers.',
            },
            {
              selector:
                'CallExpression[callee.object.name="crypto"][callee.property.name="randomUUID"]',
              message:
                'Inject an IdGenerator instead of calling crypto.randomUUID() in kernel/domain.',
            },
            {
              selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
              message: 'dangerouslySetInnerHTML is forbidden.',
            },
          ],
        },
      },
      {
        files: ['src/features/**/*.{ts,tsx}'],
        rules: {
          'eslint-js/no-restricted-syntax': [
            'error',
            {
              selector: 'ClassDeclaration',
              message:
                'Use functional DDD (readonly interfaces + pure functions) instead of classes in src/features/**.',
            },
            {
              selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
              message: 'dangerouslySetInnerHTML is forbidden.',
            },
          ],
        },
      },
      {
        files: ['src/features/*/domain/**/*.ts'],
        rules: {
          'eslint-js/no-restricted-syntax': [
            'error',
            {
              selector: 'ClassDeclaration',
              message:
                'Use functional DDD (readonly interfaces + pure functions) instead of classes in src/features/**.',
            },
            {
              selector: 'NewExpression[callee.name="Date"][arguments.length=0]',
              message: 'Inject a Clock instead of calling new Date() inside domain/.',
            },
            {
              selector:
                'CallExpression[callee.object.name="crypto"][callee.property.name="randomUUID"]',
              message: 'Inject an IdGenerator instead of calling crypto.randomUUID() in domain/.',
            },
          ],
        },
      },
      {
        files: [
          'src/shared/components/ui/**/*.{ts,tsx}',
          'src/shared/illustrations/**/*.{ts,tsx}',
          '**/*.spec.{ts,tsx}',
          'src/test/**/*.{ts,tsx}',
          'tests/ssr/**/*.{ts,tsx}',
          'scripts/**/*.{js,mjs,ts}',
          'vite.config.ts',
          'vitest.setup.ts',
          'vitest.stryker.config.ts',
          '.dependency-cruiser.cjs',
          'stryker.config.mjs',
        ],
        rules: {
          'eslint/max-lines': 'off',
          'eslint/max-lines-per-function': 'off',
        },
      },
      {
        files: ['scripts/**/*.{js,mjs,ts}'],
        rules: {
          'eslint/no-console': 'off',
        },
      },
    ],
  },
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/shared/api/gen/**',
        'src/shared/server/runtime-config.ts',
        'src/features/auth/infra/firebase-auth-client.ts',
        'src/routeTree.gen.ts',
        'src/shared/components/ui/**',
        'src/shared/illustrations/**',
        'src/test/**',
        'src/start.ts',
        'src/router.tsx',
        'src/routes/**',
        '**/*.spec.{ts,tsx}',
        '**/*.d.ts',
        '**/index.ts',
      ],
      thresholds: {
        'src/shared/kernel/**/*.ts': {
          lines: 95,
          branches: 95,
          functions: 95,
          statements: 95,
          perFile: true,
        },
        'src/features/*/domain/**/*.ts': {
          lines: 95,
          branches: 95,
          functions: 95,
          statements: 95,
          perFile: true,
        },
        'src/shared/server/**/*.ts': {
          lines: 95,
          branches: 95,
          functions: 95,
          statements: 95,
          perFile: true,
        },
        'src/features/*/application/**/*.{ts,tsx}': {
          lines: 90,
          branches: 90,
          functions: 90,
          statements: 90,
          perFile: true,
        },
        'src/features/*/infra/**/*.ts': {
          lines: 90,
          branches: 90,
          functions: 90,
          statements: 90,
          perFile: true,
        },
        'src/shared/api/{client,api-error-mapper}.ts': {
          lines: 90,
          branches: 90,
          functions: 90,
          statements: 90,
          perFile: true,
        },
        'src/app/{error-catalog,session-expiration}.ts': {
          lines: 90,
          branches: 90,
          functions: 90,
          statements: 90,
          perFile: true,
        },
        'src/app/demo/**/*.ts': {
          lines: 90,
          branches: 90,
          functions: 90,
          statements: 90,
          perFile: true,
        },
        'src/features/{auth,lists,tasks,demo}/ui/**/*.tsx': {
          lines: 80,
          branches: 80,
          functions: 80,
          statements: 80,
        },
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['src/**/*.spec.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'ui',
          environment: 'jsdom',
          setupFiles: ['./vitest.setup.ts'],
          include: ['src/**/*.spec.tsx'],
        },
      },
      {
        extends: true,
        test: {
          name: 'ssr',
          environment: 'node',
          include: ['tests/ssr/**/*.ssr.spec.ts'],
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
