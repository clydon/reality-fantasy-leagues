// How long a page takes on one release and on the next, page by page (docs/PLAN-speed.md): a phone that has kept nothing opens each, on local copies of
// production's backup, as the person on its biggest couch who plays the most.
//
//   node scripts/dev-test/page-speed.js time --db=restore_<a>,restore_<b> --port=<a>,<b> --out=<a.json>,<b.json> [--times=6] [--only=home,tonight,games]
//   node scripts/dev-test/page-speed.js compare --a=<file> --b=<file> [--more=0.1]
//
// Both releases' packages up at once, each on a copy of its own: docker run node:24-bookworm --cpus=0.5, its database reached through first-looks.js lag
// (16 ms a trip), the way the live one is. They take turns, a visit each, so whatever else the PC is doing falls on both. Each page is opened once first,
// unmeasured (the server's own first look at it), then --times times, each on a new phone. For each: `in`, from the address to the page as it stays: every
// read answered, nothing on it still loading, its words the same for 1.2 s after; `reads`, how many there were; `longest`, the slowest. Medians.
// `compare` says each side by side, and exits 1 where b is more than --more slower than a and by more than a tenth of a second.
//
// Reads only, but for a session and what a look settles; restore_ databases on this machine only. Prints pages by what they are, never whose.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const { Client } = require("pg");
const [mode] = process.argv.slice(2);
const arg = (k, d) => (process.argv.slice(3).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const SEASON = "JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'";

function compare() {
  const [a, b] = ["a", "b"].map((k) => JSON.parse(fs.readFileSync(arg(k), "utf8")));
  const more = Number(arg("more", "0.1"));
  let bad = 0;
  for (const k of Object.keys(b)) {
    if (!a[k]) {
      console.log(`${k}: only in b, ${b[k].in} ms`);
      continue;
    }
    const over = b[k].in > a[k].in * (1 + more) && b[k].in - a[k].in > 100;
    if (over) bad++;
    console.log(`${over ? "SLOWER" : "ok    "} ${k}: ${a[k].in} to ${b[k].in} ms (${a[k].reads} to ${b[k].reads} reads, the longest ${a[k].longest} to ${b[k].longest})`);
  }
  process.exit(bad ? 1 : 0);
}

/** One release: its copy, somebody signed in on it, and the pages to open. */
async function sideOf(db, port) {
  const url = new URL(process.env.AUTH_DATABASE_URL);
  if (!/^restore_\w+$/.test(db) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
  url.pathname = `/${db}`;
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const one = async (q, p) => (await c.query(q, p)).rows[0];
  const { couch_id: couch } = await one("SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1");
  const { id: user } = await one("SELECT cm.user_id AS id FROM couch_members cm JOIN league_memberships m ON m.user_id = cm.user_id WHERE cm.couch_id = $1 GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1", [couch]);
  const token = crypto.randomBytes(24).toString("base64url");
  await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, user]);
  const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
  // The show they play the most on, its game with the most in it, and a sport's game they play on.
  const show = await one(`SELECT ss.id, count(*) AS n FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL ${SEASON} WHERE m.user_id = $1 AND s.kind <> 'sport' GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 1`, [user]);
  const game = await one(`SELECT l.id FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL ${SEASON} WHERE m.user_id = $1 AND ss.id = $2 ORDER BY pg_column_size(l.state) DESC, 1 LIMIT 1`, [user, show.id]);
  const sport = await one(`SELECT e.league, e.event_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL ${SEASON} JOIN season_events e ON e.season_id = ss.id WHERE m.user_id = $1 AND s.kind = 'sport' AND e.starts_at < now() ORDER BY e.starts_at DESC, 2 LIMIT 1`, [user]);
  return {
    c,
    token,
    value,
    base: `http://localhost:${port}`,
    out: {},
    pages: {
      home: "/home",
      tonight: `/show/${show.id}/tonight`,
      games: `/show/${show.id}/games`,
      game: `/show/${show.id}/game/${game.id}`,
      "the Games page": "/games",
      ...(sport ? { matchup: `/league/${sport.league}/game/${sport.event_id}`, schedule: `/league/${sport.league}/schedule` } : {}),
    },
  };
}

/** One page opened on a phone that has kept nothing. */
async function visit(open, side, name) {
  const to = side.pages[name];
  const phone = await open({ width: 390, height: 844, motion: "reduce", front: true });
  const p = phone.page;
  try {
    await p.context().addCookies([{ name: "better-auth.session_token", value: side.value, url: side.base }]);
    const reads = new Map();
    p.on("request", (r) => r.url().includes("/api/") && reads.set(r, { from: Date.now(), ms: null }));
    const ended = (r) => reads.has(r) && (reads.get(r).ms = Date.now() - reads.get(r).from);
    p.on("requestfinished", ended);
    p.on("requestfailed", ended);
    const t = Date.now();
    await p.goto(side.base + to, { waitUntil: "commit" });
    let was = "";
    let since = null;
    for (const end = t + 40_000; Date.now() < end; await p.waitForTimeout(60)) {
      const now = Date.now();
      const at = await p.evaluate(() => `${document.querySelectorAll('[aria-busy="true"], [data-loading], .animate-pulse').length}|${document.body.innerText}`).catch(() => "");
      const still = at === was && at.startsWith("0|") && at.length > 60 && [...reads.values()].every((x) => x.ms !== null);
      if (!still) since = null;
      else if (since === null) since = now;
      else if (now - since > 1200) break;
      was = at;
    }
    // A page nobody's signed in to is very quick (2026-12-23: another session's server answered on the same port, and five of those read as a win).
    if (!new URL(p.url()).pathname.startsWith(to.split("?")[0])) throw new Error(`${name} went to ${new URL(p.url()).pathname}: not signed in there, or not this server`);
    const all = [...reads.values()].map((x) => x.ms ?? 40_000);
    return { in: (since ?? Date.now()) - t, reads: all.length, longest: Math.max(0, ...all) };
  } finally {
    await phone.close();
  }
}

async function time() {
  const [dbs, ports, outs] = ["db", "port", "out"].map((k) => arg(k, "").split(","));
  const { open } = require("./browser");
  const sides = [];
  for (const [i, db] of dbs.entries()) sides.push(await sideOf(db, ports[i]));
  try {
    const only = arg("only", "").split(",").filter(Boolean);
    for (const name of Object.keys(sides[0].pages).filter((n) => !only.length || only.includes(n))) {
      const took = sides.map(() => []);
      const order = sides.map((_, k) => k);
      for (let i = 0; i <= Number(arg("times", "6")); i++)
        // The one that goes first changes each time.
        for (const k of i % 2 ? [...order].reverse() : order) {
          const x = await visit(open, sides[k], name);
          if (i) took[k].push(x);
        }
      for (const [k, side] of sides.entries()) side.out[name] = { in: median(took[k].map((x) => x.in)), reads: median(took[k].map((x) => x.reads)), longest: median(took[k].map((x) => x.longest)), all: took[k].map((x) => x.in) };
      console.log(`${name}: ${sides.map((x) => `${x.out[name].in} ms (${x.out[name].all.join(" ")})`).join("  |  ")}`);
    }
  } finally {
    for (const side of sides) {
      await side.c.query("DELETE FROM session WHERE token = $1", [side.token]);
      await side.c.end();
    }
  }
  for (const [k, side] of sides.entries()) fs.writeFileSync(outs[k], JSON.stringify(side.out, null, 1));
  process.exit(0);
}

if (mode === "compare") compare();
else if (mode === "time")
  time().catch((e) => {
    console.error(e);
    process.exit(1);
  });
else throw new Error("time or compare");
