// A team's season a game for the stats panel (src/lib/sports/season-averages.ts): ESPN's team statistics answer read to the numbers the
// rows read (its own and its opponents'), and two teams' seasons as the panel's two-sided rows in the sport's words. No server, no
// database; the answer is made in ESPN's shape here (results.stats.categories, results.opponent), its names as ESPN's.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = jiti("../src/lib/sports/season-averages.ts");

const cats = (o) => Object.entries(o).map(([name, stats]) => ({ name, stats: Object.entries(stats).map(([n, value]) => ({ name: n, value, displayValue: String(value) })) }));
const answer = (own, opp = {}) => ({ results: { stats: { categories: cats(own) }, opponent: cats(opp) } });

const KC = answer(
  {
    passing: { totalPointsPerGame: 24.5, yardsPerGame: 386.6, netPassingYardsPerGame: 257.2, sacks: 16, teamGamesPlayed: 13, completionPct: 65.1 },
    rushing: { rushingYardsPerGame: 121.9, totalPointsPerGame: 24.5 },
    miscellaneous: { firstDowns: 269, thirdDownConvPct: 43.21, redzoneTouchdownPct: 57.45, possessionTimeSeconds: 22636, totalTakeaways: 16, totalGiveaways: 12, totalPenalties: 93, totalPenaltyYards: 840 },
    defensive: { sacks: 27, totalTackles: 941 },
  },
  { passing: { totalPointsPerGame: 19.2, yardsPerGame: 301.4, completionPct: 60.1 } }
);
const PHI = answer(
  {
    passing: { totalPointsPerGame: 18.8, yardsPerGame: 280.2, netPassingYardsPerGame: 191, sacks: 30, teamGamesPlayed: 13 },
    rushing: { rushingYardsPerGame: 89.2 },
    miscellaneous: { firstDowns: 221, thirdDownConvPct: 35.5, redzoneTouchdownPct: 49.1, possessionTimeSeconds: 21800, totalTakeaways: 11, totalGiveaways: 17, totalPenalties: 80, totalPenaltyYards: 700 },
    defensive: { sacks: 19 },
  },
  { passing: { totalPointsPerGame: 26.2, yardsPerGame: 378.2 } }
);

test("the answer is read to what the rows read: games, the team's own, a defence's sacks apart from sacks taken, its opponents'", () => {
  const s = S.readTeamSeason(KC);
  assert.equal(s.games, 13);
  assert.equal(s.values.totalPointsPerGame, 24.5);
  assert.equal(s.values["sacks.defensive"], 27);
  assert.equal(s.values["opp.totalPointsPerGame"], 19.2);
  // Nothing the rows don't read (a completion rate, tackles, the opponents' others).
  assert.equal(s.values.completionPct, undefined);
  assert.equal(s.values.totalTackles, undefined);
  assert.equal(s.values["opp.completionPct"], undefined);
  assert.equal(S.readTeamSeason({}), null);
});

test("two seasons as the panel's rows: the three that lead, then Offense, Defense, Discipline, away then home", () => {
  const rows = S.seasonRows("football/nfl", S.readTeamSeason(PHI), S.readTeamSeason(KC));
  const by = Object.fromEntries(rows.map((r) => [r.key, r]));
  assert.deepEqual(rows.filter((r) => r.group === "lead").map((r) => r.label), ["Total yards a game", "Takeaways a game"]);
  assert.deepEqual(by.points.shown, ["18.8", "24.5"]);
  assert.deepEqual(by.totalYards.shown, ["280", "387"]);
  assert.deepEqual(by.thirdDownEff.shown, ["36%", "43%"]);
  // Time with the ball a game, as a clock (22636 s over 13 games: 29:01).
  assert.equal(by.possessionTime.shown[1], "29:01");
  // What the defence allows and the turnovers given are fewer-is-better; sacks a game are the defence's own.
  assert.equal(by.pointsAllowed.lower, true);
  assert.deepEqual(by.pointsAllowed.shown, ["26.2", "19.2"]);
  assert.equal(by.giveaways.lower, true);
  assert.deepEqual(by.sacks.shown, ["1.5", "2.1"]);
  assert.deepEqual(by.totalPenaltiesYards.shown, ["6.2", "7.2"]);
});

test("a sport without rows, or a side without a season, gives none", () => {
  assert.deepEqual(S.seasonRows("baseball/mlb", S.readTeamSeason(KC), S.readTeamSeason(PHI)), []);
  assert.deepEqual(S.seasonRows("football/nfl", null, S.readTeamSeason(PHI)), []);
});
