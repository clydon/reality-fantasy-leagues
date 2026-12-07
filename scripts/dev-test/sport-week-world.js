// Dev-only: a stand-in sports world for the league pages (docs/PLAN-sport-show.md), shared by check-sport-week.js and
// walkthrough.js. Two ZT leagues served by fake-espn.js (by the x-gys-sports header: the real ESPN is never asked):
//   football/zt-week  four teams in one conference of two divisions (ZTW East: Eagles, Cowboys, Giants; ZTW North: Jets). The
//                     Eagles are on now at the Jets; next the Cowboys visit the Eagles (in two days); the Giants host the Cowboys
//                     in three (its time not set: TBD); last week the Eagles beat the Giants; the Cowboys host the Jets next week; the Eagles
//                     visit the Giants the week after.
//   baseball/zt-week  the Yankees host the Orioles three days running (a series, after two finals last month), then visit the Red Sox.
// On new-fixture.js's couch: alex follows the Eagles, riley the Cowboys, jordan the Giants.
//
//   const world = require("./sport-week-world");
//   const w = await world.up(pool, fixture);   // cleans, starts the stand-in, makes the leagues' shows, the follows
//   const w = await world.up(pool, fixture, { boxes: true });   // ...and the football's past weeks played, each with a box score
//                                     (the Players tab's stretches: Last week, Last 4 weeks; off by default, so the standings and
//                                     schedules other checks read stay as they are)
//   ... w.headers (send them with every browser and API call), w.who.alex.call(...) ...
//   await w.close(); await world.cleanup(pool);
//
// Rows: the leagues' (shows, seasons, games, events, follows, chat, suggestions) and the stand-in's cache rows; cleanup removes them.
// The couch itself is new-fixture.js's: bring it up and down around this.
const path = require("path");
const fakeEspn = require("./fake-espn");
const { api: signIn } = require("./browser");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });

const FB = "football/zt-week";
// A daily sport for a team's month calendar (slice 3b): the ZT Yankees host the ZT Orioles three days running (a series), then visit
// the ZT Red Sox.
const MB = "baseball/zt-week";
const LEAGUES = [FB, MB];
const H = 3600_000;
const D = 24 * H;
const now = Date.now();
const at = (ms) => new Date(Math.round((now + ms) / 60_000) * 60_000).toISOString();
// Stand-in players with readable made-up names ("ZT Cal Hartley"), so a screen that says a last name reads as one.
const FIRST = ["Ace", "Bo", "Cal", "Dez", "Eli", "Finn", "Gus", "Hank", "Ike", "Jax", "Kip", "Lou"];
const LAST = ["Archer", "Bellamy", "Calloway", "Dunmore", "Ellery", "Fairbanks", "Galloway", "Hartley", "Iverson", "Jessup", "Kincaid", "Langford", "Merriweather", "Northcott", "Oakley", "Pemberton", "Quill", "Ransome", "Sterling", "Thatcher", "Underwood", "Vance", "Whitlock", "Yardley"];
const roster = (base, positions) =>
  positions.map((p, i) => {
    const k = Number(base) + i;
    return { id: `${base}${i}`, name: `ZT ${FIRST[k % FIRST.length]} ${LAST[(k * 7) % LAST.length]}`, position: p };
  });
const TEAMS = [
  { id: "9311", name: "ZT Eagles", short: "Eagles", location: "ZT Philadelphia", abbreviation: "ZPHI", league: FB, color: "004c54", roster: roster("93110", ["QB", "WR", "RB"]) },
  { id: "9312", name: "ZT Cowboys", short: "Cowboys", location: "ZT Dallas", abbreviation: "ZDAL", league: FB, color: "041e42", roster: roster("93120", ["QB", "WR", "RB"]) },
  { id: "9313", name: "ZT Giants", short: "Giants", location: "ZT New York", abbreviation: "ZNYG", league: FB, color: "0b2265", roster: roster("93130", ["QB", "WR", "RB"]) },
  { id: "9314", name: "ZT Jets", short: "Jets", location: "ZT New Jersey", abbreviation: "ZNYJ", league: FB, color: "125740", roster: roster("93140", ["QB", "WR", "RB"]) },
];
const EVENTS = [
  { league: FB, id: "93201", at: at(-7 * D), home: "9311", away: "9313", state: "post", score: [24, 17] },
  { league: FB, id: "93202", at: at(-1 * H), home: "9314", away: "9311", state: "in", score: [10, 14], records: ["5-5", "7-3"], network: "FOX", clock: { period: 3, display: "6:41", detail: "6:41 - 3rd", possession: "9311", down: "2nd & 7" } },
  { league: FB, id: "93203", at: at(2 * D), home: "9311", away: "9312", state: "pre", records: ["7-3", "6-4"], network: "CBS", odds: { details: "ZPHI -3.5", overUnder: 44.5, spread: -3.5 } },
  { league: FB, id: "93204", at: at(3 * D), home: "9313", away: "9312", state: "pre", network: "NBC", tbd: true },
  { league: FB, id: "93205", at: at(9 * D), home: "9312", away: "9314", state: "pre" },
  // The Eagles' game after next: two left, so their season call is suggested (More to play).
  { league: FB, id: "93206", at: at(16 * D), home: "9313", away: "9311", state: "pre" },
];
const MB_TEAMS = [
  { id: "9411", name: "ZT Yankees", short: "Yankees", location: "ZT Bronx", abbreviation: "ZNYY", league: MB, color: "0c2340", roster: roster("94110", ["P", "C", "SS"]) },
  { id: "9412", name: "ZT Orioles", short: "Orioles", location: "ZT Baltimore", abbreviation: "ZBAL", league: MB, color: "df4601", roster: roster("94120", ["P", "C", "SS"]) },
  { id: "9413", name: "ZT Red Sox", short: "Red Sox", location: "ZT Boston", abbreviation: "ZBOS", league: MB, color: "bd3039", roster: roster("94130", ["P", "C", "SS"]) },
];
const MB_EVENTS = [
  // Last month's two meetings, both the Yankees': the series sheet's season series (Yankees lead 2-0).
  { league: MB, id: "94191", at: at(-40 * D), home: "9411", away: "9412", state: "post", score: [5, 3] },
  { league: MB, id: "94192", at: at(-39 * D), home: "9412", away: "9411", state: "post", score: [2, 6] },
  { league: MB, id: "94201", at: at(1 * D), home: "9411", away: "9412", state: "pre" },
  { league: MB, id: "94202", at: at(2 * D), home: "9411", away: "9412", state: "pre" },
  { league: MB, id: "94203", at: at(3 * D), home: "9411", away: "9412", state: "pre" },
  { league: MB, id: "94204", at: at(5 * D), home: "9413", away: "9411", state: "pre" },
];
// One conference of two divisions, for This week's Every team (the Standings tab's table, its rows opening a team's schedule) and
// the Schedule's picker (ZTW North: the Jets alone).
const ZTW = { id: "zt-w", name: "ZTW Conference", abbreviation: "ZTW" };
const STANDINGS = {
  [FB]: {
    season: "2026",
    groups: [
      { id: "zt-w-e", name: "ZTW East", abbreviation: "EAST", parent: ZTW, teams: ["9311", "9312", "9313"] },
      { id: "zt-w-n", name: "ZTW North", abbreviation: "NORTH", parent: ZTW, teams: ["9314"] },
    ],
  },
};
function calendar() {
  const day = (ms) => `${new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/New_York" })}T08:00Z`;
  const w = now - 3 * D;
  const weeks = Array.from({ length: 18 }, (_, i) => ({ type: 2, label: `Week ${i + 1}`, from: day(w + (i - 11) * 7 * D), to: day(w + (i - 10) * 7 * D) }));
  const days = Array.from({ length: 61 }, (_, i) => day(now + (i - 30) * D).slice(0, 10));
  return {
    [FB]: { season: 2026, label: "2026", now: 2, weeks, stages: [{ type: 2, name: "Regular Season", from: weeks[0].from, to: weeks[17].to }] },
    [MB]: { season: 2026, label: "2026", now: 2, days, stages: [{ type: 2, name: "Regular Season", from: day(now - 30 * D), to: day(now + 30 * D) }] },
  };
}

async function cleanup(pool) {
  const { rows: shows } = await pool.query("SELECT id, slug FROM shows WHERE sports_league LIKE ANY($1::text[])", [LEAGUES.map((l) => `%:${l}`)]);
  if (shows.length) {
    await pool.query("DELETE FROM leagues WHERE state->'settings'->>'showId' = ANY($1::text[])", [shows.map((s) => s.slug)]);
    await pool.query("DELETE FROM season_events WHERE league = ANY($1::text[])", [LEAGUES]);
    await pool.query("DELETE FROM shows WHERE id = ANY($1::uuid[])", [shows.map((s) => s.id)]);
  }
  await pool.query("DELETE FROM sports_cache WHERE key = ANY($1::text[])", [LEAGUES.map((l) => `filling:espn:${l}`)]);
  for (const t of ["sports_events", "team_follows", "league_follows", "sports_recordings", "league_chat_reads"]) await pool.query(`DELETE FROM ${t} WHERE league = ANY($1::text[])`, [LEAGUES]);
  for (const t of ["sports_watching", "sports_laps"]) await pool.query(`DELETE FROM ${t} WHERE league = ANY($1::text[])`, [LEAGUES]).catch(() => {});
  await pool.query("DELETE FROM chat_messages WHERE sports_league = ANY($1::text[])", [LEAGUES]);
  await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
  // Suggested's dismissals on this check's games and leagues (migration 0459).
  await pool.query("DELETE FROM sports_suggestion_dismissals WHERE key ~ '^(rivalry|call):9[34]2' OR key LIKE ANY($1::text[])", [LEAGUES.map((l) => `season:${l}:%`)]).catch(() => {});
  // Back to the app's default: held (the spoiler shield, BACKLOG 427, 2026-12-07; live until then). A check that wants scores live
  // says so itself (PUT /api/me/profile { hideSportsScores: false }).
  await pool.query("UPDATE user_settings SET hide_sports_scores = true WHERE user_id IN (SELECT id FROM \"user\" WHERE username LIKE 'zt_nd_%')");
}


/**
 * The football league's players' seasons as ESPN's by-athlete page (docs/PLAN-player-stats.md: the Players tab, a touchdown pool's
 * numbers), made up and seeded by id so every run reads the same: a quarterback passes, a back runs, a receiver catches.
 */
function leaders() {
  const cats = [
    { name: "general", names: ["gamesPlayed"] },
    { name: "passing", names: ["passingAttempts", "passingYards", "passingTouchdowns", "interceptions"] },
    { name: "rushing", names: ["rushingAttempts", "rushingYards", "rushingTouchdowns"] },
    { name: "receiving", names: ["receptions", "receivingYards", "receivingTouchdowns"] },
  ];
  const athletes = TEAMS.flatMap((t) =>
    t.roster.map((p) => {
      const k = Number(p.id) % 97;
      const gp = 8 + (k % 4);
      const v = (lo, span) => lo + ((k * 31) % span);
      const values = {
        general: [gp],
        passing: p.position === "QB" ? [v(280, 60), v(2100, 700), v(12, 10), v(3, 6)] : [0, 0, 0, 0],
        rushing: p.position === "RB" ? [v(110, 80), v(480, 400), v(3, 8)] : p.position === "QB" ? [v(20, 20), v(90, 120), v(0, 3)] : [0, 0, 0],
        receiving: p.position === "WR" ? [v(38, 30), v(520, 400), v(2, 7)] : p.position === "RB" ? [v(12, 15), v(80, 120), v(0, 3)] : [0, 0, 0],
      };
      return {
        athlete: { id: p.id, displayName: p.name, shortName: p.name.replace(/^ZT (\w)\w* /, "$1. "), teamId: t.id, teamShortName: t.abbreviation, position: { abbreviation: p.position } },
        categories: cats.map((c) => ({ name: c.name, values: values[c.name] })),
      };
    })
  );
  return { [FB]: { requestedSeason: { year: 2026, displayName: "2026" }, categories: cats, athletes } };
}

/**
 * A football box score for a past game, made up and seeded by its id: each side's quarterback throws, its back runs and catches a
 * little, its receiver catches (football.ts BOX_TABLES' labels).
 */
function boxOf(ev) {
  const out = {};
  for (const tid of [ev.home, ev.away]) {
    const t = TEAMS.find((x) => x.id === tid);
    const [qb, wr, rb] = t.roster;
    const k = (Number(ev.id) + Number(tid)) % 13;
    out[tid] = {
      tables: [
        { name: "passing", labels: ["C/ATT", "YDS", "TD", "INT"], rows: [{ id: qb.id, name: qb.name, position: "QB", stats: [`${18 + k}/${30 + k}`, String(190 + k * 11), String(1 + (k % 3)), String(k % 2)] }] },
        { name: "rushing", labels: ["CAR", "YDS", "TD"], rows: [{ id: rb.id, name: rb.name, position: "RB", stats: [String(12 + k), String(48 + k * 6), String(k % 2)] }, { id: qb.id, name: qb.name, position: "QB", stats: ["3", String(5 + k), "0"] }] },
        { name: "receiving", labels: ["REC", "YDS", "TD", "TGTS"], rows: [{ id: wr.id, name: wr.name, position: "WR", stats: [String(4 + (k % 6)), String(60 + k * 9), String((k + 1) % 2), String(7 + (k % 5))] }, { id: rb.id, name: rb.name, position: "RB", stats: [String(1 + (k % 3)), String(8 + k), "0", String(2 + (k % 3))] }] },
      ],
    };
  }
  return out;
}
/** The football's past weeks, with { boxes: true }: Weeks 8 to 10 played (Week 11's is EVENTS' first), each game with a box score. */
const PAST_FB = [
  { league: FB, id: "93181", at: at(-28 * D), home: "9312", away: "9314", state: "post", score: [20, 13] },
  { league: FB, id: "93182", at: at(-28 * D + 3 * H), home: "9311", away: "9313", state: "post", score: [31, 10] },
  { league: FB, id: "93183", at: at(-21 * D), home: "9314", away: "9313", state: "post", score: [17, 23] },
  { league: FB, id: "93184", at: at(-14 * D), home: "9313", away: "9312", state: "post", score: [14, 21] },
  { league: FB, id: "93185", at: at(-14 * D + 3 * H), home: "9311", away: "9314", state: "post", score: [27, 24] },
];

/** Cleans, starts the stand-in, makes the two leagues' shows, and signs in alex, riley and jordan, each following their team. */
async function up(pool, fixture, opts = {}) {
  await cleanup(pool);
  const fb = opts.boxes ? [...PAST_FB, ...EVENTS].map((e) => (e.state === "post" ? { ...e, box: boxOf(e) } : e)) : EVENTS;
  const espn = await fakeEspn.start({
    teams: [...TEAMS, ...MB_TEAMS],
    leagues: [{ league: FB, name: "ZT Week Football", short: "ZTWF" }, { league: MB, name: "ZT Week Baseball", short: "ZTWB" }],
    events: [...fb, ...MB_EVENTS],
    calendars: calendar(),
    standings: STANDINGS,
    leaders: leaders(),
  });
  const headers = { "x-gys-sports": espn.url };
  const { pool: appPool } = jiti("../../src/lib/server/db.ts");
  const { leagueShow } = jiti("../../src/lib/server/sports/matchup.ts");
  await leagueShow(appPool, "espn", FB, "", null, { name: "ZT Week Football", short: "ZTWF" });
  await leagueShow(appPool, "espn", MB, "", null, { name: "ZT Week Baseball", short: "ZTWB" });
  const who = {};
  for (const [name, team] of [["alex", "9311"], ["riley", "9312"], ["jordan", "9313"]]) {
    who[name] = await signIn({ user: fixture.username(name), pass: fixture.PASSWORD, headers });
    const f = await who[name].call("POST", "/api/sports/follow", { league: FB, team, follow: true });
    if (f.status !== 200) throw new Error(`${name} couldn't follow ${team}: ${f.status}`);
  }
  return {
    espn,
    headers,
    who,
    close: async () => {
      await espn.close();
      await appPool.end?.().catch(() => {});
    },
  };
}

module.exports = { FB, MB, LEAGUES, TEAMS, EVENTS, PAST_FB, MB_TEAMS, MB_EVENTS, STANDINGS, H, D, now, at, calendar, boxOf, cleanup, up };
