/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'domain-is-pure',
      comment: 'Feature domain layer may only depend on domain or shared/domain.',
      severity: 'error',
      from: {
        path: '^src/features/[^/]+/domain/',
        pathNot: '\\.(spec|int-spec|contract|fake|builder)\\.ts$',
      },
      to: {
        path: '^src/',
        pathNot: ['^src/features/[^/]+/domain/', '^src/shared/domain/'],
      },
    },
    {
      name: 'shared-domain-is-pure',
      comment: 'Shared domain layer may only depend on shared/domain.',
      severity: 'error',
      from: {
        path: '^src/shared/domain/',
        pathNot: '\\.(spec|int-spec|contract|fake|builder)\\.ts$',
      },
      to: {
        path: '^src/',
        pathNot: '^src/shared/domain/',
      },
    },
    {
      name: 'domain-no-external-deps',
      comment: 'Domain layers must not import external npm packages (Node core modules allowed).',
      severity: 'error',
      from: {
        path: ['^src/features/[^/]+/domain/', '^src/shared/domain/'],
        pathNot: '\\.(spec|int-spec|contract|fake|builder)\\.ts$',
      },
      to: {
        dependencyTypes: ['npm', 'npm-dev', 'npm-optional', 'npm-peer', 'npm-bundled'],
      },
    },
    {
      name: 'app-depends-on-domain-only',
      comment: 'Feature app layer may only depend on domain, app, or shared/(domain|app).',
      severity: 'error',
      from: {
        path: '^src/features/[^/]+/app/',
        pathNot: '\\.(spec|int-spec|contract|fake|builder)\\.ts$',
      },
      to: {
        path: '^src/',
        pathNot: [
          '^src/features/[^/]+/domain/',
          '^src/features/[^/]+/app/',
          '^src/shared/domain/',
          '^src/shared/app/',
        ],
      },
    },
    {
      name: 'shared-app-depends-on-domain-only',
      comment: 'Shared app layer may only depend on shared/domain or shared/app.',
      severity: 'error',
      from: {
        path: '^src/shared/app/',
        pathNot: '\\.(spec|int-spec|contract|fake|builder)\\.ts$',
      },
      to: {
        path: '^src/',
        pathNot: ['^src/shared/domain/', '^src/shared/app/'],
      },
    },
    {
      name: 'app-no-external-deps',
      comment: 'App layers must not import external npm packages.',
      severity: 'error',
      from: {
        path: ['^src/features/[^/]+/app/', '^src/shared/app/'],
        pathNot: '\\.(spec|int-spec|contract|fake|builder)\\.ts$',
      },
      to: {
        dependencyTypes: ['npm', 'npm-dev', 'npm-optional', 'npm-peer', 'npm-bundled'],
      },
    },
    {
      name: 'no-http-to-repositories',
      comment: 'HTTP layer must call use cases via factories, never repositories directly.',
      severity: 'error',
      from: { path: '^src/features/[^/]+/infra/http/' },
      to: { path: '^src/features/[^/]+/infra/repositories/' },
    },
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
      name: 'shared-is-feature-agnostic',
      comment: 'Shared modules must not depend on features or main composition root.',
      severity: 'error',
      from: { path: '^src/shared/' },
      to: { path: ['^src/features/', '^src/main/'] },
    },
    {
      name: 'no-test-code-in-production',
      comment: 'Production files must not import test files, fakes, or builders.',
      severity: 'error',
      from: { pathNot: '\\.(spec|int-spec|contract|fake|builder)\\.ts$' },
      to: { path: '\\.(spec|int-spec|contract|fake|builder)\\.ts$' },
    },
    {
      name: 'no-circular',
      comment: 'Circular dependencies are forbidden.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
  },
};
