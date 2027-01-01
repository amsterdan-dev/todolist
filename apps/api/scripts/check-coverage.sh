#!/usr/bin/env sh
set -eu

PROFILE="$(mktemp /tmp/api-coverage.XXXXXX.out)"
trap 'rm -f "$PROFILE"' EXIT

echo "Running Go unit tests with -race and atomic coverage..."
GOWORK=off go test -race -count=1 -covermode=atomic -coverprofile="$PROFILE" ./...

awk '
BEGIN {
  mod = "github.com/amsterdan-dev/todolist/apps/api/"
  failed = 0
}
NR == 1 { next }
{
  split($1, parts, ":")
  file = parts[1]
  stmts = $2 + 0
  count = $3 + 0

  if (index(file, mod) == 1) {
    rel = substr(file, length(mod) + 1)
  } else {
    rel = file
  }

  if (rel ~ /\/sqlcgen\// || rel == "internal/features/auth/infra/firebase/sdk_adapter.go") {
    next
  }

  pkg = rel
  sub(/\/[^\/]+$/, "", pkg)

  total[pkg] += stmts
  if (count > 0) {
    covered[pkg] += stmts
  }
}
function min_threshold(pkg) {
  if (pkg ~ /^internal\/shared\//) return 95.0
  if (pkg ~ /^internal\/features\/[^\/]+\/domain$/) return 95.0
  if (pkg ~ /^internal\/features\/[^\/]+\/usecase$/) return 95.0
  if (pkg ~ /^internal\/features\/[^\/]+\/infra\/http$/) return 85.0
  if (pkg ~ /^internal\/features\/auth\/infra\/firebase$/) return 85.0
  if (pkg ~ /^internal\/platform\/(httpapi|config|observability)$/) return 85.0
  return -1
}
END {
  for (pkg in total) {
    thresh = min_threshold(pkg)
    if (thresh < 0) continue
    if (total[pkg] == 0) continue
    pct = (covered[pkg] * 100.0) / total[pkg]
    status = "PASS"
    if (pct + 0.0001 < thresh) {
      status = "FAIL"
      failed = 1
    }
    printf "[%s] %-52s %6.2f%% (min %.0f%%)\n", status, pkg, pct, thresh
  }
  if (failed) {
    print "Coverage gate failed: one or more packages are below threshold." > "/dev/stderr"
    exit 1
  }
  print "All Go package coverage thresholds passed."
}
' "$PROFILE"
