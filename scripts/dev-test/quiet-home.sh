#!/usr/bin/env bash
# The first Home an hour after something moved while nobody was on (BACKLOG 742): a release used, left alone, its seasons moved as the hourly job and the
# show library's import move them, left alone again, and then somebody's Home; then a sport's Games tab, before a game and while one's on. The release before and the one with cards-quiet.ts in it, one after the other,
# each on a copy of its own (restored and migrated by its own checkout), held to 400 MB and a third of a core (the server's is 3.2 times slower than this
# PC's), its database 16 ms off, nothing outside reached.
#
#   bash scripts/dev-test/quiet-home.sh <before.tgz|-> <restore_db before> <after.tgz|-> <restore_db after> [port]      (-: that side isn't run)
#
# The two copies are written to: throwaway ones. Needs Docker, a port, and the port 2320 above it. Twelve minutes a side, ten of them waiting: a database connection is closed after
# four quiet ones, so the look is a cold one, as a real first look is. Prints times and counts; nobody's name.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
port="${5:-3165}"; lag=$((port + 2320))
val() { grep -E "^$1=" .env.local | tail -1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/'; }
url="$(val AUTH_DATABASE_URL)"
case "$url" in *@localhost:*|*@127.0.0.1:*) ;; *) echo "not a local database"; exit 1;; esac
sql() { node -e '
  const { Client } = require("pg"); const u = new URL(process.argv[1]); u.pathname = "/" + process.argv[2]; if (!/^\/restore_\w+$/.test(u.pathname)) throw new Error("a restore_ copy only");
  (async () => { const c = new Client({ connectionString: u.toString() }); await c.connect(); for (const q of process.argv.slice(3)) { const r = await c.query(q); if (r.rows?.length) console.log(r.rows.map((x) => Object.values(x).join(" ")).join("\n")); } await c.end(); })().catch((e) => { console.error(e.message); process.exit(1); });' "$url" "$@"; }
node scripts/dev-test/first-looks.js lag --port="$lag" --to="$(echo "$url" | sed -E 's#.*:([0-9]+)/.*#\1#')" >/dev/null 2>&1 & proxy=$!
tidy() { docker rm -f gys-quiet-home >/dev/null 2>&1 || true; kill $proxy 2>/dev/null || true; }
trap tidy EXIT
said() { docker logs gys-quiet-home 2>&1; }
# Whose Home: everybody with a seat on the biggest couch, here a moment ago.
here="INSERT INTO user_last_seen (user_id, last_seen_at) SELECT DISTINCT m.user_id, now() FROM league_memberships m WHERE m.user_id IS NOT NULL ON CONFLICT (user_id) DO UPDATE SET last_seen_at = now()"
only="UPDATE user_last_seen SET last_seen_at = now() - interval '60 days' WHERE user_id NOT IN (SELECT user_id FROM couch_members WHERE couch_id = (SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1))"
# The hourly job: a line moved in each of the five sports seasons most games are on. Written as it writes them, so what moves is what its triggers move.
hourly="UPDATE sports_events f SET odds = jsonb_build_object('moved', now()::text) WHERE (f.provider, f.league, f.event_id) IN (SELECT DISTINCT ON (e.season_id) e.provider, e.league, e.event_id FROM season_events e JOIN (SELECT ss.id FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' AND s.kind = 'sport' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE l.deleted_at IS NULL GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 5) x ON x.id = e.season_id JOIN sports_events g ON g.provider = e.provider AND g.league = e.league AND g.event_id = e.event_id ORDER BY e.season_id, e.starts_at DESC)"
# The library's import: two seasons somebody plays named, and a season added to three shows.
shows="SELECT s.id, min(ss.id::text)::uuid AS season FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' AND s.kind <> 'sport' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE l.deleted_at IS NULL GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 3"
named="UPDATE show_seasons SET called = btrim(left('Named ' || COALESCE(called, ''), 40)) WHERE id IN (SELECT season FROM ($shows) x LIMIT 2)"
added="INSERT INTO show_seasons (show_id, season_number) SELECT id, 900 + (random() * 90)::int FROM ($shows) x"

# The server's own memory (node is the container's first process): now, and the most it has been. Not the container's, which counts the files it has read.
size() { MSYS_NO_PATHCONV=1 docker exec gys-quiet-home cat /proc/1/status | awk -v w="$1" '/^VmRSS/{r=$2} /^VmHWM/{h=$2} END{printf "     memory %s: %d MB, %d at most so far\n", w, r/1024, h/1024}'; }

side() {
  local what="$1" tgz db="$3"; tgz="$(cygpath -w "$2")"
  echo "== $what"
  sql "$db" "$here" "$only"
  docker rm -f gys-quiet-home >/dev/null 2>&1 || true
  MSYS_NO_PATHCONV=1 docker run -d --name gys-quiet-home --cpus=0.31 --memory=400m --memory-swap=1400m --dns 127.0.0.1 --add-host=host.docker.internal:host-gateway -p "127.0.0.1:$port:3000" -v "$tgz:/release.tgz:ro" \
    -e NODE_ENV=production -e PORT=3000 -e HOSTNAME=0.0.0.0 -e "BETTER_AUTH_URL=http://127.0.0.1:$port" -e "BETTER_AUTH_SECRET=$(val BETTER_AUTH_SECRET)" \
    -e "AUTH_DATABASE_URL=$(echo "$url" | sed -E "s#@[^/]*/.*#@host.docker.internal:$lag/$db#")" \
    -e CARDS_HOME=on -e CARDS_HUB=on -e CARDS_SPORTS=on -e CARDS_GAMES=on -e CARDS_EPISODES=on -e CARDS_PAGE=on -e WHAT_IFS=off -e CARDS_WARM=on \
    node:24-bookworm bash -c 'mkdir -p /app && tar -xzf /release.tgz -C /app && cd /app && exec node server.js' >/dev/null
  for _ in $(seq 400); do said | grep -q "first looks made ahead" && break; sleep 2; done
  said | grep -E "warmed after|first looks made ahead" | sed 's/^/     /'
  size "after the start's own work"
  sleep 6 # what the start leaves is read once it's done
  for thing in hourly import; do
    if [ $thing = hourly ]; then sql "$db" "$hourly"; else sql "$db" "$named" "$added"; fi
    curl -s -o /dev/null -X POST "http://127.0.0.1:$port/api/moved" || true
    sleep 285
    echo "   after the $thing, a first Home:"
    node scripts/dev-test/first-looks.js look --db="$db" --base="http://127.0.0.1:$port" --days=14 | tail -4 | sed 's/^/     /'
    size "after it"
  done
  echo "   a sport's Games tab, before a game and with one on:"
  node scripts/dev-test/first-looks.js tab --db="$db" --base="http://127.0.0.1:$port" | sed 's/^/     /'
  node scripts/dev-test/first-looks.js on --db="$db" >/dev/null
  sleep 120
  node scripts/dev-test/first-looks.js tab --db="$db" --base="http://127.0.0.1:$port" | sed 's/^/     /'
  said | grep -E "\[cards\] (home|hub|sports|in the quiet|the first)|rror" | grep -v "ESPN didn" | cut -c1-260 | sed 's/^/     /'
  size "at the end"
}
[ "$1" = - ] || side before "$1" "$2"
[ "$3" = - ] || side after "$3" "$4"
