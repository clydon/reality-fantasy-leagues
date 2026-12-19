// The first looks after a release (docs/PLAN-settle-once.md step 3, "The first look after a release"): production's at 10:09 PM on
// 2026-12-18 had four requests making the same 29 Home cards side by side, three the hub's 39 and three the sports results' 16, a minute
// on the micro, the phone giving up on some and asking again. This puts a copy of production in that state and asks what a phone asks.
//
//   node scripts/dev-test/cards-cold-start.js stale --db=restore_cards_<name> [--except=<user id>] [--bump=engine|format]
//       the release: every kept card and kept mark made by another engine ('zt-before-release'), as a release whose engine hash moved
//       leaves them; with --bump=format, of the format before (CARDS_FORMAT less one), as a release that bumps it leaves them (its engine
//       moves too: both); --except leaves one account's seats' cards and marks as they are (the `during` check's)
//   node scripts/dev-test/cards-cold-start.js looks --db=restore_cards_<name> --port=3031 --inspect=9331 [--user=<id>|most] [--waves=2]
//       [--gap=1500] [--log=<the server's log file>]
//       the account's first view all at once: Home, the hub (each couch of theirs), each show's screen call (each season they have a
//       game on: its space, games?running=1, episodes, moment-votes and waivers in one /api/screen) and sports results (each sports
//       league they play), sent again --gap ms after the first (the phone asking again: --waves in all, none waiting for another). Says
//       each answer's wall time, the whole's, and the server's CPU across it (its inspector); with --log (a server run with
//       CARDS_LOG_MAKINGS=1), each card's makings in it: any card made more than once is named by game, seat and mark.
//   node scripts/dev-test/cards-cold-start.js during --db=restore_cards_<name> --port=3031 --user=<id> [--every=2500] [--log=<file>]
//       [--count=<n>]
//       while the server's warm-up runs (just started on a copy made stale by `stale --except=<id>`): the account's Home, all its cards
//       kept, asked every --every ms until the server logs its `[cards] warmed` line (or --count times: a server with the warm-up off,
//       the same looks for comparison, the first after a start paying for loading the routes), then as many times again: each one's wall
//       time, so a look during the warm-up is compared with the same look after it.
//
// Needs a production build on the copy (cpu-cost.js's header says how; to hold it to one core on Windows, PowerShell's
// `(Start-Process node -PassThru ...).ProcessorAffinity = 1`), with pushes, the AI keys and the outside services blank (VAPID_PRIVATE_KEY,
// ANTHROPIC_API_KEY, LLM_BROWSER_API_URL, LLM_BROWSER_API_KEY empty; NODE_USE_ENV_PROXY=1 with HTTPS_PROXY and HTTP_PROXY a dead loopback
// port, NO_PROXY=localhost,127.0.0.1, so ESPN and every other outside call fails at once, alike for every build). It writes real people's
// rows on the copy (the kept cards' engine, a session each), so it refuses any database but a throwaway copy made for the run
// (restore_cards_<name>, CLAUDE.md's exception), before it connects (tests/cards.test.js checks it). A one-off for such copies, with no
// up/down of its own: the copy is dropped after. Only counts, times, game ids, seats and marks are printed, never a value.
// The warm-up runs on production alone by itself (cards-warm-start.ts warmsHere): `during`'s server (and `looks`' when the warm-up is
// what's measured) needs CARDS_WARM=on, and the others nothing (off on a local database).
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const { Client } = require("pg");

const [cmd] = process.argv.slice(2);
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("cards-cold-start.js runs on a database on this machine only");
const dbName = opt("db", "");
if (!/^restore_cards_\w+$/.test(dbName)) throw new Error("--db must be a throwaway copy made for this run (restore_cards_<name>)");
url.pathname = `/${dbName}`;
const BEFORE = "zt-before-release";

async function connect() {
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  return db;
}

/** A session for the account, as the browser's cookie; `done` deletes it. */
async function signIn(db, id) {
  const token = crypto.randomBytes(24).toString("base64url");
  await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, id]);
  const sig = crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64");
  return { cookie: `better-auth.session_token=${encodeURIComponent(`${token}.${sig}`)}`, done: () => db.query("DELETE FROM session WHERE token = $1", [token]) };
}

/** The account named, or with `most` the one with the most seats in games not deleted. */
async function userOf(db) {
  const u = opt("user", "most");
  if (u !== "most") return u;
  const { rows } = await db.query("SELECT m.user_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL GROUP BY m.user_id ORDER BY count(*) DESC, m.user_id LIMIT 1");
  return rows[0].user_id;
}

/** The server's CPU so far (ms), through its inspector; `what`, another expression's value. */
async function cpuOf(port, what = "(() => { const c = process.cpuUsage(); return (c.user + c.system) / 1000 })()") {
  const [target] = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => {
    ws.onopen = ok;
    ws.onerror = no;
  });
  const got = new Promise((ok) => (ws.onmessage = (e) => ok(JSON.parse(e.data).result.result.value)));
  ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: what, returnByValue: true } }));
  const ms = await got;
  ws.close();
  return ms;
}

/** The paths of the account's first view (see the header). */
async function firstView(db, user) {
  const { rows: couches } = await db.query("SELECT couch_id FROM couch_members cm JOIN couches c ON c.id = cm.couch_id AND c.deleted_at IS NULL WHERE cm.user_id = $1 ORDER BY couch_id", [user]);
  const { rows: seasons } = await db.query(
    `SELECT DISTINCT ss.id AS season, min(l.couch_id::text) AS couch, bool_or(s.kind = 'sport') AS sport
       FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
       JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE m.user_id = $1 GROUP BY ss.id ORDER BY ss.id`,
    [user]
  );
  // Each sports league they play (as sports/results.ts seasonsIn reads a league: cards-proof.js's).
  const { rows: sports } = await db.query(
    `SELECT DISTINCT regexp_replace(s.sports_league, '^[a-z]+:', '') AS league
       FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
       JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE s.kind = 'sport' AND m.player_id IS NOT NULL AND m.user_id = $1 ORDER BY 1`,
    [user]
  );
  const paths = ["/api/me/home?tz=America%2FNew_York"];
  for (const c of couches) paths.push(`/api/couches/${c.couch_id}/hub`);
  for (const s of seasons) {
    const q = s.couch ? `couch=${s.couch}` : "";
    const parts = [`/api/seasons/${s.season}/space${q ? `?${q}` : ""}`, `/api/seasons/${s.season}/games?running=1${q ? `&${q}` : ""}`, `/api/seasons/${s.season}/episodes${q ? `?${q}` : ""}`, `/api/seasons/${s.season}/moment-votes`, `/api/seasons/${s.season}/waivers`];
    paths.push(`/api/screen?${parts.map((p) => `p=${encodeURIComponent(p)}`).join("&")}`);
  }
  for (const s of sports) paths.push(`/api/sports/results?league=${encodeURIComponent(s.league)}`);
  return paths;
}

/** What each path is, for the printout: its route, its ids left out. */
const named = (p) => p.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "<id>").replace(/\?.*$/, "").replace(/^\/api\/screen$/, "/api/screen (a show)");

/** The makings a server logged (CARDS_LOG_MAKINGS=1) after `from` bytes of its log: each card's count, and each card's with the same
 *  parts (one card made for two screens is made once for each, one after the other: each makes its own part; the same parts twice is
 *  a making done again). */
function makingsIn(file, from) {
  if (!file || !fs.existsSync(file)) return null;
  const text = fs.readFileSync(file).subarray(from).toString("utf8");
  const cards = new Map();
  const same = new Map();
  let background = 0;
  for (const m of text.matchAll(/\[cards\] made game=(\S+) seat=(\S+) mark=(\S+) parts=(\S+)( background)?/g)) {
    const k = `game=${m[1]} seat=${m[2]} mark=${m[3]}`;
    cards.set(k, (cards.get(k) ?? 0) + 1);
    same.set(`${k} parts=${m[4]}`, (same.get(`${k} parts=${m[4]}`) ?? 0) + 1);
    if (m[5]) background++;
  }
  // What each screen's request says it made and joined ([timing] lines: Home's, the hub's, sports results'), for a build without the
  // making log too.
  let said = 0;
  let joined = 0;
  for (const m of text.matchAll(/\[timing\] (\S+).*?(?:\((\d+) cards, |cards\((\d+), )(\d+) made(?:, (\d+) joined)?\)/g)) {
    said += Number(m[4]);
    joined += Number(m[5] ?? 0);
  }
  return { cards, same, background, said, joined };
}

async function stale() {
  const db = await connect();
  try {
    const except = opt("except", null);
    const format = opt("bump", "engine") === "format";
    if (!["engine", "format"].includes(opt("bump", "engine"))) throw new Error("--bump=engine|format");
    // A format bump: each row's format less one (the copy's are all this code's), its engine moved as well.
    const set = `engine = $1${format ? ", format = format - 1" : ""}`;
    const cards = await db.query(
      `UPDATE game_cards c SET ${set} WHERE $2::text IS NULL OR NOT EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = c.league_id AND m.user_id = $2 AND COALESCE(m.player_id, '') = c.seat)`,
      [BEFORE, except]
    );
    const marks = await db.query(`UPDATE season_marks SET ${set} WHERE $2::text IS NULL OR user_id <> $2`, [BEFORE, except]);
    console.log(`[cold-start] the release: ${cards.rowCount} kept cards and ${marks.rowCount} kept marks made by another engine${format ? " and the format before" : ""}${except ? " (one account's left as they were)" : ""}`);
  } finally {
    await db.end();
  }
}

async function looks() {
  const db = await connect();
  const user = await userOf(db);
  const { cookie, done } = await signIn(db, user);
  const port = opt("port", "3031");
  const inspect = opt("inspect", "9331");
  const waves = Number(opt("waves", "2"));
  const gap = Number(opt("gap", "1500"));
  const log = opt("log", null);
  try {
    const paths = await firstView(db, user);
    const from = log && fs.existsSync(log) ? fs.statSync(log).size : 0;
    const cpu0 = await cpuOf(inspect);
    const t0 = performance.now();
    const asks = [];
    for (let w = 0; w < waves; w++) {
      if (w) await new Promise((r) => setTimeout(r, gap));
      for (const p of paths) {
        const at = performance.now();
        asks.push(
          fetch(`http://localhost:${port}${p}`, { headers: { cookie } }).then(async (res) => {
            await res.arrayBuffer();
            return { wave: w + 1, path: named(p), status: res.status, ms: Math.round(performance.now() - at) };
          })
        );
      }
    }
    const answers = await Promise.all(asks);
    const wall = Math.round(performance.now() - t0);
    // The server's log is written as it goes: a moment for the last lines.
    await new Promise((r) => setTimeout(r, 300));
    const cpu = Math.round((await cpuOf(inspect)) - cpu0);
    for (const a of answers) console.log(`[cold-start] wave ${a.wave} ${a.path} ${a.status} ${a.ms} ms`);
    const mem = await cpuOf(inspect, "(() => { const m = process.memoryUsage(); return `${Math.round(m.rss / 1e6)} MB resident, ${Math.round(m.heapUsed / 1e6)} MB of heap` })()");
    console.log(`[cold-start] ${paths.length} reads x ${waves} waves: ${wall} ms from the first sent to the last answered, ${cpu} ms of the server's CPU; the server after: ${mem}`);
    const made = makingsIn(log, from);
    if (made) console.log(`[cold-start] the screens' [timing] lines: ${made.said} cards made, ${made.joined} joined (Home's, the hub's and sports results' lines; a show's reads say none)`);
    if (made && made.cards.size) {
      const all = [...made.cards.values()].reduce((a, b) => a + b, 0);
      const again = [...made.same].filter(([, n]) => n > 1);
      const screens = [...made.cards.values()].filter((n) => n > 1).length;
      console.log(`[cold-start] ${all} makings of ${made.cards.size} cards (${screens} of them made for more than one screen's part, one after the other)${made.background ? `, ${made.background} by the warm-up` : ""}`);
      console.log(`[cold-start] ${again.length ? `made again with the same parts: ${again.length}` : "no card made twice with the same parts"}`);
      for (const [k, n] of again) console.log(`[cold-start]   ${n}x ${k}`);
    }
    if (answers.some((a) => a.status >= 500)) process.exitCode = 1;
  } finally {
    await done();
    await db.end();
  }
}

async function during() {
  const db = await connect();
  const user = opt("user");
  if (!user) throw new Error("--user: the account whose cards `stale --except` left kept");
  const { cookie, done } = await signIn(db, user);
  const port = opt("port", "3031");
  const every = Number(opt("every", "2500"));
  const log = opt("log", null);
  const ask = async () => {
    const at = performance.now();
    const res = await fetch(`http://localhost:${port}/api/me/home?tz=America%2FNew_York`, { headers: { cookie } });
    await res.arrayBuffer();
    return Math.round(performance.now() - at);
  };
  const warmed = () => (log && fs.existsSync(log) ? /\[cards\] warmed after the start/.test(fs.readFileSync(log, "utf8")) : false);
  try {
    const whileWarming = [];
    const count = Number(opt("count", "0"));
    for (let i = 0; count ? i < count : i < 200 && !warmed(); i++) {
      whileWarming.push(await ask());
      await new Promise((r) => setTimeout(r, every));
    }
    const afterwards = [];
    for (let i = 0; i < Math.max(whileWarming.length, 5); i++) {
      afterwards.push(await ask());
      await new Promise((r) => setTimeout(r, every));
    }
    const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? null;
    console.log(`[cold-start] Home while the warm-up ran (${whileWarming.length}): ${whileWarming.join(", ")} ms; median ${med(whileWarming)}, most ${Math.max(...whileWarming, 0)}`);
    console.log(`[cold-start] Home after it (${afterwards.length}): ${afterwards.join(", ")} ms; median ${med(afterwards)}, most ${Math.max(...afterwards, 0)}`);
    const line = log && fs.existsSync(log) ? fs.readFileSync(log, "utf8").match(/\[cards\] warmed after the start[^\n]*/)?.[0] : null;
    if (line) console.log(`[cold-start] the server: ${line}`);
  } finally {
    await done();
    await db.end();
  }
}

(async () => {
  if (cmd === "stale") await stale();
  else if (cmd === "looks") await looks();
  else if (cmd === "during") await during();
  else throw new Error("stale | looks | during (see the header)");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
