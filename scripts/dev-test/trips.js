// A page's reads as trips to the database in a row, which is most of what it costs on the live server (docs/PLAN-speed.md): one route's handler, run in this
// process on a local copy of production's backup, each query made to wait --rtt ms first (16, as live's do), as the person on its biggest couch who plays the
// most. Says each wave (the queries that ran while an earlier one was still out), who asked for it, and how long it took; then what was only being worked out
// here between them. profile-home.js does the same for Home alone on a fixture, with a comparison of its answer; this is any read, on a real couch's games.
//
//   node scripts/dev-test/trips.js --db=restore_<name> [--path=/api/me/home] [--rtt=16] [--runs=3] [--long=60] [--answer=<file>]
//     --path     a read's address (/api/me/home, /api/me/sports/mine, /api/couches/COUCH/hub: COUCH is their couch, SEASON the show they play
//                the most on, GAME its biggest game; or a screen's, /api/screen?p=...)
//     --by=games  their couch: the one with the most games, not the one with the most people
//     --post     a write instead: its body, or several with | between, sent in turn each run (--post='{...,"side":"TEAM"}|{...,"side":null}': a call made, then
//                taken back). EVENT and TEAM are the next game to start in --league that their couch plays on, and its home team
//     --port     the database's, where a proxy that waits is in front of it (first-looks.js lag: 16 ms a trip; then --rtt=0), which holds each
//                connection as long as live's are held: ten at most (pool.ts), so many queries at once wait their turn, as --rtt's don't
//     --cold     each run after a quiet spell: every connection closed first (pool.ts closes one after four quiet minutes)
//     --long     each statement's words, cut to this many letters
//     --answer   writes the last run's answer there, to compare before a change and after (the same copy, a minute apart: clocks in it move)
//
// The first run is the cards' being made, and isn't counted. A restore_ copy on this machine only, with pushes, the AI keys and outside services blank; it
// writes what a look writes and a session, taken out after. Prints files, statements and times: nobody's names or answers.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const RTT = Number(opt("rtt", "16"));
const LONG = Number(opt("long", "60"));
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(opt("db", "")) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${opt("db")}`;
if (opt("port")) url.port = opt("port");
const COLD = process.argv.includes("--cold");
const { pool, get, send, cookieOf } = require("./route-here").on(url.toString());

let log = null;
/** Where in src/ or db/ a query was asked for: the nearest frames of the app's own, but the pool's. */
const callers = (stack) =>
  stack
    .split("\n")
    .filter((l) => /[\\/](src[\\/](lib|app)|db)[\\/]/.test(l) && !/[\\/](pool|request-once|api-route)\.ts/.test(l))
    .slice(0, 2)
    .map((l) => l.replace(/^.*[\\/](src[\\/](lib|app)|db)[\\/]/, "").replace(/:\d+\)?$/, "").replace(/^server[\\/]/, ""))
    .join(" < ");
function patch(owner, own) {
  const query = owner.query.bind(owner);
  owner.query = (config, values, cb) => {
    if (!log || typeof cb === "function" || typeof values === "function" || typeof config?.submit === "function") return query(config, values, cb);
    const rec = { text: (typeof config === "string" ? config : config.text).replace(/\s+/g, " ").trim(), from: callers(new Error().stack), start: performance.now(), end: null, own };
    log.push(rec);
    return (RTT ? new Promise((r) => setTimeout(r, RTT)) : Promise.resolve()).then(() => query(config, values)).finally(() => (rec.end = performance.now()));
  };
}

async function main() {
  const one = async (q, p) => (await pool.query(q, p)).rows[0];
  const { couch_id: couch } = await one(
    opt("by") === "games" ? "SELECT couch_id FROM leagues WHERE deleted_at IS NULL AND couch_id IS NOT NULL GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1" : "SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1"
  );
  const { id: user } = await one("SELECT cm.user_id AS id FROM couch_members cm JOIN league_memberships m ON m.user_id = cm.user_id WHERE cm.couch_id = $1 GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1", [couch]);
  const token = crypto.randomBytes(24).toString("base64url");
  await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, user]);
  try {
    // The show they play the most on, and its biggest game (as page-speed.js picks them).
    const season = await one(
      `SELECT ss.id, (array_agg(l.id ORDER BY pg_column_size(l.state) DESC, l.id))[1] AS game FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
         JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
        WHERE m.user_id = $1 AND s.kind <> 'sport' GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1`,
      [user]
    );
    const at = opt("path", "/api/me/home").replaceAll("COUCH", couch).replaceAll("SEASON", season?.id ?? "").replaceAll("GAME", season?.game ?? "");
    // A screen's call (/api/screen?p=...&p=...): each part once by itself first, since several modules loading at once under jiti trip over each other.
    for (const p of new URL(at, "http://localhost").searchParams.getAll("p")) await get(p, cookieOf(token));
    const next = opt("post") && (await one(
      `SELECT e.event_id AS event, e.teams->1->>'id' AS team FROM season_events e JOIN show_seasons ss ON ss.id = e.season_id JOIN shows s ON s.id = ss.show_id
        WHERE e.league = $2 AND e.starts_at > now() + interval '1 hour' AND EXISTS (SELECT 1 FROM leagues l WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text)
        ORDER BY e.starts_at, 1 LIMIT 1`,
      [couch, opt("league", "football/nfl")]
    ));
    const bodies = opt("post") ? opt("post").replaceAll("EVENT", next.event).replaceAll("TEAM", next.team).split("|").map((b) => JSON.parse(b)) : [null];
    const ask = (body) => (body ? send("POST", at, cookieOf(token), body) : get(`${at}${at.includes("?") ? "&" : "?"}tz=America%2FNew_York`, cookieOf(token)));
    const call = async () => { for (const b of bodies) await ask(b); };
    patch(pool);
    const connect = pool.connect.bind(pool);
    pool.connect = async (cb) => {
      if (cb) return connect(cb); // the pool's own, for its query
      const c = await connect();
      if (!c.__trips) patch(c, true);
      c.__trips = true;
      return c;
    };
    await call();
    await call();
    for (let i = 1, runs = Number(opt("runs", "3")) * bodies.length; i <= runs; i++) {
      if (COLD) while (pool.idleCount) await Promise.all([...Array(pool.idleCount)].map(() => pool.connect())).then((cs) => cs.forEach((c) => c.release(true)));
      log = [];
      const cpu = process.cpuUsage();
      const t0 = performance.now();
      const res = await ask(bodies[(i - 1) % bodies.length]);
      const took = performance.now() - t0;
      const { user: busy } = process.cpuUsage(cpu);
      const recs = log.sort((a, b) => a.start - b.start);
      log = null;
      const answer = await res.text();
      const waves = [];
      let out = -Infinity;
      for (const r of recs) {
        r.end ??= t0 + took;
        if (r.start >= out) waves.push([]);
        waves.at(-1).push(r);
        out = Math.max(out, r.end);
      }
      console.log(`${opt("path", "/api/me/home").slice(0, 60)}: ${res.status}, ${Math.round(took)} ms, ${recs.length} queries in ${waves.length} waves, ${Math.round(busy / 1000)} ms of work here, ${Math.round(answer.length / 1024)} KB`);
      if (i <= runs - bodies.length) continue;
      if (opt("answer")) fs.writeFileSync(opt("answer"), JSON.stringify(JSON.parse(answer), null, 1));
      // What each wave waited on, last to finish first said: the chain is what to shorten.
      let was = t0;
      for (const [n, w] of waves.entries()) {
        const end = Math.max(...w.map((r) => r.end));
        console.log(`\n${n + 1}. at ${Math.round(w[0].start - t0)} ms (${Math.round(w[0].start - was)} here first), ${Math.round(end - w[0].start)} ms, ${w.length} queries`);
        for (const r of w) console.log(`   ${String(Math.round(r.start - t0)).padStart(5)}-${String(Math.round(r.end - t0)).padEnd(5)} ${r.own ? "tx " : ""}${r.from}\n                 ${r.text.slice(0, LONG)}`);
        was = end;
      }
      console.log(`\n${Math.round(t0 + took - was)} ms here after the last`);
    }
  } finally {
    await pool.query("DELETE FROM session WHERE token = $1", [token]);
  }
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
