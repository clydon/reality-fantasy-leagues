// Dev-only: a categories season on a sport's live watch along (lane 6 part 40, S4's chip and door; tools/game-types/catalog.cjs
// `categories`). sports-cats-world.js's seasons are the gameplay bench's (provider zt-gb), which no live view reads: this takes one
// of its worlds and links the season's next week to a stand-in ESPN game under way (fake-espn.js), so the week's game has a matchup to
// watch and the couch's games on it are the season's:
//   - its next week's game (season_events, the first episode not final) relinked to the stand-in's event (espn, its --link league:
//     the local `nba` show holds espn:basketball/nba, so the world is up on basketball/wnba), begun 40 minutes ago, the 3rd quarter;
//   - basketball (lane 6 part 42, S4's live line): the stand-in serves the game's plays so far as ESPN writes them (fake-espn.js
//     basketballPlays, seeded, adding up to the header's score, with a box of who's on each side), on athletes that are the season's castaways: each season_cast row
//     given an espn provider id (976xxxx; the stand-in's league), half on each side, so a live line is the plays added up and the
//     week's categories so far are read (MatchupLogic.weekSoFar); `down` takes the espn ids off again. Baseball: header and clock only;
//   - the two teams real WNBA ones (names, abbreviations, colours, ESPN's logos), for the matchup's header; on a baseball league
//     (sports-cats-world.js --games=roto: MLB's, on baseball/mlb, which no local show holds) two MLB teams, the 5th inning;
//   - with --pre (lane 6 part 41, the watch along's empty court): the game not begun, its start in two hours (its summary its header
//     and ESPN's predictor, as a game's is before its start).
// world.json gets the stand-in's header (x-gys-sports), `events.live` and the game's `event`, for sports-types-shots.js:
//
//   BASE=http://localhost:3028 node scripts/dev-test/sports-cats-world.js up --games=h2h --link=basketball/wnba [--shown=ann]
//   node scripts/dev-test/sports-cats-live.js up [--world=.ui-atlas/sports-cats/world.json] [--game=h2h|roto] [--pre]   (runs until stopped)
//   node scripts/dev-test/sports-types-shots.js --world=.ui-atlas/sports-cats/world.json --league=basketball/wnba --who=ann
//        --views=live-h2h,door-h2h --clock=live
//   node scripts/dev-test/sports-cats-live.js down     the week's game put back as the bench made it, the stand-in's row gone
//   node scripts/dev-test/sports-cats-world.js down    then the world
//
// Needs the lane's local database (.env.local); zt-gb seasons only (refuses any other). Waits for its line starting "Up (".
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { Pool } = require("pg");
const fakeEspn = require("./fake-espn");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const WORLD = arg("world", ".ui-atlas/sports-cats/world.json");
const KEY = arg("game", "h2h");
const EVENT = "975001";
const PRE = process.argv.includes("--pre");
const KINDS = {
  basketball: {
    word: "WNBA",
    logo: (abbr) => `https://a.espncdn.com/i/teamlogos/wnba/500/${abbr.toLowerCase()}.png`,
    teams: [
      { id: "9751", name: "Minnesota Lynx", short: "Lynx", location: "Minnesota", abbreviation: "MIN", color: "236192", alternateColor: "0c2340" },
      { id: "9752", name: "New York Liberty", short: "Liberty", location: "New York", abbreviation: "NY", color: "6eceb2", alternateColor: "000000" },
    ],
    score: [58, 61],
    clock: { period: 3, display: "4:12", detail: "4:12 - 3rd" },
    when: "the 3rd quarter",
  },
  baseball: {
    word: "MLB",
    logo: (abbr) => `https://a.espncdn.com/i/teamlogos/mlb/500/${abbr.toLowerCase()}.png`,
    teams: [
      { id: "9753", name: "Chicago Cubs", short: "Cubs", location: "Chicago", abbreviation: "CHC", color: "0e3386", alternateColor: "cc3433" },
      { id: "9754", name: "St. Louis Cardinals", short: "Cardinals", location: "St. Louis", abbreviation: "STL", color: "c41e3a", alternateColor: "0c2340" },
    ],
    score: [4, 2],
    clock: { period: 5, display: "", detail: "Top 5th" },
    when: "the 5th inning",
  },
};

async function up() {
  const w = JSON.parse(fs.readFileSync(WORLD, "utf8"));
  const g = w.games[KEY];
  if (!g) throw new Error(`No game ${KEY} in ${WORLD}`);
  const league = g.league;
  const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const { rows: zt } = await db.query("SELECT 1 FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1 AND s.slug LIKE 'zt-gb-%'", [g.seasonId]);
  if (!zt.length) throw new Error("Not a zt-gb season: refused");
  // The season's next week: its first game not final.
  const { rows } = await db.query(
    `SELECT e.episode, e.provider, e.league, e.event_id, e.starts_at, e.name FROM season_events e
       LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
      WHERE e.season_id = $1 AND NOT COALESCE(f.final, false) ORDER BY e.episode LIMIT 1`,
    [g.seasonId]
  );
  const next = rows[0];
  if (!next) throw new Error("Every week is played: bring the world up with --completed below its --events");
  const kind = KINDS[league.split("/")[0]] ?? KINDS.basketball;
  const kick = new Date(Date.now() + (PRE ? 2 * 60 : -40) * 60_000);
  const [away, home] = kind.teams;
  // Basketball on: the season's castaways are the game's athletes (an espn id each, alternately on each side), the plays theirs.
  let plays = null;
  let box = null;
  if (!PRE && kind === KINDS.basketball) {
    const { rows: cast } = await db.query("SELECT id, name FROM season_cast WHERE season_id = $1 ORDER BY sort_order, name", [g.seasonId]);
    const people = cast.map((c, i) => ({ id: `976${String(i + 1).padStart(4, "0")}`, name: c.name, row: c.id }));
    const sides = kind.teams.map((t, k) => ({ id: t.id, people: people.filter((_, i) => i % 2 === k) }));
    // Each on their side's team (its name: a game's "yours on it" reads a castaway's team), the bench's own none.
    for (const [k, t] of sides.entries()) for (const x of t.people) await db.query("UPDATE season_cast SET provider_ids = COALESCE(provider_ids, '{}'::jsonb) || jsonb_build_object('espn', $2::text), tribe_name = $3 WHERE id = $1 AND tribe_name IS NULL", [x.row, x.id, kind.teams[k].name]);
    plays = fakeEspn.basketballPlays({ teams: sides, score: [kind.score[1], kind.score[0]], from: kick.getTime(), to: Date.now() - 60_000, period: kind.clock.period, clock: kind.clock.display });
    // Its box score too (who's on each side; the server keeps a live game's lines only with one, as ESPN's always has): each
    // athlete's points, the plays' own.
    const pts = new Map();
    for (const p of plays) if (p.scoringPlay) pts.set(p.participants[0].athlete.id, (pts.get(p.participants[0].athlete.id) ?? 0) + p.scoreValue);
    box = Object.fromEntries(sides.map((t) => [t.id, { labels: ["PTS"], rows: t.people.map((x) => ({ id: x.id, name: x.name, position: "G", stats: [String(pts.get(x.id) ?? 0)] })) }]));
  }
  const espn = await fakeEspn.start({
    teams: kind.teams.map((t) => ({ ...t, league, logo: kind.logo(t.abbreviation), roster: [] })),
    leagues: [{ league, name: kind.word, short: kind.word }],
    events: [PRE ? { league, id: EVENT, at: kick.toISOString(), home: home.id, away: away.id, state: "pre", predictor: { home: 54.2, away: 45.8 } } : { league, id: EVENT, at: kick.toISOString(), home: home.id, away: away.id, state: "in", score: kind.score, clock: kind.clock, ...(plays ? { plays, box } : {}) }],
  });
  const teams = [{ id: home.id, name: home.name, home: true }, { id: away.id, name: away.name, home: false }];
  await db.query("UPDATE season_events SET provider = 'espn', league = $3, event_id = $4, starts_at = $5, name = $6, teams = $7 WHERE season_id = $1 AND episode = $2", [g.seasonId, next.episode, league, EVENT, kick, `${away.short} at ${home.short}`, JSON.stringify(teams)]);
  await db.query(
    `INSERT INTO sports_events (provider, league, event_id, name, starts_at, state, teams) VALUES ('espn', $1, $2, $3, $4, $6, $5)
     ON CONFLICT (provider, league, event_id) DO UPDATE SET starts_at = EXCLUDED.starts_at, state = EXCLUDED.state, final = false, teams = EXCLUDED.teams, updated_at = now()`,
    [league, EVENT, `${away.name} at ${home.name}`, kick, JSON.stringify(teams.map((t) => (PRE ? t : { ...t, score: t.home ? kind.score[0] : kind.score[1] }))), PRE ? "pre" : "in"]
  );
  g.event = EVENT;
  g.was = { episode: next.episode, provider: next.provider, league: next.league, event_id: next.event_id, starts_at: next.starts_at, name: next.name };
  w.events = { ...(w.events ?? {}), live: EVENT };
  w.headers = { ...(w.headers ?? {}), "x-gys-sports": espn.url };
  fs.writeFileSync(WORLD, JSON.stringify(w, null, 2));
  await db.end();
  console.log(`Up (${WORLD}): week ${next.episode} of ${KEY} is ${away.short} at ${home.short} (${league} ${EVENT}), ${PRE ? "starting in two hours" : kind.when}${plays ? `, ${plays.length} plays` : ""}, on ${espn.url}. Ctrl+C ends the stand-in.`);
}

async function down() {
  const w = JSON.parse(fs.readFileSync(WORLD, "utf8"));
  const g = w.games[KEY];
  const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  if (g?.was) {
    const v = g.was;
    await db.query("UPDATE season_events SET provider = $3, league = $4, event_id = $5, starts_at = $6, name = $7, teams = NULL WHERE season_id = $1 AND episode = $2 AND event_id = $8", [g.seasonId, v.episode, v.provider, v.league, v.event_id, v.starts_at, v.name, EVENT]);
    delete g.was;
    delete g.event;
  }
  if (g?.seasonId) await db.query("UPDATE season_cast SET provider_ids = provider_ids - 'espn', tribe_name = NULL WHERE season_id = $1 AND provider_ids ? 'espn' AND provider_ids->>'espn' LIKE '976%'", [g.seasonId]);
  await db.query("DELETE FROM sports_events WHERE provider = 'espn' AND event_id = $1 AND (name LIKE '%Lynx at %Liberty' OR name LIKE '%Cubs at %Cardinals')", [EVENT]);
  if (w.events) delete w.events.live;
  if (w.headers) delete w.headers["x-gys-sports"];
  fs.writeFileSync(WORLD, JSON.stringify(w, null, 2));
  await db.end();
  console.log("[zt] down: the week's game put back");
}

if (process.argv[2] === "down") down().then(() => process.exit(0), (e) => (console.error(e), process.exit(1)));
else up().catch((e) => (console.error(e), process.exit(1)));
