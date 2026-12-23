// The matchup screen's read of a game (src/lib/sports/matchup-game.ts; docs/design-round/redesign-map.md piece 1): an ESPN summary, as
// the live proxy keeps it, read into the two teams with their records, scores and line score, the game's team stats grouped (the three
// that lead, then Offense, Defense, Discipline), each side's leaders (the game's from its box score; the season's before kickoff) and
// the predictor's split. Read on the 2025 tape's game 401772510 when the tape is on this machine (skipped otherwise), and on small
// summaries shaped as the stand-in serves them.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const M = jiti("../src/lib/sports/matchup-game.ts");

const TAPE = path.join(os.homedir(), "rfl-tapes", "sports", "football-nfl-2025", "summaries", "401772510.json.gz");

test("a final on the tape: teams away then home, records, the line score, team stats and the game's leaders", { skip: !fs.existsSync(TAPE) && "the 2025 tape isn't on this machine" }, () => {
  const g = M.matchupGameOf(JSON.parse(zlib.gunzipSync(fs.readFileSync(TAPE))), "401772510");
  assert.equal(g.state, "post");
  assert.deepEqual(g.sides.map((s) => [s.name, s.home, s.score, s.record, s.winner]), [["Cowboys", false, 20, "0-1", false], ["Eagles", true, 24, "1-0", true]]);
  assert.deepEqual(g.sides.map((s) => s.lines), [[7, 13, 0, 0], [7, 14, 3, 0]]);
  // The lines add to the score.
  for (const s of g.sides) assert.equal(s.lines.reduce((a, b) => a + b, 0), s.score);
  assert.deepEqual(g.stats.filter((r) => r.group === "lead").map((r) => r.key), ["totalYards", "turnovers"]);
  const third = g.stats.find((r) => r.key === "thirdDownEff");
  assert.equal(typeof third.value[0], "number");
  const top = g.stats.find((r) => r.key === "possessionTime");
  assert.equal(top.value[0] + top.value[1], 60 * 60, "the two sides' time with the ball is the game's hour");
  assert.ok(g.stats.find((r) => r.key === "turnovers").lower);
  assert.equal(g.leadersOf, "game");
  const passing = g.leaders.find((r) => r.key === "passing");
  assert.equal(passing.sides[0].name, "Prescott");
  assert.equal(passing.sides[0].stat, "188 yds");
  assert.equal(passing.sides[0].line, "21/34");
  // Everyone's yards, the leaders' among them, whoever leads (a question's two people's numbers: asks.tsx).
  for (const r of g.leaders) for (const l of r.sides) assert.equal(g.yards[r.key][l.id], l.value);
  assert.ok(Object.keys(g.yards.receiving).length > 10);
  // The same people by name, for a list that knows yours by name alone (lane 6 part 62).
  assert.equal(g.yardsByName.passing["dak prescott"], 188);
  assert.equal(g.predictor, null);
});

const competitor = (id, name, homeAway, extra = {}) => ({ homeAway, team: { id, name, displayName: `City ${name}`, abbreviation: name.slice(0, 3).toUpperCase(), color: "112233" }, ...extra });

test("before kickoff: no stats, the season's leaders and the predictor's split", () => {
  const summary = {
    header: { competitions: [{ id: "9", date: "2026-12-20T18:00Z", status: { type: { state: "pre", shortDetail: "12/20 - 1:00 PM EST" } }, competitors: [competitor("1", "Giants", "home", { record: [{ type: "total", summary: "8-3" }] }), competitor("2", "Cowboys", "away", { record: [{ type: "total", summary: "6-5" }] })] }] },
    leaders: [{ team: { id: "2" }, leaders: [{ name: "passingYards", leaders: [{ displayValue: "3,054 YDS, 21 TD, 8 INT", value: 3054, athlete: { id: "a", displayName: "Dak Prescott", jersey: "4", position: { abbreviation: "QB" } } }] }] }],
    predictor: { homeTeam: { id: "1", gameProjection: "61.2" }, awayTeam: { id: "2", gameProjection: "38.8" } },
  };
  const g = M.matchupGameOf(summary, "9");
  assert.equal(g.state, "pre");
  assert.deepEqual(g.sides.map((s) => s.name), ["Cowboys", "Giants"]);
  assert.deepEqual(g.stats, []);
  assert.deepEqual(g.yards, {});
  assert.equal(g.leadersOf, "season");
  assert.equal(g.leaders[0].sides[0].stat, "3,054 yds");
  assert.equal(g.leaders[0].sides[0].line, "21 TD · 8 INT");
  assert.equal(g.leaders[0].sides[1], null);
  assert.deepEqual(g.predictor, [39, 61]);
});

test("surnames keep a two-word surname and a suffix, as the page's castName does (lane 6 part 26)", () => {
  assert.equal(M.surname("Amon-Ra St. Brown"), "St. Brown");
  assert.equal(M.surname("Kenneth Walker III"), "Walker III");
  assert.equal(M.surname("Saquon Barkley"), "Barkley");
});

test("a summary without two teams is nothing", () => {
  assert.equal(M.matchupGameOf({ header: { competitions: [{ competitors: [] }] } }, "1"), null);
});

test("a player's surname is the provider's last name with what follows it, never a two-word first name's second word (lane 6 part 53)", () => {
  const { surname } = jiti("../src/lib/sports/matchup-game.ts");
  // The big 4's rosters: the first word alone isn't the first name.
  assert.equal(surname("J. Michael Sturdivant", "Sturdivant"), "Sturdivant");
  assert.equal(surname("John Michael Gyllenborg", "Gyllenborg"), "Gyllenborg");
  assert.equal(surname("Yanic Konan Niederhauser", "Niederhauser"), "Niederhauser");
  // A suffix after the last name stays ("Schmitz Jr.", "Cook III"); a two-word last name is whole ("St. Brown").
  assert.equal(surname("John Michael Schmitz Jr.", "Schmitz"), "Schmitz Jr.");
  assert.equal(surname("James Cook III", "Cook"), "Cook III");
  assert.equal(surname("Amon-Ra St. Brown", "St. Brown"), "St. Brown");
  // A provider with no last name, or one the full name doesn't hold: everything after the first name, as before.
  assert.equal(surname("John Michael Gyllenborg"), "Michael Gyllenborg");
  assert.equal(surname("Patrick Mahomes", null), "Mahomes");
  assert.equal(surname("Patrick Mahomes", "Mahomes II"), "Mahomes");
  assert.equal(surname("Neymar", "Neymar"), "Neymar");
});
