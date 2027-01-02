#!/usr/bin/env bash
# Builds a release of the app for an Oracle server in a Linux container (Docker), as one .tgz: Next's standalone server
# (NEXT_OUTPUT=standalone, next.config.ts), its static files, public/, and db/ for the migrations deploy.sh runs first.
#
#   bash scripts/server/build.sh <x64|arm64> <out dir> [build-time settings file]
#
# Builds the commit checked out (git archive HEAD: commit first). The settings file, when given, is read by Next at build time
# (NEXT_PUBLIC_* are built into the pages) and left out of the release; the server reads its own (/etc/gys/app.env). An arm64 build
# on an x64 machine runs emulated (slow): build arm64 on the Arm machine itself, or on GitHub's arm runners.
set -euo pipefail
arch="${1:?x64 or arm64}"; out="${2:?an output folder}"; settings="${3:-}"
platform=linux/amd64; [ "$arch" = arm64 ] && platform=linux/arm64
rev="$(git rev-parse --short HEAD)"
mkdir -p "$out"
work="$(cd "$out" && pwd)/work-$rev"
rm -rf "$work" && mkdir -p "$work"
git archive --format=tar.gz -o "$work/src.tgz" HEAD
[ -n "$settings" ] && cp "$settings" "$work/build.env"
# The front page's pictures: the shows' own, so not in the repo, which is public (scripts/front/live.js). Said here if they aren't as they should be, before
# twenty minutes of building.
front="${FRONT_PICTURES:-$HOME/.gys/front-page}"
if grep -q "^const FRONT_PAGE = true" scripts/play/build.js; then
  node scripts/front/live.js check
  mkdir -p "$work/front" && cp -r "$front/." "$work/front/"
fi
# The numbers behind the next eight days' games at /play (scripts/play/numbers.js): from ESPN, half a minute the first time and a few seconds after. Without
# them there's no chart button, and nothing else is any different.
node scripts/play/numbers.js --out="$work/numbers" || { echo "no numbers for /play in this one: ESPN didn't answer"; mkdir -p "$work/numbers"; }
# The types first, on their own: fifteen seconds (TypeScript 7), and the build inside doesn't check them again. TYPES_CHECKED=1 from whoever calls this says
# they've just been checked on this commit. Without TypeScript 7 on this machine, the build checks them itself, as it always did.
if [ "${TYPES_CHECKED:-}" != 1 ] && [ -z "$(git status --porcelain --untracked-files=no -- src scripts tests)" ] && bash scripts/server/types.sh --have; then
  bash scripts/server/types.sh || exit 1
  TYPES_CHECKED=1
fi
# What a build can use again: the packages npm has fetched, and Turbopack's own work (.next/cache, which Next starts warm from). Two builds at once don't
# share the second: the later one starts from nothing. BUILD_CACHE=no starts from nothing too.
kept=(); if [ "${BUILD_CACHE:-}" != no ]; then
  kept=(-v "gys-npm-$arch:/root/.npm")
  [ -z "$(docker ps -q --filter "volume=gys-next-$arch")" ] && kept+=(-v "gys-next-$arch:/app/.next/cache")
fi
# Docker on Windows wants a Windows path for the folder it shares.
host_work="$work"; command -v cygpath >/dev/null && host_work="$(cygpath -w "$work")"
MSYS_NO_PATHCONV=1 docker run --rm --platform "$platform" -v "$host_work:/work" "${kept[@]}" -e TYPES_CHECKED="${TYPES_CHECKED:-}" \
  -e NEXT_OUTPUT=standalone -e NEXT_TELEMETRY_DISABLED=1 node:24-bookworm bash -ec '
  mkdir -p /app && tar -xzf /work/src.tgz -C /app && cd /app
  [ -f /work/build.env ] && cp /work/build.env .env.production.local
  t() { echo "[$(date +%T)] $1"; }; t "packages"
  npm ci --no-audit --no-fund --loglevel=error --prefer-offline
  t "build"
  npx next build
  t "built"
  rm -f .env.production.local
  s=.next/standalone
  find "$s" -maxdepth 1 -name ".env*" -delete
  # Into the folder, not under it: a page that reads a file by its path can bring part of public/ along by itself, and a plain
  # "cp -r public $s/public" then lands in public/public (release 4.1 carried it twice).
  mkdir -p "$s/.next/static" "$s/public"
  cp -r .next/static/. "$s/.next/static/"
  cp -r public/. "$s/public/"
  # The show pictures the checks and fixtures use (scripts/dev-test): no page asks for them.
  rm -rf "$s/public/mock"
  # gameyourshow.com/play: its own files, handed out by Caddy (scripts/play/build.js), in the release so a rollback takes them too.
  # And the front page, with its pictures (FRONT_PAGE in there).
  FRONT_PICTURES=/work/front node scripts/play/build.js --out="$s/play"
  cp -r /work/numbers/. "$s/play/_/"
  mkdir -p "$s/db" && cp -r db/migrate.js db/talk-back.js db/migrations "$s/db/"
  tar -czf /work/release.tgz -C "$s" .
  du -sh "$s" | cut -f1 > /work/size
'
rm -rf "$work/build.env" "$work/src.tgz" "$work/front" "$work/numbers"
mv "$work/release.tgz" "$out/gys-$rev-$arch.tgz"
echo "release $out/gys-$rev-$arch.tgz ($(cat "$work/size") unpacked)"
rm -rf "$work"
