#!/usr/bin/env bash
# A release as the server does it, on this PC (BACKLOG 890): the release that's live up and used, the new one taking over, and somebody's Home as soon as it
# answers. Once as it was, once with the new one started beside the live one first (scripts/server/deploy.sh). Each on a copy of its own, each container held to
# 400 MB and a third of a core (the server's is 3.2 times slower than this PC's), its database 16 ms off, nothing outside reached.
#
#   bash scripts/dev-test/ahead-release.sh <old gys-…-x64.tgz> <new gys-…-x64.tgz> <restore_db to copy> [without|with|both] [port]
#
# Needs Docker, the copy with nobody connected to it, and a port and the two after it. Its containers and copies go when it ends. Prints times, counts and
# memory; nobody's name.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
old="$1"; new="$2"; from="$3"; which="${4:-both}"; port="${5:-3145}"; lag=$((port + 2320))
val() { grep -E "^$1=" .env.local | tail -1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/'; }
url="$(val AUTH_DATABASE_URL)"
case "$url" in *@localhost:*|*@127.0.0.1:*) ;; *) echo "not a local database"; exit 1;; esac
sql() { node -e '
  const { Client } = require("pg"); const u = new URL(process.argv[1]); u.pathname = "/" + process.argv[2];
  (async () => { const c = new Client({ connectionString: u.toString() }); await c.connect(); for (const q of process.argv.slice(3)) { const r = await c.query(q); if (r.rows.length) console.log(r.rows.map((x) => Object.values(x).join(" ")).join("\n")); } await c.end(); })().catch((e) => { console.error(e.message); process.exit(1); });' "$url" "$@"; }
node scripts/dev-test/first-looks.js lag --port="$lag" --to="$(echo "$url" | sed -E 's#.*:([0-9]+)/.*#\1#')" >/dev/null 2>&1 & proxy=$!
tidy() { docker rm -f gys-ahead-old gys-ahead-new gys-ahead-beside >/dev/null 2>&1 || true; kill $proxy 2>/dev/null || true; for w in with without; do sql postgres "DROP DATABASE IF EXISTS restore_ahead_$w WITH (FORCE)" 2>/dev/null || true; done; }
trap tidy EXIT
# up <name> <tgz> <db> <port> <more docker run arguments...>
up() {
  local name="$1" tgz db="$3" p="$4"; tgz="$(cygpath -w "$2")"; shift 4
  MSYS_NO_PATHCONV=1 docker run -d --name "$name" --cpus=0.31 --memory=400m --memory-swap=1400m --dns 127.0.0.1 --add-host=host.docker.internal:host-gateway -p "127.0.0.1:$p:3000" -v "$tgz:/release.tgz:ro" \
    -e NODE_ENV=production -e PORT=3000 -e HOSTNAME=0.0.0.0 -e "BETTER_AUTH_URL=http://127.0.0.1:$p" -e "BETTER_AUTH_SECRET=$(val BETTER_AUTH_SECRET)" \
    -e "AUTH_DATABASE_URL=$(echo "$url" | sed -E "s#@[^/]*/.*#@host.docker.internal:$lag/$db#")" \
    -e CARDS_HOME=on -e CARDS_HUB=on -e CARDS_SPORTS=on -e CARDS_GAMES=on -e CARDS_EPISODES=on -e CARDS_PAGE=on -e WHAT_IFS=off "$@" \
    node:24-bookworm bash -c 'mkdir -p /app && tar -xzf /release.tgz -C /app && cd /app && echo unpacked && exec node server.js' >/dev/null
}
peak() { MSYS_NO_PATHCONV=1 docker exec "$1" sh -c 'cat /sys/fs/cgroup/memory.peak /sys/fs/cgroup/memory.swap.current 2>/dev/null' 2>/dev/null | awk '{printf "%d ", $1/1048576} END {print "MB (peak, then swapped)"}'; }
answers() { for _ in $(seq 600); do [ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$1/api/me")" = 401 ] && return 0; sleep 0.2; done; echo "$1 never answered"; return 1; }

for w in without with; do
  [ "$which" = both ] || [ "$which" = "$w" ] || continue
  db="restore_ahead_$w"
  echo "== $w the step beside it"
  sql postgres "DROP DATABASE IF EXISTS $db WITH (FORCE)" "CREATE DATABASE $db TEMPLATE $from"
  # The people here last, here as long ago as they were then; nobody has signed in on a copy.
  sql "$db" "UPDATE user_last_seen SET last_seen_at = last_seen_at + (now() - (SELECT max(last_seen_at) FROM user_last_seen))"
  up gys-ahead-old "$old" "$db" "$port" -e CARDS_WARM=off
  answers "$port"
  echo "   the live release, used by everyone here in the last eight days:"
  node scripts/dev-test/first-looks.js look --db="$db" --base="http://127.0.0.1:$port" --days=8 | tail -4 | sed 's/^/     /'
  if [ "$w" = with ]; then
    t=$(date +%s)
    up gys-ahead-beside "$new" "$db" $((port + 1)) -e CARDS_AHEAD=on
    # Somebody on the live release meanwhile: their Home, every few seconds, still from its own cards.
    node scripts/dev-test/first-looks.js look --db="$db" --base="http://127.0.0.1:$port" --days=8 | tail -4 | sed 's/^/     meanwhile, on the live one: /'
    most=0
    while [ "$(docker inspect -f '{{.State.Running}}' gys-ahead-beside)" = true ] && [ $(($(date +%s) - t)) -lt 180 ]; do m="$(peak gys-ahead-beside)"; [ -n "$m" ] && most="$m"; sleep 1; done
    echo "   beside it: ended $(docker inspect -f '{{.State.ExitCode}}' gys-ahead-beside) after $(($(date +%s) - t)) s (its unpacking in it); $most"
    docker logs gys-ahead-beside 2>&1 | grep -E "ahead of the release|warmed" | sed 's/^/     /'
    echo "     refused by the database, and left to the live one: $(docker logs gys-ahead-beside 2>&1 | grep -c 'read-only transaction' || true) times"
    docker logs gys-ahead-beside > .ui-atlas/ahead-beside.log 2>&1 || true
  fi
  echo "   the live one: $(peak gys-ahead-old)"
  # The switch: the old one stopped, the new one started where it stood. (Unpacked first, as on the server, so only its start is counted.)
  up gys-ahead-new "$new" "$db" $((port + 2)) -e CARDS_WARM=on
  docker rm -f gys-ahead-old >/dev/null
  node scripts/dev-test/check-ahead.js first --db="$db" --base="http://127.0.0.1:$((port + 2))" | sed 's/^/     /'
  for _ in $(seq 120); do docker logs gys-ahead-new 2>&1 | grep -q "first looks made ahead" && break; sleep 1; done
  docker logs gys-ahead-new 2>&1 | grep -E "taken in|the first Home|\[cards\] (home|hub|sports):|warmed|\[timing\] (home|hub)" | head -9 | cut -c1-230 | sed 's/^/     /'
  echo "   the new one, live: $(peak gys-ahead-new)"
  docker rm -f gys-ahead-new gys-ahead-beside >/dev/null 2>&1 || true
done
