// Lane 6 part 43: a team game being played, cut at a viewer's moment behind live (src/lib/sports/final.ts gameAt): the server's live
// lines (live-lines.ts, kept with their plays) read as they stood at `at`, so a categories week at your moment is the plays you've
// reached and never one past them. On the recorded fixtures (tests/fixtures/espn/): the cut is the sport's own walk (TeamSport.stateAt)
// at that moment, read back as saved (JSON). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { sportOf, storedGame, gameAt } = jiti("../src/lib/sports/index.ts");

const FIXTURES = [
  ["basketball/nba", require("./fixtures/espn/nba-401909093.json")],
  ["football/nfl", require("./fixtures/espn/nfl-401873105.json")],
];
const kept = (sport, summary) => JSON.parse(JSON.stringify(storedGame(sport, summary, { plays: true })));
/** The moments of the game's plays, in order (the final's correction aside). */
const moments = (sport, summary) => sport.timeline(summary).filter((p) => !p.final && p.at).map((p) => Date.parse(p.at));

for (const [league, summary] of FIXTURES) {
  const sport = sportOf(league);
  test(`${league}: cut mid-game, the lines and score are the sport's own walk to that moment, never final`, () => {
    const g = kept(sport, summary);
    const ms = moments(sport, summary);
    for (const k of [Math.floor(ms.length / 4), Math.floor(ms.length / 2), Math.floor((ms.length * 3) / 4)]) {
      const at = ms[k];
      const cut = gameAt(g, at);
      const want = sport.stateAt(summary, at);
      assert.equal(cut.final, false);
      assert.deepEqual(cut.lines, want.lines, `lines at play ${k}`);
      assert.deepEqual(Object.fromEntries(cut.sides.map((s) => [s.id, s.score])), want.score, `score at play ${k}`);
      assert.ok(cut.plays.every((p) => Date.parse(p.at) <= at));
      assert.equal(cut.periods, undefined, "no period's end said from a cut");
    }
  });
  test(`${league}: before the first play, level and no lines; past the last play of a final, the final itself`, () => {
    const g = kept(sport, summary);
    const ms = moments(sport, summary);
    const before = gameAt(g, ms[0] - 1);
    assert.deepEqual(before.lines, {});
    assert.ok(before.sides.every((s) => s.score === 0));
    assert.equal(before.plays.length, 0);
    assert.equal(gameAt(g, ms[ms.length - 1] + 60_000), g);
  });
}

test("a game kept without its plays can't be cut: nothing of it is told", () => {
  const g = { final: false, sides: [{ id: "1", score: 40 }, { id: "2", score: 38 }], lines: { a: { PTS: 12 } }, people: {} };
  assert.equal(gameAt(g, Date.now()), null);
});

test("a play with no time ends the walk, as the sport's reduce does", () => {
  const g = {
    final: false,
    sides: [{ id: "1", score: 4 }, { id: "2", score: 0 }],
    lines: {},
    people: {},
    plays: [
      { id: "a", at: "2026-12-21T12:00:00Z", period: 1, half: null, unit: null, team: "1", score: { 1: 2, 2: 0 }, deltas: { p1: { PTS: 2, FGM: 1 } } },
      { id: "b", at: null, period: 1, half: null, unit: null, team: "1", score: { 1: 4, 2: 0 }, deltas: { p1: { PTS: 2, FGM: 1 } } },
      { id: "c", at: "2026-12-21T12:01:00Z", period: 1, half: null, unit: null, team: "2", deltas: { p2: { REB: 1 } } },
    ],
  };
  const cut = gameAt(g, Date.parse("2026-12-21T12:05:00Z"));
  assert.deepEqual(cut.lines, { p1: { PTS: 2, FGM: 1 } });
  assert.deepEqual(cut.sides, [{ id: "1", score: 2 }, { id: "2", score: 0 }]);
});
