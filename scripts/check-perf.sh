#!/bin/sh
# shellcheck source-path=SCRIPTDIR
# Frame-rate run: builds and starts the production preview and warms nothing up under locks, then runs only the
# timed Playwright project inside the shared-machine locks (CPU queue exclusive outside, GPU lock inside) when they
# are configured. Reports land in out/perf-YYYYMMDD/ with whether the locks were held.
set -eu
REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
export REPO_ROOT
# shellcheck source=env.sh
. "$REPO_ROOT/scripts/env.sh"
cd "$REPO_ROOT"
check_disk
check_memory

# Docker Compose with the shared policy values (ports, memory limits).
compose() { docker compose --env-file config/policy.env "$@"; }
cleanup() { compose down --remove-orphans >/dev/null 2>&1 || true; }
trap cleanup EXIT INT TERM

run_shared build docker compose --env-file config/policy.env build preview
compose up -d --wait preview
npx bddgen
run_timed fps npx playwright test --project=perf
echo "check-perf: reports in out/perf-$(date +%Y%m%d)/"
