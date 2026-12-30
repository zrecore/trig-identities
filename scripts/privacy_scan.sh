#!/bin/sh
# Fails if tracked files (or, with --commits RANGE, commit metadata and patches in that range) contain private data:
# email addresses other than GitHub noreply ones, absolute home or volume paths, private keys or certificates. Extra
# patterns specific to this machine (names of private projects, hostnames) can be listed one regex per line in the
# untracked config/privacy-patterns.txt, so the patterns themselves never become public.
# Usage: scripts/privacy_scan.sh [--commits BASE..HEAD]
set -eu
REPO_ROOT=${REPO_ROOT:-$(cd "$(dirname "$0")/.." && pwd)}
cd "$REPO_ROOT"

# Built-in patterns (extended regex). Each names what it catches.
EMAIL='[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'
NOREPLY='@users\.noreply\.github\.com|noreply@anthropic\.com|@example\.(com|org)'
PATHS='/Users/[A-Za-z0-9._-]+/|/Volumes/[A-Za-z0-9._-]+/|/home/[A-Za-z0-9._-]+/'
KEYS='BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|BEGIN CERTIFICATE'

LOCAL_PATTERNS="$REPO_ROOT/config/privacy-patterns.txt"
found=0

# Prints matches of a pattern in some text, excluding allowed matches, and remembers that something was found.
# Arguments: label, pattern, [allow pattern]; text on stdin.
check() {
  label=$1
  pattern=$2
  allow=${3:-'^$'}
  hits=$(grep -nE "$pattern" | grep -vE "$allow" || true)
  if [ -n "$hits" ]; then
    echo "privacy_scan: $label" >&2
    echo "$hits" | head -n 20 >&2
    found=1
  fi
}

# Every tracked (or staged) file except this script, which necessarily spells the patterns.
files=$(git ls-files --cached --others --exclude-standard | grep -v '^scripts/privacy_scan.sh$' || true)
for f in $files; do
  [ -f "$f" ] || continue
  case "$f" in *.png | *.woff2 | *.jpg | *.ico) continue ;; esac
  check "email address in $f" "$EMAIL" "$NOREPLY" < "$f"
  check "absolute machine path in $f" "$PATHS" < "$f"
  check "key or certificate in $f" "$KEYS" < "$f"
  if [ -r "$LOCAL_PATTERNS" ]; then
    while IFS= read -r p; do
      [ -n "$p" ] || continue
      check "local private pattern in $f" "$p" < "$f"
    done < "$LOCAL_PATTERNS"
  fi
done

if [ "${1:-}" = "--commits" ]; then
  range=${2:?usage: privacy_scan.sh --commits BASE..HEAD}
  git log --format='%an <%ae>%n%cn <%ce>%n%B' "$range" | check "author/committer email or text in commits $range" "$EMAIL" "$NOREPLY"
  git log -p --format= "$range" | check "machine path in commit patches $range" "$PATHS"
fi

if [ "$found" -ne 0 ]; then
  echo "privacy_scan: FAILED" >&2
  exit 1
fi
echo "privacy_scan: clean"
