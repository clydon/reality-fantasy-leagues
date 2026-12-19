// Questions on one game (src/lib/sports/game-asks.ts; docs/design-round/matchup-r2-spec.md): the offers a team sport's game makes
// before it starts (the total from its line, else the sport's points a game; its first part's winner; the most of a stat with two
// leaders), each a valid one-game spec with its picks shown as made that's never read as a Call it; and how each came out from the
// final the screen has. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { gameAsks, askSpec, askIdOf, askResult, totalLine, moreThan } = jiti("../src/lib/sports/game-asks.ts");
const { pickedKindOf } = jiti("../src/lib/sports/fan-call.ts");
const { sportOf, specContextOf } = jiti("../src/lib/sports/index.ts");
const Spec = require("../src/lib/game/game-spec/index.js");

const sides = [
  { id: "buf", name: "Bills" },
  { id: "kc", name: "Chiefs" },
];

test("a football game's offers: the total from its line, the 1st half, the most with two leaders", () => {
  const asks = gameAsks("football/nfl", { sides, total: 44.5, most: { stat: "PYDS", words: "passing yards", people: [{ id: "espn:1", name: "Allen" }, { id: "espn:2", name: "Mahomes" }] } });
  assert.deepEqual(asks.map((a) => a.id), ["total", "part.h1", "most.PYDS"]);
  const [total, half, most] = asks;
  assert.equal(total.ask, "More than 44 points in all?");
  assert.deepEqual(total.answers.map((a) => [a.value, a.label]), [["over", "Yes"], ["under", "No"]]);
  assert.equal(total.line, 44.5);
  assert.equal(half.ask, "Who scores more in the 1st half?");
  assert.deepEqual(half.answers.map((a) => a.value), ["buf", "kc"]);
  assert.deepEqual(half.periods, [1, 2]);
  assert.equal(most.ask, "Most passing yards?");
  // A whole-number line becomes the half point over it, said as the number: nobody reads a half, nobody pushes.
  assert.equal(totalLine("football/nfl", 44), 44.5);
  assert.equal(moreThan(44.5), 44);
});

test("no line: the sport's points a game; other sports' words and parts; none for a race or a bout", () => {
  const nfl = gameAsks("football/nfl", { sides });
  assert.match(nfl[0].ask, /^More than \d+ points in all\?$/);
  const nhl = gameAsks("hockey/nhl", { sides, total: 6 });
  assert.equal(nhl[0].ask, "More than 6 goals in all?");
  assert.equal(nhl[1].ask, "Who scores more in the 1st period?");
  const mlb = gameAsks("baseball/mlb", { sides, total: 8.5 });
  assert.equal(mlb[0].ask, "More than 8 runs in all?");
  assert.equal(mlb[1].ask, "Who scores more in the first 5 innings?");
  // One leader isn't a choice: no most.
  assert.equal(gameAsks("football/nfl", { sides, most: { stat: "PYDS", words: "passing yards", people: [{ id: "espn:1", name: "Allen" }] } }).length, 2);
  assert.deepEqual(gameAsks("racing/f1", { sides }), []);
});

test("each offer's spec passes our check, shows picks as made, is found again by its id, and is never a Call it", () => {
  const asks = gameAsks("football/nfl", { sides, total: 44.5, most: { stat: "PYDS", words: "passing yards", people: [{ id: "espn:1", name: "Allen" }, { id: "espn:2", name: "Mahomes" }] } });
  for (const a of asks) {
    const spec = { ...askSpec("football/nfl", a), span: { from: 3, to: 3 } };
    const problems = Spec.specProblems(spec, specContextOf(sportOf("football/nfl"), "football/nfl"));
    assert.deepEqual(problems, [], `${a.id}: ${JSON.stringify(problems)}`);
    assert.equal(spec.ask.length, 1);
    assert.equal(spec.ask[0].shown, "picked");
    assert.equal(spec.ask[0].ask, a.ask);
    assert.equal(askIdOf(spec), a.id);
    assert.equal(pickedKindOf(spec), null, `${a.id} isn't a call`);
  }
  // Over more than one game, or a Pick'em's winner: not a question on one game.
  assert.equal(askIdOf({ ...askSpec("football/nfl", asks[0]), span: { from: 3, to: 5 } }), null);
  assert.equal(askIdOf({ ask: [{ id: "winner", answer: "side", shown: "picked" }], span: { from: 1, to: 1 } }), null);
});

test("how each came out, from the final the screen has", () => {
  const [total, half] = gameAsks("football/nfl", { sides, total: 44.5 });
  const final = [
    { id: "buf", score: 27, lines: [7, 10, 3, 7] },
    { id: "kc", score: 24, lines: [3, 15, 0, 6] },
  ];
  assert.equal(askResult(total, final), "over");
  assert.equal(askResult(total, [{ ...final[0], score: 20 }, final[1]]), "under");
  assert.equal(askResult(half, final), "kc");
  assert.equal(askResult(half, [{ ...final[0], lines: [7, 10, 3, 7] }, { ...final[1], lines: [10, 7, 0, 7] }]), "none");
  assert.equal(askResult(half, [{ ...final[0], lines: [7] }, { ...final[1], lines: [3] }]), null);
});
