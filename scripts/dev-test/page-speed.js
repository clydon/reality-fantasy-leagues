// How long a page takes on one release and on the next, page by page (docs/PLAN-speed.md): a phone that has kept nothing opens each, on a local copy of
// production's backup, as the person on its biggest couch who plays the most.
//
//   node scripts/dev-test/page-speed.js time --db=restore_<name> --port=<port> --out=<file> [--times=5] [--only=home,tonight,games,game,matchup,reveal]
//   node scripts/dev-test/page-speed.js compare --a=<file> --b=<file> [--more=0.1]
//
// Run `time` on each release's package, one at a time, beside nothing else: docker run node:24-bookworm --cpus=0.5, its database reached through
// first-looks.js lag (16 ms a trip), the way the live one is. Each page is opened once first, unmeasured (the server's own first look at it), then
// --times times, each on a new phone. For each: `in`, from the address to the last of the reads it started answered and the page still; `reads`, how
// many there were; `longest`, the slowest. Medians. `compare` says each side by side, and exits 1 where b is more than --more slower than a and by more
// than a tenth of a second.
//
// Reads only, but for a session and what a look settles; a restore_ database on this machine only. Prints pages by what they are, never whose.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const { Client } = require("pg");
const [mode] = process.argv.slice(2);
const arg = (k, d) => (process.argv.slice(3).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

function compare() {
  const [a, b] = ["a", "b"].map((k) => JSON.parse(fs.readFileSync(arg(k), "utf8")));
  const more = Number(arg("more", "0.1"));
  let bad = 0;
  for (const k of Object.keys(b)) {
    if (!a[k]) { console.log(`${k}: only in b, ${b[k].in} ms`); continue; }
    const over = b[k].in > a[k].in * (1 + more) && b[k].in - a[k].in > 100;
    if (over) bad++;
    console.log(`${over ? "SLOWER" : "ok    "} ${k}: ${a[k].in} to ${b[k].in} ms (${a[k].reads} to ${b[k].reads} reads, the longest ${a[k].longest} to ${b[k].longest})`);
  }
  process.exit(bad ? 1 : 0);
}

async function time() {
  const db = arg("db", "");
  const url = new URL(process.env.AUTH_DATABASE_URL);
  if (!/^restore_\w+$/.test(db) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
  url.pathname = `/${db}`;
  process.env.BASE = `http://localhost:${arg("port", "3150")}`;
  const { open, BASE } = require("./browser");
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const one = async (s, p) => (await c.query(s, p)).rows[0];
  const { couch_id: couch } = await one("SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1");
  const { id: user } = await one("SELECT cm.user_id AS id FROM couch_members cm JOIN league_memberships m ON m.user_id = cm.user_id WHERE cm.couch_id = $1 GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1", [couch]);
  const token = crypto.randomBytes(24).toString("base64url");
  await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, user]);
  const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
  const out = {};
  try {
    // The show they play the most on, its game with the most in it, and a sport's game they play on.
    const show = await one(
      `SELECT ss.id, count(*) AS n FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL JOIN shows s ON s.slug = l.settings->>'showId' AND s.kind <> 'sport'
         JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE m.user_id = $1 GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 1`, [user]);
    const game = await one(
      `SELECT l.id FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
        WHERE m.user_id = $1 AND ss.id = $2 ORDER BY pg_column_size(l.state) DESC, 1 LIMIT 1`, [user, show.id]);
    const sport = await one(
      `SELECT e.league, e.event_id FROM season_events e JOIN show_seasons ss ON ss.id = e.season_id JOIN shows s ON s.id = ss.show_id JOIN leagues l ON l.settings->>'showId' = s.slug AND l.deleted_at IS NULL
         JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $1 WHERE e.starts_at < now() ORDER BY e.starts_at DESC, 2 LIMIT 1`, [user]).catch(() => null);
    const pages = {
      home: "/home",
      tonight: `/show/${show.id}/tonight`,
      games: `/show/${show.id}/games`,
      game: `/show/${show.id}/game/${game.id}`,
      "the Games page": "/games",
      ...(sport ? { matchup: `/league/${sport.league}/game/${sport.event_id}`, schedule: `/league/${sport.league}/schedule` } : {}),
    };
    const only = arg("only", "").split(",").filter(Boolean);
    for (const [name, to] of Object.entries(pages)) {
      if (only.length && !only.includes(name)) continue;
      const took = [];
      for (let i = 0; i <= Number(arg("times", "5")); i++) {
        const phone = await open({ width: 390, height: 844, motion: "reduce", front: true });
        const p = phone.page;
        await p.context().addCookies([{ name: "better-auth.session_token", value, url: BASE }]);
        const reads = new Map();
        let last = 0;
        p.on("request", (r) => r.url().includes("/api/") && reads.set(r, { from: Date.now(), ms: null }));
        const ended = (r) => reads.has(r) && ((last = Date.now()), (reads.get(r).ms = Date.now() - reads.get(r).from));
        p.on("requestfinished", ended);
        p.on("requestfailed", ended);
        const t = Date.now();
        await p.goto(BASE + to, { waitUntil: "load" });
        // Still: nothing asked for a second and nothing on its way.
        for (const end = Date.now() + 40_000; Date.now() < end; await p.waitForTimeout(100)) if (last && Date.now() - last > 1000 && [...reads.values()].every((x) => x.ms !== null)) break;
        const all = [...reads.values()].map((x) => x.ms ?? 40_000);
        if (i) took.push({ in: last - t, reads: all.length, longest: Math.max(0, ...all) });
        await phone.close();
      }
      out[name] = { in: median(took.map((x) => x.in)), reads: median(took.map((x) => x.reads)), longest: median(took.map((x) => x.longest)), all: took.map((x) => x.in) };
      console.log(`${name}: ${out[name].in} ms, ${out[name].reads} reads, the longest ${out[name].longest} (${out[name].all.join(", ")})`);
    }
  } finally {
    await c.query("DELETE FROM session WHERE token = $1", [token]);
    await c.end();
  }
  fs.writeFileSync(arg("out", "page-speed.json"), JSON.stringify(out, null, 1));
  process.exit(0);
}

if (mode === "compare") compare();
else if (mode === "time") time().catch((e) => { console.error(e); process.exit(1); });
else throw new Error("time or compare");
