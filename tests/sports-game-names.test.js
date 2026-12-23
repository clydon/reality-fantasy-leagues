// A matchup's name keeps to its own league (src/lib/server/sports/game-names.ts, and who's watching now: watching-now.ts): a team's id is its
// league's own, so two leagues' games read together never take each other's names (the live test of 2026-12-22: Kings at Wild was "Pistons
// at Hornets" beside an NBA game).
// The database is a stand-in, and so is the provider. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const { pool } = jiti("../src/lib/server/db.ts");
const { sportsGameNames } = jiti("../src/lib/server/sports/game-names.ts");
const { watchingNow } = jiti("../src/lib/server/watching-now.ts");

const TEAMS = {
  "basketball/nba": [["8", "Detroit Pistons", "Pistons"], ["30", "Charlotte Hornets", "Hornets"], ["27", "Washington Wizards", "Wizards"], ["28", "Toronto Raptors", "Raptors"]],
  "hockey/nhl": [["8", "Los Angeles Kings", "Kings"], ["30", "Minnesota Wild", "Wild"]],
};
const provider = { id: "espn", teams: async (league) => ({ teams: TEAMS[league].map(([id, name, short]) => ({ id, name, also: [short] })) }), calendar: async () => null };
const row = (season, league, away, home) => {
  const side = ([id, name], at) => ({ id, name, abbreviation: name.slice(0, 3).toUpperCase(), home: at });
  return { season_id: season, key: `espn:${league}:season:${home[0]}:2026`, provider: "espn", league, regular_through: null, episode: 1, teams: [side(home, true), side(away, false)], starts_at: "2026-12-23T01:00:00Z", note: null };
};

test("two leagues' games at once: each matchup by its own league's teams", async (t) => {
  const nba = TEAMS["basketball/nba"];
  const nhl = TEAMS["hockey/nhl"];
  const rows = [row("s-nba", "basketball/nba", nba[3], nba[2]), row("s-nhl", "hockey/nhl", nhl[0], nhl[1])];
  const was = pool.query;
  t.after(() => (pool.query = was));
  for (const order of [rows, [...rows].reverse()]) {
    pool.query = async (sql) => ({ rows: /sports_matchups/.test(sql) ? order : [] });
    const names = await sportsGameNames(["s-nba", "s-nhl"], [provider]);
    assert.equal(names.get("s-nhl")[1].short, "Kings at Wild");
    assert.equal(names.get("s-nba")[1].short, "Raptors at Wizards");
  }
});

test("two of the couch watching two leagues' games: each game by its own league's teams", async (t) => {
  const watched = (who, league, away, home) => ({ user_id: who, name: who, league, game_id: `g-${who}`, live: true, teams: [home, away].map(([id, name]) => ({ id, name })), event_name: `${away[1]} at ${home[1]}` });
  const nba = TEAMS["basketball/nba"];
  const nhl = TEAMS["hockey/nhl"];
  const rows = [watched("sam", "basketball/nba", nba[3], nba[2]), watched("riley", "hockey/nhl", nhl[0], nhl[1])];
  const was = pool.query;
  t.after(() => (pool.query = was));
  for (const order of [rows, [...rows].reverse()]) {
    pool.query = async (sql) => ({ rows: /sports_watching/.test(sql) ? order : [] });
    const now = await watchingNow({ id: "alex" }, "couch", [provider]);
    assert.deepEqual(Object.fromEntries(now.map((x) => [x.name, x.what])), { sam: "Raptors at Wizards", riley: "Kings at Wild" });
  }
});
