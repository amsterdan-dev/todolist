#!/usr/bin/env bash
set -euo pipefail

MAX_ATTEMPTS="${RAILWAY_POLL_ATTEMPTS:-60}"
SLEEP_SECONDS="${RAILWAY_POLL_INTERVAL:-5}"

redeploy_and_wait() {
  local service="$1"
  echo "=== Capturing current deployment ID for service: ${service} ==="
  local prev_id
  prev_id="$(railway deployment list --service "${service}" --limit 1 --json | jq -r '.[0].id // ""')"
  echo "Previous ${service} deployment: ${prev_id:-<none>}"

  echo "=== Triggering redeploy for service: ${service} ==="
  railway redeploy --service "${service}" --yes

  echo "=== Polling deployment status for service: ${service} ==="
  for attempt in $(seq 1 "${MAX_ATTEMPTS}"); do
    local latest_json latest_id latest_status
    latest_json="$(railway deployment list --service "${service}" --limit 1 --json)"
    latest_id="$(printf '%s' "${latest_json}" | jq -r '.[0].id // ""')"
    latest_status="$(printf '%s' "${latest_json}" | jq -r '.[0].status // ""')"

    echo "[${attempt}/${MAX_ATTEMPTS}] ${service}: id=${latest_id} status=${latest_status}"

    if [ -n "${latest_id}" ] && [ "${latest_id}" != "${prev_id}" ]; then
      case "${latest_status}" in
        SUCCESS)
          echo "Service ${service} deployed successfully (${latest_id})."
          return 0
          ;;
        FAILED|CRASHED|REMOVED)
          echo "ERROR: Service ${service} deployment failed with status ${latest_status}." >&2
          exit 1
          ;;
      esac
    fi

    sleep "${SLEEP_SECONDS}"
  done

  echo "ERROR: Timed out waiting for service ${service} deployment." >&2
  exit 1
}

redeploy_and_wait api
redeploy_and_wait web
echo "Sequential Railway redeploy (api -> web) completed successfully."
