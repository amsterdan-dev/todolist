import fs from 'node:fs';
import path from 'node:path';

const REPORT_PATH = path.resolve(process.cwd(), 'reports/mutation/mutation.json');

const TIERS = [
  {
    id: 'Tier 1A — Shared Kernel & Domain',
    target: 90,
    breakAt: 85,
    match: (f) =>
      /^src\/shared\/kernel\/.+\.ts$/.test(f) || /^src\/features\/[^/]+\/domain\/.+\.ts$/.test(f),
  },
  {
    id: 'Tier 1B — BFF Security (shared/server)',
    target: 90,
    breakAt: 85,
    match: (f) => /^src\/shared\/server\/.+\.ts$/.test(f),
  },
  {
    id: 'Tier 2A — Application & Hooks',
    target: 85,
    breakAt: 80,
    match: (f) => /^src\/features\/[^/]+\/application\/.+\.tsx?$/.test(f),
  },
  {
    id: 'Tier 2B — Infra/ACL, API, i18n & App Composition',
    target: 85,
    breakAt: 80,
    match: (f) =>
      (/^src\/features\/[^/]+\/infra\/.+\.ts$/.test(f) &&
        f !== 'src/features/auth/infra/firebase-auth-client.ts') ||
      f === 'src/shared/api/client.ts' ||
      f === 'src/shared/api/api-error-mapper.ts' ||
      f === 'src/shared/i18n/resolve-error-message.ts' ||
      f === 'src/app/error-catalog.ts' ||
      f === 'src/app/session-expiration.ts' ||
      /^src\/app\/demo\/.+\.ts$/.test(f),
  },
  {
    id: 'Tier 3 — Critical Interactive UI',
    target: 75,
    breakAt: 70,
    match: (f) =>
      (/^src\/features\/(?:auth|lists|tasks|demo)\/ui\/.+\.tsx$/.test(f) &&
        !f.endsWith('-artwork.tsx')) ||
      f === 'src/shared/components/layout/cover-transition-overlay.tsx',
  },
];

const DETECTED = new Set(['Killed', 'Timeout']);
const UNDETECTED = new Set(['Survived', 'NoCoverage']);

function normalizePath(filePath) {
  return filePath.replaceAll('\\', '/').replace(/^\.\//, '');
}

if (!fs.existsSync(REPORT_PATH)) {
  console.error(`Mutation report not found at ${REPORT_PATH}`);
  process.exit(1);
}

const report = JSON.parse(fs.readFileSync(REPORT_PATH, 'utf8'));
const files = Object.entries(report.files ?? {});

if (files.length === 0) {
  console.error('Mutation report contains zero files.');
  process.exit(1);
}

function countFileMutants(mutants) {
  let detected = 0;
  let total = 0;
  for (const mutant of mutants) {
    if (DETECTED.has(mutant.status)) {
      detected += 1;
      total += 1;
    } else if (UNDETECTED.has(mutant.status)) {
      total += 1;
    }
  }
  return { detected, total };
}

let failed = false;

for (const tier of TIERS) {
  const matched = files.filter(([filePath]) => tier.match(normalizePath(filePath)));
  if (matched.length === 0) {
    console.log(`[SKIP] ${tier.id} (no files in this run)`);
    continue;
  }

  let detected = 0;
  let total = 0;
  for (const [, fileReport] of matched) {
    const counts = countFileMutants(fileReport.mutants ?? []);
    detected += counts.detected;
    total += counts.total;
  }

  if (total === 0) {
    console.error(`[FAIL] ${tier.id}: ${matched.length} file(s) matched but 0 judged mutants`);
    failed = true;
    continue;
  }

  const score = (detected / total) * 100;
  const status = score < tier.breakAt ? 'FAIL' : score < tier.target ? 'WARN' : 'PASS';
  if (status === 'FAIL') {
    failed = true;
  }
  console.log(
    `[${status}] ${tier.id}: ${score.toFixed(2)}% (${detected}/${total}) [break ${tier.breakAt}% | target ${tier.target}%]`,
  );
}

if (failed) {
  console.error('One or more frontend mutation tiers failed threshold checks.');
  process.exit(1);
}

console.log('All active frontend mutation tiers passed.');
