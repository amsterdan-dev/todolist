#!/usr/bin/env sh
set -eu

BASE_REF="${1:-origin/main}"
mkdir -p reports

if ! git rev-parse --verify "$BASE_REF" >/dev/null 2>&1; then
  echo "Base ref '${BASE_REF}' not found; running full gremlins --schemata instead."
  exec env GOWORK=off gremlins unleash --schemata
fi

CHANGED_MUTABLE="$(
  git diff --name-only --diff-filter=ACMR "${BASE_REF}...HEAD" -- \
    'internal/shared/*.go' \
    'internal/shared/**/*.go' \
    'internal/features/*/domain/*.go' \
    'internal/features/*/usecase/*.go' \
    'internal/features/*/infra/http/*.go' \
    'internal/features/auth/infra/firebase/*.go' \
    'internal/platform/config/*.go' \
    'internal/platform/httpapi/*.go' \
    'internal/platform/observability/*.go' \
  | grep -v '_test\.go$' \
  | grep -v 'internal/features/auth/infra/firebase/sdk_adapter\.go$' \
  || true
)"

if [ -z "$CHANGED_MUTABLE" ]; then
  echo "No mutable Go source files changed relative to ${BASE_REF}; skipping gremlins diff."
  exit 0
fi

echo "Mutable Go files changed relative to ${BASE_REF}:"
echo "$CHANGED_MUTABLE"

set +e
GOWORK=off gremlins unleash --schemata --diff "$BASE_REF" --threshold-min-mutants=3 --output reports/gremlins-diff.json
STATUS=$?
set -e

if [ "$STATUS" -eq 20 ]; then
  echo "Gremlins reported exit 20 (no changed mutable files in walked packages); treating as clean."
  exit 0
fi

exit "$STATUS"
