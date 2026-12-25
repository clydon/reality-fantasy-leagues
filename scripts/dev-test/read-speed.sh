#!/usr/bin/env bash
# One read of the app's at the server's size, asked again and again: how long somebody waits for it once what it's made from is kept. A built package held to
# 400 MB and a third of a core (the server's is 3.2 times slower than this PC's), its database 16 ms off, nothing outside reached, on a copy of its own.
#
#   bash scripts/dev-test/read-speed.sh <gys-…-x64.tgz> <restore_db to copy> <path, {couch} for the biggest couch> [who=1,2,3] [times=12] [port=3175]
#   e.g. bash scripts/dev-test/read-speed.sh ~/.gys/releases/gys-abc-x64.tgz restore_513 '/api/couches/{couch}/hub' 1,2,3
#
# Needs Docker, the copy with nobody connected to it, a port and the port 2320 above it. Its container and its copy go when it ends. Prints people by number,
# the first answer (made), then the middle and the slowest of the rest (kept), and how many bytes.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
tgz="$(cygpath -w "$1")"; from="$2"; path="$3"; who="${4:-1,2,3}"; times="${5:-12}"; port="${6:-3175}"; lag=$((port + 2320))
val() { grep -E "^$1=" .env.local | tail -1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/'; }
url="$(val AUTH_DATABASE_URL)"
case "$url" in *@localhost:*|*@127.0.0.1:*) ;; *) echo "not a local database"; exit 1;; esac
case "$from" in restore_*) ;; *) echo "a restore_ copy only"; exit 1;; esac
db="${from}_speed"; name=gys-read-speed
sql() { node -e '
  const { Client } = require("pg"); const u = new URL(process.argv[1]); u.pathname = "/" + process.argv[2];
  (async () => { const c = new Client({ connectionString: u.toString() }); await c.connect(); for (const q of process.argv.slice(3)) await c.query(q); await c.end(); })().catch((e) => { console.error(e.message); process.exit(1); });' "$url" "$@"; }
node scripts/dev-test/first-looks.js lag --port="$lag" --to="$(echo "$url" | sed -E 's#.*:([0-9]+)/.*#\1#')" >/dev/null 2>&1 & proxy=$!
tidy() { docker rm -f "$name" >/dev/null 2>&1 || true; kill $proxy 2>/dev/null || true; sql postgres "DROP DATABASE IF EXISTS $db WITH (FORCE)" 2>/dev/null || true; }
trap tidy EXIT
sql postgres "DROP DATABASE IF EXISTS $db WITH (FORCE)" "CREATE DATABASE $db TEMPLATE $from"
docker rm -f "$name" >/dev/null 2>&1 || true
MSYS_NO_PATHCONV=1 docker run -d --name "$name" --cpus=0.31 --memory=400m --memory-swap=1400m --dns 127.0.0.1 --add-host=host.docker.internal:host-gateway -p "127.0.0.1:$port:3000" -v "$tgz:/release.tgz:ro" \
  -e NODE_ENV=production -e PORT=3000 -e HOSTNAME=0.0.0.0 -e "BETTER_AUTH_URL=http://127.0.0.1:$port" -e "BETTER_AUTH_SECRET=$(val BETTER_AUTH_SECRET)" \
  -e "AUTH_DATABASE_URL=$(echo "$url" | sed -E "s#@[^/]*/.*#@host.docker.internal:$lag/$db#")" \
  -e CARDS_HOME=on -e CARDS_HUB=on -e CARDS_SPORTS=on -e CARDS_GAMES=on -e CARDS_EPISODES=on -e CARDS_PAGE=on -e CARDS_WARM=off -e WHAT_IFS=off \
  node:24-bookworm bash -c 'mkdir -p /app && tar -xzf /release.tgz -C /app && cd /app && exec node server.js' >/dev/null
for _ in $(seq 600); do [ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/api/me")" = 401 ] && break; sleep 0.3; done
MSYS_NO_PATHCONV=1 node - "$url" "$db" "http://127.0.0.1:$port" "$path" "$who" "$times" "$(val BETTER_AUTH_SECRET)" <<'JS'
const crypto = require("crypto");
const { Client } = require("pg");
const [, , url, db, base, path, who, times, secret] = process.argv;
(async () => {
  const u = new URL(url);
  u.pathname = `/${db}`;
  const c = new Client({ connectionString: u.toString() });
  await c.connect();
  const q = async (s, p) => (await c.query(s, p)).rows;
  const [{ couch_id: couch }] = await q("SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1");
  const people = await q("SELECT user_id AS id FROM couch_members WHERE couch_id = $1 ORDER BY joined_at", [couch]);
  for (const n of who.split(",").map(Number)) {
    const token = crypto.randomBytes(24).toString("base64url");
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, people[n - 1].id]);
    const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", secret).update(token).digest("base64")}`)}`;
    const took = [];
    let bytes = 0;
    for (let i = 0; i <= Number(times); i++) {
      const t = performance.now();
      const r = await fetch(base + path.replace("{couch}", couch), { headers: { cookie } });
      bytes = (await r.text()).length;
      took.push(performance.now() - t);
      if (r.status !== 200) console.log(`  answered ${r.status}`);
      await new Promise((x) => setTimeout(x, 400));
    }
    const rest = took.slice(1).sort((a, b) => a - b);
    console.log(`P${n}: first ${Math.round(took[0])} ms, then ${Math.round(rest[Math.floor(rest.length / 2)])} ms in the middle, ${Math.round(rest.at(-1))} at the most; ${bytes} bytes`);
  }
  await c.end();
})().catch((e) => { console.error(e); process.exit(1); });
JS
