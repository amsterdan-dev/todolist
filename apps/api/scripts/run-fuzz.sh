#!/usr/bin/env sh
set -eu

DURATION="${1:-5s}"
FOUND=0

echo "Discovering Go fuzz targets (duration=${DURATION})..."

for pkg in $(GOWORK=off go list ./...); do
  TARGETS="$(GOWORK=off go test -list '^Fuzz' "$pkg" 2>/dev/null | grep '^Fuzz' || true)"
  for fn in $TARGETS; do
    FOUND=1
    echo "==> Fuzzing ${pkg} :: ${fn} (${DURATION})"
    GOWORK=off go test -run='^$' -fuzz="^${fn}\$" -fuzztime="${DURATION}" "$pkg"
  done
done

if [ "$FOUND" -eq 0 ]; then
  echo "No Fuzz* targets found."
  exit 0
fi

echo "All Go fuzz targets passed."
