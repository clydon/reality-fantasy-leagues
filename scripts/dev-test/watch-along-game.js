// Dev-only: a game's watch along at its loudest (docs/design-round/watch-along-2/): a real recorded game replayed as if it's on now
// (sport-live-fixture.js), its teams' real Reddit threads said again in time with it (thread-flood.js fetched them), the couch's calls and
// squares on it, and friends talking around a moment of it. Every time in the recording and the threads is moved so that the moment is a
// minute or so from now: the game really is live to the app.
//
//   node scripts/dev-test/record-espn.js --league=football/nfl --event=401873138 --out=.ui-atlas/watch-along-2/nfl-401873138.json
//   node scripts/dev-test/thread-flood.js fetch --id=1ypt5lc,1ypsskb
//   node scripts/dev-test/watch-along-game.js --recording=.ui-atlas/watch-along-2/nfl-401873138.json --threads=1ypt5lc,1ypsskb
//        --at=2026-12-21T03:38:20Z [--in=90] [--sport=nfl] [--quiet]
//        runs until it's stopped. --at: the moment, --in: seconds from now it comes (from when the world's ready). --quiet: nobody types.
//        Writes .ui-atlas/watch-along-2/game.json: { headers, league, event, couchId, url, moment }, for watch-along-look.js and
//        watch-lab-shots.js --game. Run it again for the moment again.
//   node scripts/dev-test/watch-along-game.js --down
//
// new-fixture.js's couch (one world at a time), a local database only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const live = require("./sport-live-fixture");
const { api } = require("./browser");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const FILE = path.join(".ui-atlas", "watch-along-2", "game.json");
/** The world takes about this long to make: what the times are moved by allows for it. */
const MAKING_MS = 45_000;
/** What friends say, in seconds from the moment. */
const SAID = [
  [-420, "riley", "Whose idea was the over"],
  [-150, "jordan", "If this goes to overtime I have work tomorrow"],
  [-40, "sam", "Third and long again"],
  [6, "riley", "PICK SIX"],
  [9, "jordan", "NO NO NO"],
  [12, "sam", "hahahaha"],
  [21, "riley", "I told you all. I TOLD you"],
  [48, "jordan", "I'm turning my phone off"],
  [75, "sam", "You said that last week"],
];

/** Every time in a recording moved by `by` (ISO strings, with or without seconds). */
const moved = (x, by) => {
  if (typeof x === "string") return /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z$/.test(x) ? new Date(Date.parse(x) + by).toISOString() : x;
  if (Array.isArray(x)) return x.map((y) => moved(y, by));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, moved(v, by)]));
  return x;
};

/** Before kickoff: who wins (alex and riley the away side, jordan and sam the home), the total, and squares, 25 each. */
async function games({ league, event, teams, couchId, headers }) {
  const [home, away] = teams;
  const as = {};
  for (const who of ["alex", "riley", "jordan", "sam"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD, headers });
  const said = (what, r) => r.status !== 200 && console.log(what, r.status, JSON.stringify(r.body).slice(0, 160));
  for (const [who, side] of [["alex", away.id], ["riley", away.id], ["jordan", home.id], ["sam", home.id]]) {
    said(`${who}'s call`, await as[who].call("POST", `/api/sports/call?couch=${couchId}`, { league, event, team: side, side }));
  }
  const r = await as.alex.call("POST", `/api/sports/start?couch=${couchId}`, { league, team: home.id, games: [event], game: "squares", tell: false, another: true });
  said("squares", r);
  if (r.status !== 200) return;
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [r.body.leagueId]);
  for (const who of ["riley", "jordan", "sam"]) said(`${who} joins`, await as[who].call("POST", "/api/leagues/join", { code: rows[0].join_code }));
  for (const [i, who] of ["alex", "riley", "jordan", "sam"].entries()) {
    const seat = (await pool.query(`SELECT m.player_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`, [r.body.leagueId, fixture.username(who)])).rows[0]?.player_id;
    said(`${who}'s squares`, await as[who].call("PUT", `/api/leagues/${r.body.leagueId}/squares`, { playerId: seat, cells: Array.from({ length: 100 }, (_, k) => k).filter((k) => (k + Math.floor(k / 10)) % 4 === i) }));
  }
  await pool.end();
}

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  if (args.includes("--down")) {
    await live.down(pool, null).catch((e) => console.log(e.message));
    return pool.end();
  }
  const wait = Number(opt("in", "90")) * 1000;
  const by = Date.now() + MAKING_MS + wait - Date.parse(opt("at"));
  const at = Date.parse(opt("at")) + by;
  const summary = moved(JSON.parse(fs.readFileSync(opt("recording"), "utf8")), by);
  const run = Date.now().toString(36).slice(-4);
  const threads = [];
  for (const id of opt("threads", "").split(",").filter(Boolean)) {
    const { rows: t } = await pool.query("SELECT sub, title FROM reddit_threads WHERE id = $1", [id]);
    const { rows: c } = await pool.query("SELECT id, extract(epoch FROM at) * 1000 AS at, score, body FROM reddit_comments WHERE thread_id = $1 ORDER BY at", [id]);
    if (!c.length) throw new Error(`Thread ${id} isn't kept here: thread-flood.js fetch --id=${id}`);
    // The votes it would have by now: one at first, its own after ten minutes (watch-along-world.js).
    const comments = c.map((x) => ({
      id: `zt${run}${x.id}`,
      at: Math.round(Number(x.at)) + by,
      get score() {
        return Math.max(1, Math.round(1 + (x.score - 1) * Math.min(1, Math.max(0, Date.now() - this.at - 60_000) / 600_000)));
      },
      body: x.body,
    }));
    threads.push({ id: `zt${run}${id}`, sub: t[0].sub, comments });
  }
  const names = async () => pool.query(`UPDATE "user" SET name = initcap(replace(username, 'zt_nd_', '')) WHERE username LIKE 'zt\\_nd\\_%'`);
  const world = await live.up(pool, { sport: opt("sport", "nfl"), summary, from: at - wait, threads, before: async (x) => (await names(), await games(x)) });
  world.replay.set(Date.now());
  const url = `/home?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}&go=live`;
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ headers: world.headers, league: world.league, event: world.event, couchId: world.couchId, url, moment: at }, null, 1));
  const as = {};
  for (const who of ["riley", "jordan", "sam"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD, headers: world.headers });
  const say = async (who, text, moment) => {
    const r = await as[who].call("POST", `/api/sports/league/chat?league=${encodeURIComponent(world.league)}&couch=${world.couchId}`, { text, event: world.event, eventAt: new Date(at).toISOString(), eventName: `${world.away.short} at ${world.home.short}`, moment: Math.round(moment) });
    if (r.status !== 200) console.log(who, r.status, JSON.stringify(r.body).slice(0, 200));
  };
  for (const [s, who, text] of args.includes("--quiet") ? [] : SAID) {
    const t = at + s * 1000;
    if (t <= Date.now()) await say(who, text, t);
    else setTimeout(() => void say(who, text, t), t - Date.now());
  }
  console.log(`[watch-along-game] ready: ${world.away.short} at ${world.home.short}, the moment in ${Math.round((at - Date.now()) / 1000)} s; ${threads.map((t) => `r/${t.sub} ${t.comments.length}`).join(", ")}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
