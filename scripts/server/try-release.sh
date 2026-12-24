#!/usr/bin/env bash
# A built release run here the way the live server runs it: its own node server.js, in production, listening at one address and
# reached at another, on this folder's local database. For what no development server can show (docs/DEPLOY.md, "A release tried
# here"): from 2026-12-17 to 12-22 every link the app sent out said "https://localhost:3000", and every check ran on `next dev`.
#
#   bash scripts/server/try-release.sh up   <gys-<commit>-x64.tgz> [port, 3142 by default]
#   bash scripts/server/try-release.sh down [port]
#
# Then, for instance:  BASE=http://127.0.0.1:3142 node scripts/dev-test/check-episode-ask.js
# Reads AUTH_DATABASE_URL and BETTER_AUTH_SECRET from .env.local (a local database only) and nothing else: no paid key, no bot.
# TRY_CLOCK=<clock.json>: the server's own clock at the moment that file names, re-read every second (scripts/dev-test/fake-clock.cjs).
# The checks' show pictures (public/mock, which build.sh leaves out of a release) are lent to the try, so a fixture's show has its art.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
what="${1:?up or down}"
if [ "$what" = down ]; then docker rm -f "gys-try-${2:-3142}" >/dev/null 2>&1 || true; echo "down"; exit 0; fi
tgz="${2:?the release: gys-<commit>-x64.tgz}"; port="${3:-3142}"
val() { grep -E "^$1=" .env.local | tail -1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/'; }
db="$(val AUTH_DATABASE_URL)"
case "$db" in *@localhost:*|*@127.0.0.1:*) ;; *) echo "AUTH_DATABASE_URL in .env.local isn't a local database"; exit 1;; esac
host_tgz="$tgz"; command -v cygpath >/dev/null && host_tgz="$(cygpath -w "$tgz")"
host_mock="$PWD/public/mock"; command -v cygpath >/dev/null && host_mock="$(cygpath -w "$host_mock")"
docker rm -f "gys-try-$port" >/dev/null 2>&1 || true
clock=()
if [ -n "${TRY_CLOCK:-}" ]; then
  dir="$(cd "$(dirname "$TRY_CLOCK")" && pwd)"; tool="$PWD/scripts/dev-test/fake-clock.cjs"
  command -v cygpath >/dev/null && { dir="$(cygpath -w "$dir")"; tool="$(cygpath -w "$tool")"; }
  clock=(-v "$dir:/clock:ro" -v "$tool:/fake-clock.cjs:ro" -e "GYS_CLOCK_FILE=/clock/$(basename "$TRY_CLOCK")" -e "NODE_OPTIONS=--require /fake-clock.cjs")
fi
MSYS_NO_PATHCONV=1 docker run -d --name "gys-try-$port" -p "127.0.0.1:$port:3000" -v "$host_tgz:/release.tgz:ro" -v "$host_mock:/mock:ro" ${clock[@]+"${clock[@]}"} \
  -e NODE_ENV=production -e PORT=3000 -e HOSTNAME=0.0.0.0 -e "BETTER_AUTH_URL=http://127.0.0.1:$port" \
  -e "AUTH_DATABASE_URL=$(printf '%s' "$db" | sed -E 's/@(localhost|127\.0\.0\.1):/@host.docker.internal:/')" -e "BETTER_AUTH_SECRET=$(val BETTER_AUTH_SECRET)" \
  node:24-bookworm bash -c 'mkdir -p /app && tar -xzf /release.tgz -C /app && cp -r /mock /app/public/ && cd /app && exec node server.js' >/dev/null
for _ in $(seq 60); do curl -s -o /dev/null "http://127.0.0.1:$port/api/me" && { echo "up: http://127.0.0.1:$port ($(basename "$tgz"))"; exit 0; }; sleep 1; done
echo "it didn't answer in a minute:"; docker logs --tail 20 "gys-try-$port"; exit 1
