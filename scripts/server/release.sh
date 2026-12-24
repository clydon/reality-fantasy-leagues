#!/usr/bin/env bash
# The whole deploy in one command (docs/DEPLOY.md): builds the commit checked out, puts it live on the server (migrations first, a
# health check, back to the last release if it fails), checks the public site. Prints a few lines; everything else goes to
# ~/.gys/releases/<commit>.log.
#
#   bash scripts/server/release.sh        (from the repo, on a machine with Docker running and the server's SSH key)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
. scripts/server/target.sh
rev="$(git rev-parse --short HEAD)"
mkdir -p "$GYS_OUT"
log="$GYS_OUT/$rev.log"
: > "$log"
[ -z "$(git status --porcelain --untracked-files=no)" ] || echo "note: uncommitted changes aren't in this release (it builds $rev, committed)"
docker info >/dev/null 2>&1 || { echo "Docker isn't running: start Docker Desktop"; exit 1; }
[ -f "$GYS_KEY" ] || { echo "no SSH key at $GYS_KEY"; exit 1; }
[ -f "$GYS_BUILD_SETTINGS" ] || { echo "no build settings at $GYS_BUILD_SETTINGS (docs/DEPLOY.md, Settings)"; exit 1; }
t0=$(date +%s)
echo "building $rev ($GYS_ARCH)..."
if ! bash scripts/server/build.sh "$GYS_ARCH" "$GYS_OUT" "$GYS_BUILD_SETTINGS" >>"$log" 2>&1; then
  echo "build failed (nothing changed on the server); the end of $log:"; tail -15 "$log"; exit 1
fi
echo "built in $(( $(date +%s) - t0 ))s; deploying to ${GYS_SERVER#*@}..."
if ! bash scripts/server/deploy.sh "$GYS_OUT/gys-$rev-$GYS_ARCH.tgz" "$GYS_SERVER" "$GYS_KEY" >>"$log" 2>&1; then
  echo "deploy failed (the server is on the release before); the end of $log:"; tail -20 "$log"; exit 1
fi
# Every migration it applied (or "up to date"), then the release that's live: the log is this run's alone.
grep -E '^\[migrate\]|^ahead:|^live:' "$log"
echo "site: /welcome $(curl -s -o /dev/null -w '%{http_code} in %{time_total}s' "$GYS_SITE/welcome"), /api/me $(curl -s -o /dev/null -w '%{http_code}' "$GYS_SITE/api/me") (401 is right)"
ls -1t "$GYS_OUT"/gys-*.tgz 2>/dev/null | tail -n +4 | xargs -r rm -f
echo "done in $(( $(date +%s) - t0 ))s"
