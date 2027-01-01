// Matches both standard node_modules/<pkg> and pnpm store node_modules/.pnpm/.../node_modules/<pkg> in linear time (safe-regex).
const PNPM_NODE_MODULES = '(?:^|/)node_modules/';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    // =========================================================================
    // 1. SHARED KERNEL (DDD) — 100% PURE
    // =========================================================================
    {
      name: 'shared-kernel-is-pure',
      severity: 'error',
      comment:
        'Shared Kernel (src/shared/kernel/) must be 100% pure TypeScript: zero React, TanStack, Zod, Firebase, Motion, DOM, Node built-ins, or other app folders.',
      from: {
        path: '^src/shared/kernel/',
        pathNot: '\\.(spec|test)\\.tsx?$',
      },
      to: {
        pathNot: '^src/shared/kernel/',
      },
    },

    // =========================================================================
    // 2. CLEAN ARCHITECTURE INTRA-FEATURE (DEPENDENCY RULE)
    // =========================================================================
    {
      name: 'feature-domain-is-pure',
      severity: 'error',
      comment:
        'Feature domain/ must be 100% pure: may only import from its own domain/ and src/shared/kernel/.',
      from: {
        path: '^src/features/([^/]+)/domain/',
        pathNot: '\\.(spec|test)\\.tsx?$',
      },
      to: {
        pathNot: ['^src/features/$1/domain/', '^src/shared/kernel/'],
      },
    },
    {
      name: 'feature-application-no-infra-or-api',
      severity: 'error',
      comment:
        'Feature application/ may only depend on same-feature domain/, same-feature application/, shared/kernel/, react, and @tanstack/react-query.',
      from: {
        path: '^src/features/([^/]+)/application/',
        pathNot: '\\.(spec|test)\\.tsx?$',
      },
      to: {
        pathNot: [
          '^src/features/$1/(domain|application)/',
          '^src/shared/kernel/',
          `${PNPM_NODE_MODULES}(?:react|@tanstack/react-query)(?:/|$)`,
        ],
      },
    },
    {
      name: 'feature-infra-boundaries',
      severity: 'error',
      comment:
        'Feature infra/ implements domain/ ports. Must never depend on ui/, application/, shared/server/, shared/components/, shared/illustrations/, shared/i18n/, routes/, app/, React, or Router.',
      from: {
        path: '^src/features/([^/]+)/infra/',
        pathNot: '\\.(spec|test)\\.tsx?$',
      },
      to: {
        path: [
          '^src/features/[^/]+/(ui|application)/',
          '^src/shared/(server|components|illustrations|i18n|styles)/',
          '^src/(routes|app|start\\.ts|router\\.tsx|routeTree\\.gen\\.ts)',
          `${PNPM_NODE_MODULES}(?:react|react-dom|@tanstack/react-query|@tanstack/react-router|@tanstack/react-start|@base-ui|motion|framer-motion)(?:/|$)`,
        ],
      },
    },
    {
      name: 'feature-ui-no-infra-or-api',
      severity: 'error',
      comment:
        'Feature ui/ consumes only its own domain/ and application/, plus shared/{kernel,i18n,components,illustrations,lib,styles}. Never infra/, shared/api/, shared/server/, Firebase, or @hey-api.',
      from: {
        path: '^src/features/([^/]+)/ui/',
        pathNot: '\\.(spec|test)\\.tsx?$',
      },
      to: {
        path: [
          '^src/features/[^/]+/infra/',
          '^src/shared/(api|server)/',
          '^src/(routes|app|start\\.ts|router\\.tsx|routeTree\\.gen\\.ts)',
          `${PNPM_NODE_MODULES}(?:firebase|@firebase|@hey-api)(?:/|$)`,
        ],
      },
    },
    {
      name: 'feature-public-api-no-infra',
      severity: 'error',
      comment:
        'Feature public barrel (src/features/<f>/index.ts) must never re-export infra/ adapters.',
      from: {
        path: '^src/features/([^/]+)/index\\.ts$',
      },
      to: {
        path: '^src/features/[^/]+/infra/',
      },
    },

    // =========================================================================
    // 3. STRICT FEATURE-BASED ISOLATION & ROUTER DECOUPLING
    // =========================================================================
    {
      name: 'no-cross-feature-imports',
      severity: 'error',
      comment:
        'Strict Feature-Based isolation: a feature must never import anything from another feature.',
      from: {
        path: '^src/features/([^/]+)/',
        pathNot: '\\.(spec|test)\\.tsx?$',
      },
      to: {
        path: '^src/features/(?!$1/)',
      },
    },
    {
      name: 'features-never-depend-on-routes-or-app',
      severity: 'error',
      comment:
        'Dependency Rule: features/ must never depend on outermost layers (src/routes/, src/app/, start.ts, router.tsx).',
      from: {
        path: '^src/features/',
        pathNot: '\\.(spec|test)\\.tsx?$',
      },
      to: {
        path: '^src/(routes|app|start\\.ts|router\\.tsx|routeTree\\.gen\\.ts)',
      },
    },
    {
      name: 'no-router-in-features',
      severity: 'error',
      comment:
        'Features must stay decoupled from TanStack Router/Start so workspaces compose via props/slots.',
      from: {
        path: '^src/features/',
        pathNot: '\\.(spec|test)\\.tsx?$',
      },
      to: {
        path: `${PNPM_NODE_MODULES}(?:@tanstack/react-router|@tanstack/react-start)(?:/|$)`,
      },
    },
    {
      name: 'routes-only-import-feature-public-api',
      severity: 'error',
      comment: 'Routes may only import a feature through its public index.ts barrel.',
      from: {
        path: '^src/(routes|start\\.ts|router\\.tsx)',
        pathNot: '\\.(spec|test)\\.tsx?$',
      },
      to: {
        path: '^src/features/[^/]+/',
        pathNot: '^src/features/[^/]+/index\\.ts$',
      },
    },
    {
      name: 'app-only-import-feature-public-or-infra-entry',
      severity: 'error',
      comment:
        'Composition Root (src/app/) may only import a feature via index.ts or infra/index.ts.',
      from: {
        path: '^src/app/',
        pathNot: '\\.(spec|test)\\.tsx?$',
      },
      to: {
        path: '^src/features/[^/]+/',
        pathNot: '^src/features/[^/]+/(index|infra/index)\\.ts$',
      },
    },

    // =========================================================================
    // 4. SHARED BOUNDARIES (API FACADE, SERVER-ONLY, UI, ILLUSTRATIONS)
    // =========================================================================
    {
      name: 'shared-is-feature-agnostic',
      severity: 'error',
      comment:
        'src/shared/ must never import from src/features/, src/routes/, src/app/, start.ts, or router.tsx.',
      from: {
        path: '^src/shared/',
        pathNot: '\\.(spec|test)\\.tsx?$',
      },
      to: {
        path: '^src/(features|routes|app|start\\.ts|router\\.tsx|routeTree\\.gen\\.ts)',
      },
    },
    {
      name: 'features-consume-api-via-public-facade',
      severity: 'error',
      comment:
        'Outside src/shared/api/, OpenAPI client and generated types may only be imported via src/shared/api/index.ts.',
      from: {
        pathNot: ['^src/shared/api/', '\\.(spec|test)\\.tsx?$'],
      },
      to: {
        path: '^src/shared/api/',
        pathNot: '^src/shared/api/index\\.ts$',
      },
    },
    {
      name: 'only-infra-and-app-consume-shared-api',
      severity: 'error',
      comment:
        'Only feature infra/ adapters and src/app/ composition root may consume src/shared/api/index.ts.',
      from: {
        pathNot: [
          '^src/features/[^/]+/infra/',
          '^src/app/',
          '^src/shared/api/',
          '\\.(spec|test)\\.tsx?$',
        ],
      },
      to: {
        path: '^src/shared/api/',
      },
    },
    {
      name: 'no-server-only-in-client-layers',
      severity: 'error',
      comment:
        'Server-only BFF code (src/shared/server/) may only be imported by server entrypoints and shared/api/client.ts.',
      from: {
        pathNot: [
          '^src/shared/server/',
          '^src/start\\.ts$',
          '^src/router\\.tsx$',
          '^src/routes/api/',
          '^src/routes/robots\\[\\.\\]txt\\.ts$',
          '^src/routes/__root\\.tsx$',
          '^src/app/server/',
          '^src/shared/api/client\\.ts$',
          '\\.(spec|test)\\.tsx?$',
        ],
      },
      to: {
        path: '^src/shared/server/',
      },
    },
    {
      name: 'shared-ui-and-illustrations-boundaries',
      severity: 'error',
      comment:
        'shared/components/ and shared/illustrations/ must remain pure presentational primitives.',
      from: {
        path: '^src/shared/(components|illustrations)/',
        pathNot: '\\.(spec|test)\\.tsx?$',
      },
      to: {
        path: [
          '^src/shared/(api|server)/',
          `${PNPM_NODE_MODULES}(?:firebase|@firebase|@hey-api)(?:/|$)`,
        ],
      },
    },

    // =========================================================================
    // 5. VENDOR ENCAPSULATION & GLOBAL HYGIENE
    // =========================================================================
    {
      name: 'no-direct-firebase-outside-auth-infra',
      severity: 'error',
      comment: 'Firebase Web SDK is strictly encapsulated inside src/features/auth/infra/.',
      from: {
        pathNot: ['^src/features/auth/infra/', '\\.(spec|test)\\.tsx?$'],
      },
      to: {
        path: `${PNPM_NODE_MODULES}(?:firebase|@firebase)(?:/|$)`,
      },
    },
    {
      name: 'no-radix-ui',
      severity: 'error',
      comment: 'Radix UI is forbidden; use @base-ui/react (shadcn/ui --base base).',
      from: {},
      to: {
        path: `${PNPM_NODE_MODULES}(?:@radix-ui|radix-ui)(?:/|$)`,
      },
    },
    {
      name: 'no-test-code-in-production',
      severity: 'error',
      comment: 'Production code must never import tests, fakes, or test libraries.',
      from: {
        pathNot: ['\\.(spec|test)\\.tsx?$', '^src/test/', '^vitest\\.setup\\.ts$'],
      },
      to: {
        path: `(\\.(spec|test)\\.tsx?$|^src/test/|${PNPM_NODE_MODULES}(?:vitest|@testing-library|jsdom|msw|@stryker-mutator|vitest-axe)(?:/|$))`,
      },
    },
    {
      name: 'no-circular',
      severity: 'error',
      comment:
        'Circular dependencies are forbidden (excluding auto-generated OpenAPI SDK and TanStack routeTree).',
      from: {
        pathNot: ['^src/shared/api/gen/', '^src/routeTree\\.gen\\.ts$'],
      },
      to: {
        circular: true,
        pathNot: '^src/routeTree\\.gen\\.ts$',
      },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: './tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
  },
};
