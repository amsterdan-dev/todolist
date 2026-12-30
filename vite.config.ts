import { defineConfig } from 'vite-plus';

export default defineConfig({
  fmt: {
    singleQuote: true,
    semi: true,
    trailingComma: 'all',
    printWidth: 100,
    tabWidth: 2,
    ignorePatterns: [
      '**/dist/**',
      '**/.output/**',
      '**/.nitro/**',
      '**/.tanstack/**',
      '**/coverage/**',
      '**/reports/**',
      '**/.stryker-tmp/**',
      '**/routeTree.gen.ts',
      'pnpm-lock.yaml',
      'docs/**',
      '*.md',
    ],
  },
  lint: {
    options: {
      typeAware: true,
    },
    ignorePatterns: [
      '**/dist/**',
      '**/.output/**',
      '**/.nitro/**',
      '**/.tanstack/**',
      '**/coverage/**',
      '**/reports/**',
      '**/.stryker-tmp/**',
      '**/routeTree.gen.ts',
      'apps/api/migrations/**',
    ],
    rules: {
      'typescript/no-explicit-any': 'error',
      'typescript/no-floating-promises': 'error',
      'typescript/consistent-type-imports': 'error',
      'eslint/no-console': 'error',
      'eslint/eqeqeq': 'error',
      'eslint/curly': 'error',
    },
    overrides: [
      {
        // Backend core: strict Object Calisthenics (domain & app)
        files: [
          'apps/api/src/features/*/domain/**/*.ts',
          'apps/api/src/features/*/app/**/*.ts',
          'apps/api/src/shared/domain/**/*.ts',
          'apps/api/src/shared/app/**/*.ts',
        ],
        rules: {
          'eslint/max-depth': ['error', 1],
          'eslint/no-else-return': ['error', { allowElseIf: false }],
          'eslint/id-length': ['error', { min: 2, exceptions: ['_', 'z'] }],
          'eslint/max-lines-per-function': [
            'error',
            { max: 15, skipBlankLines: true, skipComments: true },
          ],
          'eslint/max-lines': ['error', { max: 100, skipBlankLines: true, skipComments: true }],
          'eslint/max-params': ['error', 3],
          'eslint/max-classes-per-file': ['error', 1],
        },
      },
      {
        // Backend edge: calibrated Object Calisthenics (infra & main)
        files: [
          'apps/api/src/features/*/infra/**/*.ts',
          'apps/api/src/shared/infra/**/*.ts',
          'apps/api/src/main/**/*.ts',
        ],
        rules: {
          'eslint/max-depth': ['error', 1],
          'eslint/no-else-return': ['error', { allowElseIf: false }],
          'eslint/id-length': ['error', { min: 2, exceptions: ['_', 'z'] }],
          'eslint/max-lines-per-function': [
            'error',
            { max: 30, skipBlankLines: true, skipComments: true },
          ],
          'eslint/max-lines': ['error', { max: 150, skipBlankLines: true, skipComments: true }],
          'eslint/max-params': ['error', 3],
          'eslint/max-classes-per-file': ['error', 1],
        },
      },
      {
        // Backend size exemptions (tests, fakes, builders, seed, Drizzle schemas)
        files: [
          'apps/api/src/**/*.spec.ts',
          'apps/api/src/**/*.int-spec.ts',
          'apps/api/src/**/*.contract.ts',
          'apps/api/src/**/*.fake.ts',
          'apps/api/src/**/*.builder.ts',
          'apps/api/src/main/seed.ts',
          'apps/api/src/shared/infra/db/schema/**/*.ts',
        ],
        rules: {
          'eslint/max-lines': 'off',
          'eslint/max-lines-per-function': 'off',
          'eslint/max-params': 'off',
          'eslint/max-classes-per-file': 'off',
        },
      },
      {
        // Frontend components (including shared/components/ui & shared/illustrations)
        files: ['apps/web/src/**/*.tsx'],
        rules: {
          'eslint/max-lines': ['error', { max: 150, skipBlankLines: true, skipComments: true }],
          'eslint/max-lines-per-function': [
            'error',
            { max: 80, skipBlankLines: true, skipComments: true },
          ],
          'eslint/max-depth': ['error', 2],
          'eslint/max-params': ['error', 4],
        },
      },
      {
        // Frontend hooks, utilities & pure TS modules
        files: ['apps/web/src/**/*.ts'],
        rules: {
          'eslint/max-lines': ['error', { max: 150, skipBlankLines: true, skipComments: true }],
          'eslint/max-lines-per-function': [
            'error',
            { max: 40, skipBlankLines: true, skipComments: true },
          ],
          'eslint/max-depth': ['error', 2],
          'eslint/max-params': ['error', 4],
        },
      },
      {
        // Frontend exemptions: tests and generated TanStack routeTree only
        files: [
          'apps/web/src/**/*.spec.ts',
          'apps/web/src/**/*.spec.tsx',
          'apps/web/src/routeTree.gen.ts',
        ],
        rules: {
          'eslint/max-lines': 'off',
          'eslint/max-lines-per-function': 'off',
          'eslint/max-depth': 'off',
          'eslint/max-params': 'off',
        },
      },
    ],
  },
});
