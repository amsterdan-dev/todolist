/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-cross-feature-imports',
      comment: 'Features must not import from another feature.',
      severity: 'error',
      from: { path: '^src/features/([^/]+)/' },
      to: {
        path: '^src/features/',
        pathNot: '^src/features/$1/',
      },
    },
    {
      name: 'routes-only-import-feature-public-api',
      comment:
        'Routes may only import from a feature public entry point (features/<name>/index.ts).',
      severity: 'error',
      from: { path: '^src/routes/' },
      to: {
        path: '^src/features/[^/]+/',
        pathNot: '^src/features/[^/]+/index\\.ts$',
      },
    },
    {
      name: 'shared-is-feature-agnostic',
      comment: 'Shared modules must not depend on features or routes.',
      severity: 'error',
      from: { path: '^src/shared/' },
      to: { path: ['^src/features/', '^src/routes/'] },
    },
    {
      name: 'no-radix-ui',
      comment: 'Radix UI is forbidden; use @base-ui/react via shadcn Base UI.',
      severity: 'error',
      from: {},
      to: { path: '(^|/)node_modules/(@radix-ui/|radix-ui(/|$))' },
    },
    {
      name: 'no-test-code-in-production',
      comment: 'Production files must not import test files.',
      severity: 'error',
      from: { pathNot: '\\.spec\\.tsx?$' },
      to: { path: '\\.spec\\.tsx?$' },
    },
    {
      name: 'no-circular',
      comment:
        'Circular dependencies are forbidden (excluding TanStack generated routeTree.gen.ts type reference).',
      severity: 'error',
      from: { pathNot: '^src/routeTree\\.gen\\.ts$' },
      to: { circular: true, pathNot: '^src/routeTree\\.gen\\.ts$' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
  },
};
