// Dev-only: S4's witnesses for lane 6 of the game-type plan (docs/PLAN-game-types.md; tools/game-types/catalog.cjs S4, the
// `categories` module): a sport's categories game on the REAL routes, from the gameplay explorer's runtime (a generated world of the
// league: three people, Ann, Bo and Cy; made-up athletes on the league's positions; each game's box score kept as a final), the same
// way scripts/dev-test/check-sports-explorer.js --case=categories builds its cases, but left up to be looked at and shot:
//   h2h   the NBA's nine categories head to head (rank.by 'categories': each category won, lost or tied is on the record)
//   roto  MLB's ten categories, roto (each category ranks everyone, points by rank, summed)
//   bb    S6: NFL best ball (a 15-man snake draft, each week's best nine count, nothing to set), four games a week
//   night S6: the game-night draft (the NFL's short game: three each, a snake, every one scores) on one game (--completed=0: to come)
//   season S3: the NFL's Season league (lineups of nine, head to head by points each week, two to the playoffs), four games a week
//   whole  a team of three drafted for the season, every one scores, four games a week (lane 6 part 62)
//   weeks  the gallery's Weekly high score (sp-weeks): the same league ranked by weeks won, four games a week
//
//   node scripts/dev-test/sports-cats-world.js up [--games=h2h,roto] [--completed=4] [--events=6] [--ann=3] [--shown=bo] [--recent=2] [--people=12] [--out=<world.json>]
//   node scripts/dev-test/sports-cats-world.js down [--out=<world.json>]
// Its states: mid-season (the default: 4 of 6 games played); over (--completed=6 --events=6); before anything's played (--completed=0);
// several worlds at once each with their own --out and, for the same game, its own --link (a league holds one show).
//
// `up` writes .ui-atlas/sports-cats/world.json: each game's season and league ids and the three people's usernames (password
// zt-pass-12345), for sports-types-shots.js --world=.ui-atlas/sports-cats/world.json --who=ann,bo --views=page-S4,... . Every row is
// zt-gb- (tools/gameplay-bench/live-db.cjs), removed by `down`. Needs the app at BASE (default http://localhost:3028, only for the
// clock: the rows are written straight) and the lane's local database (.env.local). The athletes are made up: no real pictures.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..");
const L = require(path.join(root, "tools/gameplay-bench/live-db.cjs"));
const R = require(path.join(root, "tools/gameplay-bench/explorer/runtime.cjs"));
const proof = require(path.join(root, "tests/fixtures/gameplay-explorer/sports-proof.cjs"));
const Sp = require(path.join(root, "tools/gameplay-bench/explorer/runtime-sports.cjs"));
const { Pool } = require("pg");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const OUT = arg("out", ".ui-atlas/sports-cats/world.json");
const GAMES = {
  h2h: { league: "basketball/nba", game: "categories", name: "Categories" },
  roto: { league: "baseball/mlb", game: "roto", name: "Roto" },
  // S6 (lane 6 part 20): NFL best ball (a 15-man snake draft, each week's best nine count, no lineup to set) on a slate of four games
  // a week; and the game-night draft (the league's "short" game: three each, a snake, every one scores) on one game.
  bb: { league: "football/nfl", game: "bestBall", slate: 4, name: "Best Ball" },
  night: { league: "football/nfl", game: "short", events: 1, name: "Fantasy draft" },
  // S3 (lane 6 part 47): the NFL's Season league (a 15-man draft, lineups of nine by position, head to head by points each week, two
  // to the playoffs) on a slate of four games a week.
  season: { league: "football/nfl", game: "season", slate: 4, name: "Season league" },
  // Lane 6 part 50: the gallery's Weekly high score (sp-weeks: the Season league ranked by weeks won, each week's top score wins it)
  // on a slate of four games a week, its spec as Start a game makes it.
  weeks: { league: "football/nfl", game: require(path.join(root, "src/lib/game/start-gallery/sports.js")).sportSpec("sp-weeks", "football/nfl"), slate: 4, name: "Weekly high score" },
};
// Lane 6 part 62: a team drafted for the season where everyone scores (no lineup, no best nine): the short game's draft and scoring over
// four games a week, so the reveal's game slide has a team and no starters.
const Bench = require(path.join(root, "tools/gameplay-bench/sports.cjs"));
const whole = structuredClone(Bench.resolve("football/nfl", "short").row.spec);
delete whole.span;
GAMES.whole = { league: "football/nfl", game: whole, slate: 4, name: "Season draft" };

async function up() {
  const want = arg("games", "h2h,roto").split(",");
  const completed = Number(arg("completed", 4));
  const out = { password: L.PASSWORD, games: {} };
  for (const id of want) {
    const g = GAMES[id];
    if (!g) throw new Error(`No game ${id}: ${Object.keys(GAMES).join(", ")}`);
    const events = arg("events", "") ? Number(arg("events")) : g.events;
    const done = Math.min(completed, events ?? completed);
    const s = R.open(proof({ ...g, timing: "live-only", completed: done, ...(events ? { events } : {}), ann: Number(arg("ann", Math.max(0, done - 1))), seed: 12, people: Number(arg("people", 3)) }));
    const doc = s.export().input;
    const snap = s.snapshot();
    const ids = await L.up(snap, doc);
    // The scenario's clock is the server's now (check-sports-explorer.js withRows): its schedule written moved by that much.
    // --recent=<hours>: the scenario's clock that many hours after its latest game's start, not its own (a day on), so a seat's mark
    // short of it holds (lane 6 part 46: at a day on, basketball's 24-hour pace window marked Ann's week 6 watched within minutes).
    // A slate's week counts from its last game's start (lane 6 part 48: from its first, a played week's last two games started a day
    // after the clock while final, so Ann's page said "Next game Tue" and offered Wk 4's lineup beside a championship already played).
    const ctx = (doc.world?.contexts ?? [])[0];
    const startsOf = (e) => [Date.parse(e.airAt), ...(ctx && Sp.slateOf(ctx) ? Sp.gamesOf(ctx, e).map((x) => Date.parse(x.airAt)) : [])];
    const latest = Math.max(...Object.values(snap.contexts).flatMap((w) => w.events).filter((e) => Date.parse(e.airAt) <= Date.parse(snap.clock)).flatMap(startsOf));
    const recent = arg("recent", "") && Number.isFinite(latest) ? Date.parse(snap.clock) - latest - Number(arg("recent")) * 3_600_000 : 0;
    const shift = Date.now() - Date.parse(snap.clock) + recent;
    s.calendar(shift);
    await L.sync(ids, snap, doc, shift);
    // Its show on the league (the bench leaves a sport's show unlinked): so the league's Games tab, Home's Games sheet and the bell read
    // it as that league's game (the results read is by league). Its games stay the bench's own (provider zt-gb).
    const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
    // --link=basketball/wnba: on another league of the sport (a league holds one show: a second world at once, another state).
    const link = arg("link", g.league);
    await db.query("UPDATE shows SET sports_league = $1 WHERE id = (SELECT show_id FROM show_seasons WHERE id = $2) AND slug LIKE 'zt-gb-%'", [`espn:${link}`, ids.seasons.sport.id]);
    // Its games on that league too (lane 6 part 46): the phone holds a game by its league's hold window and the server ages a mark by
    // the game's own (held.ts ageMarks), so a game left on the NBA aged Ann's mark past a week the WNBA's window still held: the row
    // read the season as over beside its Show all.
    if (link !== g.league) {
      await db.query("UPDATE sports_events SET league = $1 WHERE provider = 'zt-gb' AND league = $2 AND event_id IN (SELECT event_id FROM season_events WHERE season_id = $3)", [link, g.league, ids.seasons.sport.id]);
      await db.query("UPDATE season_events SET league = $1 WHERE season_id = $2", [link, ids.seasons.sport.id]);
      await db.query("UPDATE sports_slates SET league = $1 WHERE season_id = $2", [link, ids.seasons.sport.id]);
    }
    // Named as Start a game names it (start-games.ts NAMES), not the bench's kind ("active-roster").
    if (g.name) await db.query("UPDATE leagues SET name = $1 WHERE id = $2", [g.name, ids.leagues.g]);
    // Its span's end, as Start a game sets one (lane 6 part 45: a real game always has one, the NFL's Week 17; without it the season
    // never ends here: a finished world showed a week 7 against the others' middle, and the last week couldn't say what it asks).
    if (events) await db.query("UPDATE leagues SET state = jsonb_set(state, '{settings,endEpisode}', to_jsonb($1::int)) WHERE id = $2", [events, ids.leagues.g]);
    // --shown=bo: these people show sports scores (Hide sports scores off, and every final shown on their account, as Show all does:
    // a fresh final is held as "not seen" otherwise), for a game's shown glances; the rest hold them (the default).
    const shown = arg("shown", "").split(",").filter(Boolean);
    for (const [p, u] of Object.entries(ids.users)) {
      if (!shown.some((x) => p.toLowerCase().startsWith(x.toLowerCase()) || u.username.startsWith(`${x}_`))) continue;
      await db.query("INSERT INTO user_settings (user_id, hide_sports_scores) VALUES ($1, false) ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = false", [u.id]);
      await db.query(
        `INSERT INTO sports_shown (user_id, league, event_id) SELECT $1, e.league, e.event_id FROM season_events e JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id AND f.final WHERE e.season_id = $2 ON CONFLICT DO NOTHING`,
        [u.id, ids.seasons.sport.id]
      );
    }
    await db.end();
    out.games[id] = { key: ids.key, league: link, seasonId: ids.seasons.sport.id, leagueId: ids.leagues.g, couchId: ids.couchId, users: Object.fromEntries(Object.entries(ids.users).map(([p, u]) => [p, u.username])) };
    s.dispose();
    console.log(`[zt] ${id}: ${g.league} ${g.name}, season ${ids.seasons.sport.id}, game ${ids.leagues.g}; sign in as ${Object.values(ids.users).map((u) => u.username).join(" / ")}`);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log(`[zt] up: ${OUT}`);
}

async function down() {
  const w = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : { games: {} };
  const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  for (const g of Object.values(w.games)) {
    await db.query("DELETE FROM sports_shown WHERE event_id LIKE $1", [`zt-gb-${g.key}-%`]).catch((e) => console.error(e.message));
    await L.down(g.key).catch((e) => console.error(e.message));
  }
  await db.end();
  if (fs.existsSync(OUT)) fs.unlinkSync(OUT);
  console.log("[zt] down");
}

(process.argv[2] === "down" ? down() : up()).then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  }
);
