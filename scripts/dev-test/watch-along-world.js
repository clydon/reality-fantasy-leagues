// Dev-only: a show's watch along on a loud night (docs/design-round/watch-along-2/): the couch of game-types-world.js (its size there:
// --people=4|12) with its next episode on air, a real episode's Reddit thread said again in time with it, and friends talking now and
// then. The thread is one thread-flood.js fetched (the local kept copy): each comment comes when it came that night, with the votes it
// would have by then (one at first, its own after ten minutes: what tonight's threads measured).
//
//   node scripts/dev-test/watch-along-world.js up [--thread=1yh5oq1] [--air=2026-12-10T01:00:00Z] [--into=44] [--friends=3|11|0]
//        [--tags] runs until it's stopped: the stand-in Reddit is in it. Writes .ui-atlas/watch-along-2/show.json: { url, seasonId, couchId, episode }
//   node scripts/dev-test/watch-along-world.js again [--into=44]     the airing moved so the episode is that far in again, and the friends' lines (--hush: none lately; --burst: a dozen at once)
//   node scripts/dev-test/watch-along-world.js down                  the season's days and its subreddit put back
//
// --into: minutes into the episode now (44: just before Survivor 51 Episode 12's boot, its loudest minute). Needs game-types-world.js up
// and thread-flood.js fetch; a local database only; then watch-along-look.js --headers='{"x-gys-reddit":"<url>"}'.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const fakeReddit = require("./fake-reddit");
const night = require("./couch-night");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("A local database only");
const [cmd, ...args] = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const FILE = path.join(".ui-atlas", "watch-along-2", "show.json");
const MIN = 60_000;
/** What friends say, minutes from now: a line or two a minute at the most, as the couch really types. */
const SAID = [
  [-9, "He is way too calm about this"],
  [-6.5, "Somebody check his bag"],
  [-4, "If they split the votes I'm going to scream"],
  [-3.4, "They won't, she's got the numbers"],
  [-1.6, "Wait what"],
  [-0.7, "NO WAY"],
  [0.4, "I have him on my team!!"],
  [1.1, "Sorry for your loss"],
  [2.6, "Best vote of the season"],
  [4.5, "Who's even left for next week"],
];

/** A dozen people at once (--burst): what a couch of twelve writes in the minute something happens, in seconds from it. */
const BURST = [
  [-240, "Everybody ready"], [-200, "I can't watch"], [-90, "Say the name Jeff"], [-14, "ok ok ok"], [2, "WHAT"], [4, "NO"], [5, "omg omg"], [7, "I KNEW IT"], [8, "She did it"], [10, "Did anyone have her??"], [12, "me!! I did"], [13, "screaming"],
  [15, "The neighbours are going to call someone"], [17, "How many points is that"], [20, "Every single one of you doubted me"], [22, "Look at his face"], [25, "Best finale since the coconut one"], [29, "I'm crying actually"], [34, "Okay who won the couch"], [41, "Wait for the points"], [55, "It's me. It's me isn't it"], [70, "Not even close"],
];

async function set(pool, w, into) {
  const next = w.through + 1;
  const { rows } = await pool.query("SELECT date_trunc('minute', now()) - make_interval(mins => $1) AS t", [into]);
  const airAt = new Date(rows[0].t).getTime();
  await pool.query("UPDATE show_seasons SET premiere_date = ($2::timestamptz AT TIME ZONE air_tz)::date - ($3::int - 1) * 7, air_time = ($2::timestamptz AT TIME ZONE air_tz)::time WHERE id = $1", [w.seasonId, new Date(airAt), next]);
  await night.now(pool, w, { at: into });
  // Live, as the airing runs; the last two of the friends a little behind on their own.
  await pool.query("UPDATE watch_sessions SET mode = 'live', clock_ms = $2, running_since = now() WHERE season_id = $1", [w.seasonId, Date.now() - airAt]);
  const all = await night.people(pool, w);
  // Where they are: the second friend a minute and twenty behind on their own; on a big couch, one paused (--ad: and one in an ad break, whom the start then joins).
  const at = (i, sql) => all[i] && pool.query(`UPDATE watch_sessions SET ${sql} WHERE season_id = $1 AND started_by = $2`, [w.seasonId, all[i].id]);
  await at(1, "mode = 'stream', clock_ms = clock_ms - 80000");
  if (all.length > 6) {
    await at(5, "mode = 'stream', clock_ms = clock_ms - 410000, running_since = NULL");
    if (args.includes("--ad")) await at(6, "ad = true, running_since = NULL");
  }
  const friends = all.slice(1, 1 + Number(opt("friends", "3")));
  // --friends=0: nobody else has it open, or has said a word.
  if (!friends.length) await pool.query("DELETE FROM watch_sessions WHERE season_id = $1", [w.seasonId]);
  await pool.query("DELETE FROM watch_reactions WHERE season_id = $1 AND episode = $2", [w.seasonId, next]);
  // --hush: the friends have said nothing for minutes.
  const lines = args.includes("--burst") ? BURST.map(([s, t]) => [s / 60, t]) : SAID;
  for (const [i, [m, text]] of (friends.length ? lines.filter(([m]) => !args.includes("--hush") || m < -3) : []).entries())
    await pool.query("INSERT INTO watch_reactions (season_id, episode, runtime_ms, user_id, couch_id, kind, text, created_at) VALUES ($1, $2, $3, $4, $5, 'text', $6, now() - interval '2 hours')", [w.seasonId, next, Math.round((into + 1.5 + m) * MIN), friends[i % friends.length].id, w.couchId, text]);
  return { airAt, next };
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  const w = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "game-types", "world.json"), "utf8"));
  const kept = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : null;
  const into = Number(opt("into", "44"));
  if (cmd === "down") {
    if (kept?.was) {
      await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [kept.seasonId, kept.was.premiere, kept.was.air]);
      await pool.query("UPDATE shows SET subreddit = $2 WHERE id = $1", [kept.was.show, kept.was.sub]);
      fs.unlinkSync(FILE);
    }
    return pool.end();
  }
  if (cmd === "again") {
    const s = await set(pool, w, into);
    fs.writeFileSync(FILE, JSON.stringify({ ...kept, airAt: s.airAt, gen: (kept.gen ?? 0) + 1 }, null, 1));
    return pool.end();
  }
  const id = opt("thread", "1yh5oq1");
  const from = Date.parse(opt("air", "2026-12-10T01:00:00Z"));
  const { rows: was } = await pool.query("SELECT ss.premiere_date::text AS premiere, ss.air_time::text AS air, sh.id AS show, sh.subreddit AS sub FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1", [w.seasonId]);
  const { rows: said } = await pool.query("SELECT id, extract(epoch FROM at) * 1000 AS at, score, body, url FROM reddit_comments WHERE thread_id = $1 AND at BETWEEN $2 AND $3 ORDER BY at", [id, new Date(from - 20 * MIN), new Date(from + 200 * MIN)]);
  const { rows: th } = await pool.query("SELECT sub, title FROM reddit_threads WHERE id = $1", [id]);
  if (!said.length) throw new Error(`Thread ${id} isn't kept here: thread-flood.js fetch --id=${id}`);
  await pool.query("UPDATE shows SET subreddit = $2 WHERE id = $1", [was[0].show, th[0].sub]);
  const s = await set(pool, w, into);
  let airAt = s.airAt;
  // The app keeps a comment by its id, at the time it was first read: each airing's are new ones.
  let gen = 0;
  const replay = "wa2" + Date.now().toString(36).slice(-5);
  // --tags: a comment a minute whose words are in Reddit's spoiler tag, the most upvoted of its minute (check-talk.js).
  if (args.includes("--tags")) for (let m = 0; m < 180; m++) said.push({ at: from + m * MIN + 30_000, score: 900, body: ">!ZTBOOT goes home!< said out loud", url: "" });
  said.sort((a, b) => a.at - b.at);
  const comments = said.map((c, i) => ({
    // Its moment, as Reddit's own are (fake-reddit.js gives a comment its id once: each airing's are new here).
    get id() {
      return fakeReddit.idOf(this.at, i);
    },
    set id(_) {},
    get at() {
      return airAt + (Number(c.at) - from);
    },
    get score() {
      const age = Date.now() - this.at;
      return Math.max(1, Math.round(1 + (c.score - 1) * Math.min(1, Math.max(0, age - 60_000) / (10 * MIN))));
    },
    body: c.body,
  }));
  const thread = { sub: th[0].sub, get id() { return `${replay}${gen}t`; }, title: `Survivor 51 | E${s.next} | Eastern Time Discussion`, get created() { return airAt - 15 * MIN; }, pinned: true };
  // Another of the episode's, for whoever adds one: every third of the same words, as comments of its own.
  const other = { sub: th[0].sub, get id() { return `${replay}${gen}w`; }, title: `Survivor 51 | E${s.next} | Live Thread (no Reddit spoilers)`, get created() { return airAt - 12 * MIN; } };
  const others = said.filter((_, i) => i % 3 === 1).map((c, i) => ({ get id() { return fakeReddit.idOf(this.at, i + 500_000); }, set id(_) {}, get at() { return airAt + (Number(c.at) - from) + 700; }, score: c.score, body: c.body }));
  const reddit = await fakeReddit.start({ threads: [thread, other], comments: new Proxy({}, { get: (_, id) => (String(id).endsWith("w") ? others : comments) }), upTo: () => Date.now() });
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ url: reddit.url, seasonId: w.seasonId, couchId: w.couchId, episode: s.next, airAt, gen: 0, was: kept?.was ?? was[0] }, null, 1));
  // `again` moves the airing: the thread moves with it.
  setInterval(() => {
    try {
      const now = JSON.parse(fs.readFileSync(FILE, "utf8"));
      airAt = now.airAt ?? airAt;
      gen = now.gen ?? gen;
    } catch {
      /* being written */
    }
  }, 500);
  console.log(`[watch-along-world] Episode ${s.next} is ${into} min in; r/${th[0].sub}, ${said.length} comments, at ${reddit.url}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
