// Everybody's first Home after a release, timed (2026-12-23: the user's took 10.6 s after release 5, the warm-up long done). On a copy, with a
// release's package beside it: what each person's phone asks for first, one person after another, and how long each waited.
//
//   node scripts/dev-test/first-looks.js moved --db=restore_<name>
//       the hours before a release: every season and game has moved since anybody looked (their versions up by one: finals, a night's results), so no
//       kept card holds; and everybody with a seat has been here today, where the backup doesn't say
//   node scripts/dev-test/first-looks.js lag [--port=5462] [--to=5442] [--ms=16] [--open=16000: each connection takes that long to open]
//       the way to a database 16 ms off, as production's is: point the package's AUTH_DATABASE_URL at this port. Runs till stopped
//   node scripts/dev-test/first-looks.js look --db=restore_<name> --base=http://127.0.0.1:3150 [--days=8] [--out=<file>]
//       each person seen in the last --days (of the copy's own latest look), by number, the latest first: the first call their Home makes and the
//       one beside it, in ms; then again, for what a second look costs. Compare a package with this on and one without, each on its own copy
//   node scripts/dev-test/first-looks.js on --db=restore_<name> [--league=football/nfl]        a game put on now: the next to come on the season most games are on
//   node scripts/dev-test/first-looks.js tab --db=restore_<name> --base=... [--league=football/nfl] [--times=3]      a sport's Games tab's results opened,
//       by whoever plays the most there, that many times five seconds apart, in ms
//   node scripts/dev-test/first-looks.js sums --db=restore_<name> --out=<file>
//       every table's rows and a sum of them, to compare before and after the server's own looks: nothing of anybody's may have moved but what a
//       look at a game does
//
// The package run as the live one is: docker run node:24-bookworm --cpus=0.31 (its core is 3.2 times slower than this PC's), -e CARDS_*=on as live,
// -e CARDS_WARM=on, -e WHAT_IFS=quiet, --dns 127.0.0.1 so nothing outside is reached. `docker logs` says `warmed after the start` and `first looks made
// ahead`: look only once both are there. It writes on the copy (sessions, versions), so it refuses any database but a throwaway one, `restore_*`, and
// prints counts and times alone.
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const net = require("net");
const { Client } = require("pg");

const [cmd] = process.argv.slice(2);
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;

function lag() {
  const ms = Number(opt("ms", "16"));
  const to = Number(opt("to", "5442"));
  const open = Number(opt("open", "0"));
  // What the database answers comes `ms` later, in order; what's asked goes at once: a trip there and back costs `ms`.
  net
    .createServer((a) => {
      const b = net.connect(to, "127.0.0.1");
      const from = Date.now();
      a.setNoDelay(true);
      b.setNoDelay(true);
      a.on("data", (d) => b.write(d));
      b.on("data", (d) => setTimeout(() => a.writable && a.write(d), Math.max(ms, open - (Date.now() - from))));
      const shut = () => setTimeout(() => (a.destroy(), b.destroy()), ms * 2);
      for (const s of [a, b]) s.on("error", shut), s.on("close", shut);
    })
    .listen(Number(opt("port", "5462")), () => console.log(`a database ${ms} ms off`));
}

async function connect() {
  const url = new URL(process.env.AUTH_DATABASE_URL);
  if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("a database on this machine only");
  const db = opt("db", "");
  if (!/^restore_\w+$/.test(db)) throw new Error("--db must be a throwaway copy (restore_<name>)");
  url.pathname = `/${db}`;
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  return c;
}

async function moved(db) {
  const a = await db.query("UPDATE season_versions SET v = v + 1");
  const b = await db.query("UPDATE league_versions SET v = v + 1");
  // (A backup brings neither the cards kept nor when anybody was last here.)
  const c = await db.query('INSERT INTO user_last_seen (user_id, last_seen_at) SELECT DISTINCT m.user_id, now() FROM league_memberships m WHERE m.user_id IS NOT NULL ON CONFLICT DO NOTHING');
  console.log(`${a.rowCount} seasons and ${b.rowCount} games moved on${c.rowCount ? `; ${c.rowCount} people said to have been here` : ""}`);
}

async function look(db) {
  const base = opt("base", "http://127.0.0.1:3150");
  const { rows } = await db.query(
    `SELECT s.user_id AS id, (SELECT us.hub_couch::text FROM user_settings us WHERE us.user_id = s.user_id) AS hub,
            (SELECT cm.couch_id::text FROM couch_members cm JOIN couches c ON c.id = cm.couch_id AND c.deleted_at IS NULL WHERE cm.user_id = s.user_id
              ORDER BY (SELECT count(*) FROM leagues l WHERE l.couch_id = c.id AND l.deleted_at IS NULL) DESC, c.id LIMIT 1) AS couch
       FROM user_last_seen s WHERE s.last_seen_at > (SELECT max(last_seen_at) FROM user_last_seen) - make_interval(days => $1) ORDER BY s.last_seen_at DESC`,
    [Number(opt("days", "8"))]
  );
  const tokens = [];
  const said = [];
  try {
    for (const [i, p] of rows.entries()) {
      const token = crypto.randomBytes(24).toString("base64url");
      await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 days', now(), now())`, [crypto.randomUUID(), token, p.id]);
      tokens.push(token);
      const sig = crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64");
      const headers = { cookie: `better-auth.session_token=${encodeURIComponent(`${token}.${sig}`)}` };
      const c = p.hub ?? p.couch;
      const ask = async (parts) => {
        const t = Date.now();
        const res = await fetch(`${base}/api/screen?${parts.map((x) => `p=${encodeURIComponent(x)}`).join("&")}`, { headers });
        const body = await res.json();
        const bad = (body.parts ?? []).filter(([, s]) => s >= 400).map(([path, s]) => `${s} ${path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "<id>").split("?")[0]}`);
        return { ms: Date.now() - t, bad: res.status === 200 ? bad : [String(res.status)] };
      };
      const home = [`/api/me/home?first=${c ?? 1}`, ...(c ? [`/api/couches/${c}/hub`, `/api/couches/${c}/now`] : []), "/api/sports/mine"];
      const beside = [...(c ? [`/api/sports/couch?couch=${c}`] : []), "/api/sports/held", "/api/me/profile", "/api/sports/recordings"];
      const one = [await ask(home), await ask(beside)];
      const two = [await ask(home), await ask(beside)];
      const { rows: n } = await db.query("SELECT count(*)::int AS n FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL WHERE m.user_id = $1", [p.id]);
      const line = { person: i + 1, games: n[0].n, first: one[0].ms, beside: one[1].ms, again: two[0].ms, besideAgain: two[1].ms, bad: [...one, ...two].flatMap((x) => x.bad) };
      said.push(line);
      console.log(`person ${line.person} (${line.games} games): first Home ${line.first} ms, beside it ${line.beside}; again ${line.again}, ${line.besideAgain}${line.bad.length ? `  BAD ${line.bad.join(", ")}` : ""}`);
    }
  } finally {
    await db.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
  }
  if (opt("out")) fs.writeFileSync(opt("out"), JSON.stringify(said, null, 1));
}

/** An evening's kickoff, as the rows have it. (With nothing outside reached there are no lines to read: what's timed is the making.) */
async function on(db) {
  const league = opt("league", "football/nfl");
  const { rows } = await db.query(
    `SELECT f.provider, f.event_id FROM sports_events f JOIN season_events x USING (provider, league, event_id) JOIN show_seasons ss ON ss.id = x.season_id JOIN shows s ON s.id = ss.show_id WHERE f.league = $1 AND f.state = 'pre'
      ORDER BY (SELECT count(*) FROM leagues l WHERE l.deleted_at IS NULL AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text) DESC, f.starts_at LIMIT 1`,
    [league]
  );
  if (!rows[0]) throw new Error("no game to come");
  const key = [rows[0].provider, league, rows[0].event_id];
  await db.query("UPDATE sports_events SET state = 'in', starts_at = now() - interval '20 minutes' WHERE provider = $1 AND league = $2 AND event_id = $3", key);
  await db.query("UPDATE season_events SET starts_at = now() - interval '20 minutes' WHERE provider = $1 AND league = $2 AND event_id = $3", key);
  console.log("a game on");
}

async function tab(db) {
  const base = opt("base", "http://127.0.0.1:3150");
  const league = opt("league", "football/nfl");
  const { rows } = await db.query(
    "SELECT m.user_id AS id, count(*)::int AS n FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL JOIN shows s ON s.slug = l.settings->>'showId' WHERE s.sports_league LIKE '%:' || $1 AND m.user_id IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 1",
    [league]
  );
  const token = crypto.randomBytes(24).toString("base64url");
  await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 days', now(), now())`, [crypto.randomUUID(), token, rows[0].id]);
  try {
    const headers = { cookie: `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}` };
    const said = [];
    for (let i = 0; i < Number(opt("times", "3")); i++) {
      if (i) await new Promise((r) => setTimeout(r, 5000));
      const t = Date.now();
      const res = await fetch(`${base}/api/sports/results?league=${encodeURIComponent(league)}`, { headers });
      await res.text();
      said.push(`${Date.now() - t} ms${res.status === 200 ? "" : ` (${res.status})`}`);
    }
    console.log(`the Games tab's results, ${rows[0].n} games: ${said.join(", ")}`);
  } finally {
    await db.query("DELETE FROM session WHERE token = $1", [token]);
  }
}

async function sums(db) {
  const { rows } = await db.query("SELECT quote_ident(tablename) AS t FROM pg_tables WHERE schemaname = 'public' ORDER BY 1");
  const out = {};
  for (const { t } of rows) out[t] = Object.values((await db.query(`SELECT count(*)::text || ' ' || COALESCE(sum(('x' || substr(md5(x::text), 1, 12))::bit(48)::bigint), 0)::text AS s FROM ${t} x`)).rows[0])[0];
  fs.writeFileSync(opt("out", "sums.json"), JSON.stringify(out, null, 1));
  console.log(`${rows.length} tables`);
}

(async () => {
  if (cmd === "lag") return lag();
  const run = { moved, look, on, tab, sums }[cmd];
  if (!run) throw new Error("moved, lag, look, on, tab or sums");
  const db = await connect();
  try {
    await run(db);
  } finally {
    await db.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
