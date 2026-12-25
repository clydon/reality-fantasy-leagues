#!/usr/bin/env bash
# One season's rules changed on the live site: a stage of its own the show has and its rulebook didn't say, that some of its parts are over by. What changes is
# a file in scripts/server/season-rules/; the work is the app's own code, bundled here and run on the server with the app's settings, in one transaction. It
# keeps nothing unless every game that plays by those rules reads the same before and after (season-rules/job.js says what it checks).
#
# It never prints a result, a name or an episode of the season: whoever runs this may be part-way through it.
#
#   bash scripts/server/season-rules.sh the-challenge-42-final            a try: all of it done and checked there, then taken back
#   bash scripts/server/season-rules.sh the-challenge-42-final --go       the same, kept
#   bash scripts/server/season-rules.sh the-challenge-42-final --back     as it was before: a try, and with --go kept
#
# Any time after the release it was written with is live; nothing restarts. SEASON_RULES_HERE=1 runs it on this folder's own local database instead.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
name="${1:-}"; shift || true
[[ "$name" =~ ^[a-z0-9-]+$ ]] && [ -f "scripts/server/season-rules/$name.js" ] || { sed -n '2,15p' "$0" | cut -c3-; exit 1; }
flags=(); for f in "$@"; do case "$f" in --go|--back) flags+=("$f");; *) echo "not known: $f" >&2; exit 1;; esac; done
job="$(mktemp -d)/job.js"; trap 'rm -rf "$(dirname "$job")"' EXIT
node scripts/server/season-rules/build.js "$name" "$(command -v cygpath >/dev/null && cygpath -m "$job" || echo "$job")"
if [ -n "${SEASON_RULES_HERE:-}" ]; then
  url="${AUTH_DATABASE_URL:-$(grep -E '^AUTH_DATABASE_URL=' .env.local | tail -1 | cut -d= -f2- | tr -d '\r' | sed -E 's/^"(.*)"$/\1/')}"
  case "$url" in *@localhost:*|*@127.0.0.1:*) ;; *) echo "not a local database" >&2; exit 1;; esac
  mods="$PWD/node_modules"; command -v cygpath >/dev/null && mods="$(cygpath -w "$mods")"
  AUTH_DATABASE_URL="$url" NODE_PATH="$mods" node "$job" ${flags[@]+"${flags[@]}"}
  exit
fi
. scripts/server/target.sh
up="/tmp/gys-rules-$$"
gys_ssh "mkdir -m 700 $up"
trap 'gys_ssh "sudo rm -rf $up" || true; rm -rf "$(dirname "$job")"' EXIT
scp -q -i "$GYS_KEY" "$job" "$GYS_SERVER:$up/job.js"
gys_ssh "sudo bash -s --" "$up" ${flags[@]+"${flags[@]}"} <<'REMOTE'
set -euo pipefail
up="$1"; shift
chown -R gys:gys "$up"
systemd-run --quiet --wait --pipe --collect -p User=gys -p EnvironmentFile=/etc/gys/app.env -p Environment=NODE_PATH=/opt/gys/current/node_modules \
  -p Nice=10 -p MemoryMax=380M /usr/bin/node "$up/job.js" "$@" </dev/null
REMOTE
