#!/bin/sh
# shellcheck source-path=SCRIPTDIR
# The single health check. Its last line is "check: all passed" only when everything passed:
#   1. docker compose build: the image's check stage runs format, lint, typecheck and the unit tests (with the
#      test-count check); the production bundle builds only if they pass
#   2. the magic-number baseline for presentational 3D components
#   3. docker compose up the production preview
#   4. host Playwright (headless Chrome, real WebGPU): functional BDD features incl. accessibility, against preview
#   5. the privacy scan and the leftover-files check; containers are stopped on every path out
# Heavy steps share cores through the machine's CPU queue when one is configured (config/local.env).
# Frame-rate runs are separate: scripts/check-perf.sh.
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

before=$(git status --porcelain --ignored=no | sort)

echo "check: [1/5] image build with format, lint, typecheck, unit tests"
run_shared build docker compose --env-file config/policy.env build preview

echo "check: [2/5] magic-number baseline"
node scripts/lint-baseline.ts

echo "check: [3/5] production preview"
compose up -d --wait preview

echo "check: [4/5] browser tests (headless Chrome, real WebGPU)"
npx bddgen
run_shared e2e npx playwright test --project=functional

echo "check: [5/5] privacy and leftovers"
sh scripts/privacy_scan.sh
after=$(git status --porcelain --ignored=no | sort)
if [ "$before" != "$after" ]; then
  echo "check: the run left files behind:" >&2
  printf "%s\n" "$after" >&2
  exit 1
fi

echo "check: all passed"
