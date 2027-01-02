#!/usr/bin/env bash
# A built release run here the way the live server runs it: its own node server.js, in production, listening at one address and
# reached at another, on this folder's local database. For what no development server can show (docs/DEPLOY.md, "A release tried
# here"): from 2026-12-17 to 12-22 every link the app sent out said "https://localhost:3000", and every check ran on `next dev`.
#
#   bash scripts/server/try-release.sh up   <gys-<commit>-x64.tgz> [port, 3142 by default]
#   bash scripts/server/try-release.sh down [port]
#
# Then, for instance:  BASE=http://127.0.0.1:3142 node scripts/dev-test/check-episode-ask.js
# On a local copy of a backup instead (the checks that take --db= and --port= ask at localhost):
#   TRY_DB=restore_<name> TRY_HOST=localhost bash scripts/server/try-release.sh up <the release> 3142
# The copy gets the release's own database changes first, as the live one does (January 1: every page of a show was a 500 without them).
# Reads AUTH_DATABASE_URL and BETTER_AUTH_SECRET from .env.local (a local database only) and nothing else: no paid key, no bot.
# TRY_CLOCK=<clock.json>: the server's own clock at the moment that file names, re-read every second (scripts/dev-test/fake-clock.cjs).
# TRY_ESPN=<folder>: ESPN's answers kept there the first time they're asked for, then given back (scripts/dev-test/espn-kept.cjs), so two releases draw the
# same night. The page's own clock is the browser's to set. TRY_ESPN_ONLY=1: nothing new is asked.
# The checks' show pictures (public/mock, which build.sh leaves out of a release) are lent to the try, so a fixture's show has its art.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
what="${1:?up or down}"
if [ "$what" = down ]; then docker rm -f "gys-try-${2:-3142}" >/dev/null 2>&1 || true; echo "down"; exit 0; fi
tgz="${2:?the release: gys-<commit>-x64.tgz}"; port="${3:-3142}"
val() { grep -E "^$1=" .env.local | tail -1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/'; }
db="$(val AUTH_DATABASE_URL)"
case "$db" in *@localhost:*|*@127.0.0.1:*) ;; *) echo "AUTH_DATABASE_URL in .env.local isn't a local database"; exit 1;; esac
if [ -n "${TRY_DB:-}" ]; then
  case "$TRY_DB" in restore_*) db="${db%/*}/$TRY_DB";; *) echo "TRY_DB is a local copy: restore_<name>"; exit 1;; esac
fi
at="http://${TRY_HOST:-127.0.0.1}:$port"
host_tgz="$tgz"; command -v cygpath >/dev/null && host_tgz="$(cygpath -w "$tgz")"
host_mock="$PWD/public/mock"; command -v cygpath >/dev/null && host_mock="$(cygpath -w "$host_mock")"
# Another folder's try on this port is theirs to take down (December 23: one session's took another's in the middle of a check).
whose="$(docker inspect -f '{{range .Mounts}}{{println .Source}}{{end}}' "gys-try-$port" 2>/dev/null | grep mock || true)"
if [ -n "$whose" ] && [ "$whose" != "$host_mock" ]; then echo "port $port is in use from $whose: name another port"; exit 1; fi
docker rm -f "gys-try-$port" >/dev/null 2>&1 || true
clock=(); tools=""; first=""
[ -n "${TRY_DB:-}" ] && first="node db/migrate.js && "
if [ -n "${TRY_CLOCK:-}" ]; then
  dir="$(cd "$(dirname "$TRY_CLOCK")" && pwd)"; tool="$PWD/scripts/dev-test/fake-clock.cjs"
  command -v cygpath >/dev/null && { dir="$(cygpath -w "$dir")"; tool="$(cygpath -w "$tool")"; }
  clock=(-v "$dir:/clock:ro" -v "$tool:/fake-clock.cjs:ro" -e "GYS_CLOCK_FILE=/clock/$(basename "$TRY_CLOCK")")
  tools="--require /fake-clock.cjs"
fi
if [ -n "${TRY_ESPN:-}" ]; then
  mkdir -p "$TRY_ESPN"; dir="$(cd "$TRY_ESPN" && pwd)"; tool="$PWD/scripts/dev-test/espn-kept.cjs"
  command -v cygpath >/dev/null && { dir="$(cygpath -w "$dir")"; tool="$(cygpath -w "$tool")"; }
  clock+=(-v "$dir:/espn" -v "$tool:/espn-kept.cjs:ro" -e GYS_ESPN_KEPT=/espn -e "GYS_ESPN_ONLY=${TRY_ESPN_ONLY:-}")
  tools="$tools --require /espn-kept.cjs"
fi
[ -n "$tools" ] && clock+=(-e "NODE_OPTIONS=$tools")
MSYS_NO_PATHCONV=1 docker run -d --name "gys-try-$port" -p "127.0.0.1:$port:3000" -v "$host_tgz:/release.tgz:ro" -v "$host_mock:/mock:ro" ${clock[@]+"${clock[@]}"} \
  -e NODE_ENV=production -e PORT=3000 -e HOSTNAME=0.0.0.0 -e "BETTER_AUTH_URL=$at" \
  -e "AUTH_DATABASE_URL=$(printf '%s' "$db" | sed -E 's/@(localhost|127\.0\.0\.1):/@host.docker.internal:/')" -e "BETTER_AUTH_SECRET=$(val BETTER_AUTH_SECRET)" \
  node:24-bookworm bash -c 'mkdir -p /app && tar -xzf /release.tgz -C /app && cp -r /mock /app/public/ && cd /app && '"$first"'exec node server.js' >/dev/null
for _ in $(seq 60); do curl -s -o /dev/null "http://127.0.0.1:$port/api/me" && { echo "up: $at ($(basename "$tgz")${TRY_DB:+, $TRY_DB})"; exit 0; }; sleep 1; done
echo "it didn't answer in a minute:"; docker logs --tail 20 "gys-try-$port"; exit 1
