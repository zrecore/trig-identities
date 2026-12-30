#!/bin/sh
# shellcheck source-path=SCRIPTDIR
# Shared environment for every host script in this repository. It discovers machine facts at run time, confirms
# them, and fails with a clear message instead of guessing. Policy numbers come from config/policy.env, not from
# here. Source it from POSIX sh: `. "$(dirname "$0")/env.sh"`.

# Repository root (the directory above scripts/), resolved without relying on the caller's working directory.
REPO_ROOT=${REPO_ROOT:-$(cd "$(dirname "$0")/.." && pwd)} || { echo "env.sh: cannot resolve repository root" >&2; exit 2; }
export REPO_ROOT

# Print an error naming what is wrong and exit (status 2 = environment problem, distinct from test failures).
die() { echo "env.sh: $*" >&2; exit 2; }

# Policy values (ports, memory limits, share ratio). One place; the TS config test checks they agree.
POLICY_FILE="$REPO_ROOT/config/policy.env"
[ -r "$POLICY_FILE" ] || die "missing $POLICY_FILE"
# shellcheck source=../config/policy.env
. "$POLICY_FILE"

# Optional machine-wide locks for shared machines (a CPU queue and a GPU lock other projects also use). Their paths
# are machine-specific, so they live in the untracked config/local.env (template: config/local.env.example). Without
# them, jobs run unlocked and perf reports say so.
LOCAL_FILE="$REPO_ROOT/config/local.env"
if [ -r "$LOCAL_FILE" ]; then
  # shellcheck disable=SC1090
  . "$LOCAL_FILE"
fi
CPU_LOCK=${TRIG_CPU_LOCK:-}
GPU_LOCK=${TRIG_GPU_LOCK:-}
[ -z "$CPU_LOCK" ] || [ -x "$CPU_LOCK" ] || die "TRIG_CPU_LOCK is set but not executable: $CPU_LOCK"
[ -z "$GPU_LOCK" ] || [ -x "$GPU_LOCK" ] || die "TRIG_GPU_LOCK is set but not executable: $GPU_LOCK"
export CPU_LOCK GPU_LOCK

# Node must match .nvmrc exactly (the toolchain is pinned). nvm is used when present to select it.
WANT_NODE=$(cat "$REPO_ROOT/.nvmrc" 2>/dev/null) || die "missing .nvmrc"
if [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
  # shellcheck disable=SC1091
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh" >/dev/null 2>&1
  nvm use "$WANT_NODE" >/dev/null 2>&1 || die "nvm cannot select Node $WANT_NODE (run: nvm install $WANT_NODE)"
fi
HAVE_NODE=$(node -v 2>/dev/null | sed 's/^v//')
[ "$HAVE_NODE" = "$WANT_NODE" ] || die "Node $WANT_NODE required by .nvmrc, found '${HAVE_NODE:-none}'"

# Caches stay inside the repository (on whatever volume it lives on), not in the home directory.
npm_config_cache="$REPO_ROOT/out/npm-cache"
export npm_config_cache
mkdir -p "$npm_config_cache"

# The CPU queue's own core budget, read from its status line "budget: N cores". Never the raw core count: a -c
# above the budget cannot fit beside other jobs. Without a queue, nothing is shared and no budget applies.
if [ -n "$CPU_LOCK" ]; then
  CPU_BUDGET=$("$CPU_LOCK" --status 2>/dev/null | sed -n 's/^budget: \([0-9][0-9]*\) cores.*/\1/p' | head -n 1)
  case "$CPU_BUDGET" in
    '' | *[!0-9]*) die "cannot read the CPU queue budget from '$CPU_LOCK --status'" ;;
  esac
  # Cores a sharing (non-timed) job asks for: ceil(budget * share) capped at the budget, at least 1.
  CORES_SHARED=$(awk -v b="$CPU_BUDGET" -v r="$CPU_SHARE_RATIO" 'BEGIN { c = int(b * r); if (c < b * r) c++; if (c > b) c = b; if (c < 1) c = 1; print c }')
else
  CPU_BUDGET=
  CORES_SHARED=
fi
export CPU_BUDGET CORES_SHARED

# Runs a correctness job (build, tests) sharing cores in the CPU queue when one is configured.
# Usage: run_shared LABEL COMMAND [ARGS...]
run_shared() {
  label=$1
  shift
  # The queue grants exactly the cores requested, so the job is told its share (Playwright sizes workers from it).
  if [ -n "$CPU_LOCK" ]; then TRIG_CORES_GRANTED=$CORES_SHARED "$CPU_LOCK" -c "$CORES_SHARED" -l "trig-$label" "$@"; else "$@"; fi
}

# Runs a timing job holding the CPU queue exclusively (outside) and the GPU lock (inside), when configured.
# TRIG_LOCKS tells the job (and its report) whether the run was isolated.
# Usage: run_timed LABEL COMMAND [ARGS...]
run_timed() {
  label=$1
  shift
  if [ -n "$CPU_LOCK" ] && [ -n "$GPU_LOCK" ]; then
    TRIG_LOCKS=held "$CPU_LOCK" -l "trig-$label" "$GPU_LOCK" nice -n 10 "$@"
  else
    echo "env.sh: no shared-machine locks configured; timing runs unlocked (reports will say so)" >&2
    TRIG_LOCKS=none "$@"
  fi
}

# Free space floor on the internal disk (Docker images live there); refuse heavy work below it.
check_disk() {
  free_gib=$(df -g /System/Volumes/Data 2>/dev/null | awk 'NR == 2 { print $4 }')
  case "$free_gib" in '' | *[!0-9]*) die "cannot read free space of /System/Volumes/Data" ;; esac
  [ "$free_gib" -ge "$DISK_FLOOR_GIB" ] || die "internal disk has ${free_gib} GiB free, below the ${DISK_FLOOR_GIB} GiB floor"
}

# Free memory floor: launch nothing heavy while the system is short of memory.
check_memory() {
  free_pct=$(memory_pressure 2>/dev/null | sed -n 's/.*free percentage: \([0-9][0-9]*\)%.*/\1/p')
  case "$free_pct" in '' | *[!0-9]*) die "cannot read memory_pressure" ;; esac
  [ "$free_pct" -ge "$MEMORY_FREE_FLOOR_PCT" ] || die "free memory ${free_pct}% is below the ${MEMORY_FREE_FLOOR_PCT}% floor"
}
