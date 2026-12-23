// Dev-only: how fast Reddit's threads run, for the watch along's chat (docs/design-round/watch-along-2/): comments a minute at rest and
// after a score or a boot, and how many votes a comment has when the chat would show it. Reads real threads with the app's own reader
// (src/lib/server/reddit.ts: top-level comments, no names), into the local database's kept copy, which goes after 3 days.
//
//   node scripts/dev-test/thread-flood.js record --games=hockey/nhl:401892988,basketball/nba:401910169 [--minutes=60] [--every=30] [--out=<dir>]
//        each team's thread found and its newest read every --every seconds; every comment's votes at each read go to <out>/votes.jsonl
//        (id, thread, posted, read, score: never its words)
//   node scripts/dev-test/thread-flood.js fetch --id=<thread id>[,<id>]        a finished thread read whole (Survivor's episode, an NFL game)
//   node scripts/dev-test/thread-flood.js find --sub=survivor --q="Survivor 51"   that subreddit's threads by title, with ids
//   node scripts/dev-test/thread-flood.js measure [--ids=a,b] [--from=<iso>] [--to=<iso>] [--minutes]   the numbers, a thread a row
//   node scripts/dev-test/thread-flood.js votes [--out=<dir>]     a comment's votes by its age, from record's log
//
// Needs REDDIT_CLIENT_ID in .env.local and a local database (refused otherwise). About 2 asks a minute a thread.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
if (!/@?(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("A local database only");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(root, "db", "after-now.js") } });
const reddit = jiti("../../src/lib/server/reddit.ts");
const { pool } = jiti("../../src/lib/server/db.ts");
const { subredditOf } = jiti("../../src/lib/sports/subreddits.ts");

const [cmd, ...args] = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = opt("out", path.join(root, ".ui-atlas", "thread-flood"));
const LOG = path.join(OUT, "votes.jsonl");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clock = (ms) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const say = (...x) => console.log(clock(Date.now()), ...x);

async function record() {
  fs.mkdirSync(OUT, { recursive: true });
  const threads = [];
  for (const g of opt("games", "").split(",").filter(Boolean)) {
    const [league, id] = g.split(":");
    const s = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/${league}/scoreboard`)).json();
    const e = s.events.find((x) => x.id === id);
    if (!e) {
      say("no game", g);
      continue;
    }
    const teams = e.competitions[0].competitors.map((c) => c.team);
    for (const t of teams) {
      const sub = subredditOf(league, t.abbreviation);
      const names = teams.flatMap((x) => [x.name, x.shortDisplayName, x.location, x.abbreviation]).filter(Boolean);
      const found = sub && (await reddit.findThread(sub, Date.parse(e.date), names).catch(() => null));
      say(`r/${sub}`, found ? `${found.id} ${found.title}` : "none found");
      if (found) threads.push(found);
    }
  }
  const until = Date.now() + Number(opt("minutes", "60")) * 60_000;
  while (Date.now() < until) {
    const t0 = Date.now();
    for (const t of threads) {
      const list = await reddit.newestComments(t).catch(() => []);
      const read = Date.now();
      const rows = list.filter((c) => read - c.at < 12 * 60_000).map((c) => JSON.stringify({ id: c.id, t: t.id, sub: t.sub, at: c.at, read, score: c.score }) + "\n");
      fs.appendFileSync(LOG, rows.join(""));
    }
    await wait(Math.max(1000, Number(opt("every", "30")) * 1000 - (Date.now() - t0)));
  }
  say("done");
}

async function fetchWhole() {
  for (const id of opt("id", "").split(",")) {
    const t = await reddit.threadById(id);
    if (!t) {
      say("no thread", id);
      continue;
    }
    let more = true;
    // Paced: Reddit's 100 asks a minute are the app's too, and production's reads count in them.
    for (let i = 0; more && i < 60; i++) {
      ({ filling: more } = await reddit.historyComments(t, Date.now(), "all"));
      await wait(6000);
    }
    const { rows } = await pool.query("SELECT count(*)::int n FROM reddit_comments WHERE thread_id = $1", [id]);
    say(id, t.title, rows[0].n, more ? "(not all)" : "");
  }
}

async function find() {
  const agent = process.env.REDDIT_USER_AGENT;
  const auth = Buffer.from(`${process.env.REDDIT_CLIENT_ID}:`).toString("base64");
  const grant = new URLSearchParams({ grant_type: "https://oauth.reddit.com/grants/installed_client", device_id: "DO_NOT_TRACK_THIS_DEVICE" });
  const token = await (await fetch("https://www.reddit.com/api/v1/access_token", { method: "POST", headers: { Authorization: `Basic ${auth}`, "User-Agent": agent, "Content-Type": "application/x-www-form-urlencoded" }, body: grant })).json();
  const q = new URLSearchParams({ q: opt("q", ""), restrict_sr: "1", sort: "new", t: "month", limit: "60", raw_json: "1" });
  const r = await (await fetch(`https://oauth.reddit.com/r/${opt("sub")}/search?${q}`, { headers: { Authorization: `Bearer ${token.access_token}`, "User-Agent": agent } })).json();
  for (const { data: p } of r.data.children) if (p.num_comments >= Number(opt("least", "300"))) console.log(p.id, p.num_comments, new Date(p.created_utc * 1000).toISOString(), p.title);
}

const quant = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
};

async function measure() {
  const ids = opt("ids");
  const { rows: ts } = await pool.query("SELECT id, sub, title FROM reddit_threads WHERE $1::text[] IS NULL OR id = ANY($1) ORDER BY sub", [ids ? ids.split(",") : null]);
  for (const t of ts) {
    const { rows } = await pool.query(
      `SELECT floor(extract(epoch FROM at) / 60)::int AS m, count(*)::int n, round(avg(length(body)))::int len, count(*) FILTER (WHERE score >= 5)::int liked
         FROM reddit_comments WHERE thread_id = $1 AND at >= $2 AND at <= $3 GROUP BY 1 ORDER BY 1`,
      [t.id, opt("from", "2000-01-01"), opt("to", "2100-01-01")]
    );
    if (!rows.length) continue;
    const by = new Map(rows.map((r) => [r.m, r]));
    const all = [];
    for (let m = rows[0].m; m <= rows[rows.length - 1].m; m++) all.push(by.get(m)?.n ?? 0);
    const worst = rows.reduce((a, r) => (r.n > a.n ? r : a));
    const total = all.reduce((a, b) => a + b, 0);
    const letters = Math.round(rows.reduce((a, r) => a + r.len * r.n, 0) / total);
    console.log(`r/${t.sub} (${t.id}) ${t.title}`);
    console.log(`   ${total} comments over ${all.length} min; median ${quant(all, 0.5)} a minute, busy (p90) ${quant(all, 0.9)}, worst ${worst.n} at ${clock(worst.m * 60_000)} (${worst.liked} of them 5+ votes now); ${letters} letters each`);
    if (args.includes("--minutes")) console.log("   " + rows.map((r) => `${clock(r.m * 60_000).replace(/ .M/, "")}=${r.n}`).join(" "));
  }
}

function votes() {
  const by = new Map();
  for (const l of fs.readFileSync(LOG, "utf8").split("\n").filter(Boolean)) {
    const v = JSON.parse(l);
    const age = (v.read - v.at) / 1000;
    const b = [15, 30, 60, 120, 300, 600].find((x) => age <= x);
    if (!b) continue;
    if (!by.has(b)) by.set(b, new Map());
    by.get(b).set(v.id, v.score);
  }
  for (const b of [...by.keys()].sort((a, c) => a - c)) {
    const s = [...by.get(b).values()];
    const share = (n) => Math.round((100 * s.filter((x) => x >= n).length) / s.length);
    console.log(`up to ${b} s old: ${s.length} comments; votes median ${quant(s, 0.5)}, p90 ${quant(s, 0.9)}, most ${Math.max(...s)}; ${share(3)}% have 3+, ${share(5)}% have 5+`);
  }
}

const run = { record, fetch: fetchWhole, find, measure, votes }[cmd];
if (!run) throw new Error("record, fetch, find, measure or votes");
(async () => {
  await run();
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
