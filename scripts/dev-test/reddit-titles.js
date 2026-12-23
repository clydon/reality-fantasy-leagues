// Dev-only: what each team's subreddit titles its game threads, and how many the finder's rule (src/lib/sports/game-threads.ts) takes. Run
// it when a season starts or a thread is missed: subreddits move and change their words (2026-12-22: 3 of 124 had moved, and 38
// teams' last thread wasn't found). Real Reddit and ESPN, read-only, with the app's own app-only token; no database.
//
//   node scripts/dev-test/reddit-titles.js read [--league=mlb] [--only=BOS,NYI] [--t=week]
//       each team's subreddit once, one ask a second: its search (the finder's two, over --t: week, month or year) and its front page.
//       Kept in .ui-atlas/reddit-titles.json (not in git): titles, when posted, how many comments. No usernames, no text.
//   node scripts/dev-test/reddit-titles.js score [--league=nhl] [--from=2026-12-15] [--misses]
//       every game each team has played since --from (ESPN's schedule, an ask a month) while the titles cover it: found or not, by
//       league, and which teams aren't; --misses lists the titles near each game that wasn't
//   node scripts/dev-test/reddit-titles.js fixture
//       tests/fixtures/reddit-game-threads.json again from what's kept (each team's last game and the hard ones, the titles near it).
//       Read it before keeping it: the thread each game takes is what the rule says now
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src") } });
const { gameThread, threadFit, threadQueries } = jiti("../../src/lib/sports/game-threads.ts");
const { subredditOf } = jiti("../../src/lib/sports/subreddits.ts");

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const KEPT = path.join(root, ".ui-atlas", "reddit-titles.json");
const FIXTURE = path.join(root, "tests", "fixtures", "reddit-game-threads.json");
const H = 3_600_000;
const LEAGUES = { nfl: "football/nfl", nba: "basketball/nba", nhl: "hockey/nhl", mlb: "baseball/mlb" };
const leagues = Object.entries(LEAGUES).filter(([k]) => !opt("league") || k === opt("league")).map(([, l]) => l);
const only = new Set(opt("only", "").split(",").filter(Boolean));
const load = () => (fs.existsSync(KEPT) ? JSON.parse(fs.readFileSync(KEPT, "utf8")) : { teams: {}, games: [] });
const save = (d) => (fs.mkdirSync(path.dirname(KEPT), { recursive: true }), fs.writeFileSync(KEPT, JSON.stringify(d)));

let token = null;
let last = 0;
async function reddit(p) {
  const agent = process.env.REDDIT_USER_AGENT || "web:thread-titles:0.1";
  if (!token) {
    const r = await fetch("https://www.reddit.com/api/v1/access_token", {
      method: "POST",
      headers: { Authorization: `Basic ${Buffer.from(`${process.env.REDDIT_CLIENT_ID}:`).toString("base64")}`, "User-Agent": agent, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "https://oauth.reddit.com/grants/installed_client", device_id: "DO_NOT_TRACK_THIS_DEVICE" }),
    });
    token = (await r.json()).access_token;
    if (!token) throw new Error(`Reddit's token: ${r.status} (REDDIT_CLIENT_ID in .env.local?)`);
  }
  await new Promise((ok) => setTimeout(ok, Math.max(0, last + 1050 - Date.now())));
  last = Date.now();
  const r = await fetch(`https://oauth.reddit.com${p}`, { headers: { Authorization: `Bearer ${token}`, "User-Agent": agent }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`Reddit ${r.status}`);
  return (await r.json()).data?.children?.filter((c) => c.kind === "t3").map((c) => ({ title: c.data.title, at: c.data.created_utc * 1000, comments: c.data.num_comments })) ?? [];
}

/** ESPN's games in a month, each with its teams' codes. */
async function month(league, yyyymm) {
  const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${league}/scoreboard?dates=${yyyymm}&limit=1000`, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`ESPN ${r.status}`);
  return ((await r.json()).events ?? []).flatMap((e) => {
    const c = e.competitions[0].competitors;
    const code = (h) => c.find((x) => x.homeAway === h)?.team?.abbreviation;
    return code("home") && code("away") && !/POSTPONED|CANCELED/.test(e.status.type.name) ? [{ league, id: e.id, startsAt: Date.parse(e.date), teams: [code("away"), code("home")] }] : [];
  });
}

async function games(d, from) {
  for (const league of leagues) {
    for (let m = new Date(`${from.slice(0, 7)}-01T00:00Z`); m.getTime() < Date.now(); m.setUTCMonth(m.getUTCMonth() + 1)) {
      const got = await month(league, m.toISOString().slice(0, 7).replace("-", ""));
      const has = new Set(d.games.map((g) => g.id));
      d.games.push(...got.filter((g) => !has.has(g.id)));
    }
  }
  save(d);
  return d.games.filter((g) => leagues.includes(g.league) && g.startsAt >= Date.parse(from) && g.startsAt < Date.now());
}
const teamsOf = (list) => [...new Set(list.flatMap((g) => g.teams.map((t) => `${g.league}:${t}`)))].filter((k) => !only.size || only.has(k.split(":")[1]));

async function read() {
  const d = load();
  const t = opt("t", "week");
  const list = await games(d, new Date(Date.now() - (t === "week" ? 8 : t === "month" ? 31 : 120) * 24 * H).toISOString().slice(0, 10));
  for (const key of teamsOf(list)) {
    const [league, code] = key.split(":");
    const sub = subredditOf(league, code);
    if (!sub) {
      console.log(`${key}  no subreddit in subreddits.ts`);
      continue;
    }
    const mine = list.filter((g) => g.league === league && g.teams.includes(code)).sort((a, b) => b.startsAt - a.startsAt)[0];
    const by = new Map((d.teams[key]?.sub === sub ? d.teams[key].posts : []).map((p) => [`${p.at}${p.title}`, p]));
    // How far back the titles go: the search's span, or its oldest answer when it's full (the front page's old pinned posts don't count).
    let since = Date.now() - { week: 7, month: 31, year: 365 }[t] * 24 * H;
    for (const [i, p] of [...threadQueries(mine).filter(Boolean).map((q) => `/r/${sub}/search?${new URLSearchParams({ q, restrict_sr: "1", sort: "new", t, limit: "100", raw_json: "1" })}`), `/r/${sub}/hot?limit=50&raw_json=1`].entries()) {
      const got = await reddit(p).catch((e) => (console.log(`${key}  r/${sub}: ${e.message}`), []));
      if (i === 0 && got.length > 90) since = Math.max(since, got.at(-1).at);
      for (const x of got) by.set(`${x.at}${x.title}`, x);
    }
    d.teams[key] = { sub, read: Date.now(), since: Math.min(since, d.teams[key]?.sub === sub ? (d.teams[key].since ?? since) : since), posts: [...by.values()].sort((a, b) => b.at - a.at) };
    save(d);
    const got = gameThread(d.teams[key].posts, mine);
    console.log(`${key.padEnd(20)} r/${sub.padEnd(20)} ${got ? got.post.title.slice(0, 110) : "NONE for its last game"}`);
  }
}

async function score() {
  const d = load();
  const list = await games(d, opt("from", new Date(Date.now() - 7 * 24 * H).toISOString().slice(0, 10)));
  const table = {};
  const short = [];
  for (const key of teamsOf(list)) {
    const [league, code] = key.split(":");
    const posts = d.teams[key]?.posts;
    if (!posts?.length) continue;
    // Only games the titles go back to, and their threads up to a day before.
    const since = d.teams[key].since + 20 * H;
    const mine = list.filter((g) => g.league === league && g.teams.includes(code) && g.startsAt > since && g.startsAt < d.teams[key].read);
    const none = mine.filter((g) => !gameThread(posts.filter((p) => p.at <= g.startsAt + 2 * H), g));
    const row = (table[league] ??= { teams: 0, "every game": 0, games: 0, found: 0 });
    row.teams++;
    row["every game"] += none.length ? 0 : 1;
    row.games += mine.length;
    row.found += mine.length - none.length;
    if (none.length) short.push(`${key} ${mine.length - none.length}/${mine.length}`);
    if (args.includes("--misses"))
      for (const g of none) {
        console.log(`${key} r/${d.teams[key].sub} ${g.teams.join(" at ")} ${new Date(g.startsAt).toISOString().slice(0, 16)}`);
        for (const p of posts.filter((p) => p.at > g.startsAt - 40 * H && p.at < g.startsAt + 3 * H).slice(0, 8)) console.log(`     ${((g.startsAt - p.at) / H).toFixed(1).padStart(5)} h before  ${p.title.slice(0, 120)}`);
      }
  }
  console.table(table);
  console.log(short.length ? `not every game: ${short.join(", ")}` : "every game of every team");
}

/** The titles near a game worth keeping: a thread's or a game day's, and nobody's name. */
const worth = (p, g) => p.at > g.startsAt - 75 * H && p.at <= g.startsAt + 2 * H && /thread|gdt|game ?chat|game ?day|\bgame \d/i.test(p.title) && !/\bu\/|fuck|f\*ck|shit|\bass/i.test(p.title);
function fixture() {
  const d = load();
  const out = [];
  for (const [key, { sub, posts, since, read: upTo }] of Object.entries(d.teams)) {
    const [league, code] = key.split(":");
    const mine = d.games.filter((g) => g.league === league && g.teams.includes(code) && g.startsAt < upTo && g.startsAt > since).sort((a, b) => b.startsAt - a.startsAt);
    // Its last game, and any where two threads fit or none does.
    const hard = mine.slice(1).filter((g) => ((n) => n !== 1)(posts.filter((p) => threadFit(p, g) === 2).length) && posts.some((p) => worth(p, g)));
    for (const g of [mine[0], ...hard].filter(Boolean)) {
      const near = posts.filter((p) => worth(p, g)).sort((a, b) => threadFit(b, g) - threadFit(a, g) || Math.abs(a.at - g.startsAt) - Math.abs(b.at - g.startsAt)).slice(0, 5).sort((a, b) => b.at - a.at);
      const got = gameThread(near, g);
      out.push({ sub, league, teams: g.teams.join("@"), start: new Date(g.startsAt).toISOString().slice(0, 16) + "Z", take: got ? near.indexOf(got.post) : null, posts: near.map((p) => [+((g.startsAt - p.at) / H).toFixed(2), p.comments, p.title]) });
    }
  }
  fs.writeFileSync(FIXTURE, `[\n${out.map((x) => JSON.stringify(x)).join(",\n")}\n]\n`);
  console.log(`${out.length} games, ${out.reduce((n, x) => n + x.posts.length, 0)} titles, ${Math.round(fs.statSync(FIXTURE).size / 1024)} KB: ${path.relative(root, FIXTURE)}`);
}

const run = { read, score, fixture }[args[0]];
if (!run) throw new Error("read, score or fixture (see the top of this file)");
Promise.resolve(run()).catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
