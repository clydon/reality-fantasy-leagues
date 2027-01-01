// Points on the mid-game calls (src/lib/sports/call-points.ts; docs/design-round/calls-points.md): what a bet wins at every likelihood
// the picker can say, the steps a bet can be, a bank worked out from the answers (two open at once, none left, called off, put right
// later, at a moment behind live), and the night's table.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { SIZES, START, TAP, fits, ledgerOf, sizesOf, tableOf, topOf, winOf, addChip, CHIPS, chipsFine, chipsOf, DOUBLE, handOf, mostOf, stakeIn, sumOf } = jiti("../src/lib/sports/call-points.ts");

const MIN = 60_000;
/** A call asked at a minute of the game; `came` at another. Answers: [who, answer, bet, the minute they were at]. */
const call = (at, yes, answers, came = null, settled = null) => ({
  at: at * MIN,
  odds: { yes, no: 100 - yes },
  right: came && came !== "off" ? [came] : null,
  off: came === "off",
  settled: settled == null ? null : settled * MIN,
  answers: answers.map(([who, answer, bet, t = at + 0.2]) => ({ who, name: who, you: who === "you", answer, bet, t: t * MIN })),
});
const bank = (calls, who = "you") => ledgerOf(calls, who);

test("a win is by the odds: a coin flip as much again, a third twice it, always whole", () => {
  assert.equal(winOf(20, 50), 20);
  assert.equal(winOf(20, 33), 41);
  assert.equal(winOf(20, 67), 10);
  for (let pc = 33; pc <= 67; pc++)
    for (const bet of [1, 7, 20, 35, 50, 100, 133, 200, 1013]) {
      const w = winOf(bet, pc);
      assert.ok(Number.isInteger(w) && w >= 1, `${bet} at ${pc}`);
      assert.ok(bet < 3 || (w >= bet * 0.42 && w <= bet * 2.2), `${bet} at ${pc}: ${w}`);
      // A longer answer never wins less.
      assert.ok(pc === 33 || winOf(bet, pc - 1) >= w);
      // Rounding is worth under half a point a bet, either way: nothing to be made by picking stakes.
      assert.ok(bet === 1 || Math.abs((pc * w) / 100 - ((100 - pc) * bet) / 100) <= 0.5 * (pc / 100) + 1e-9);
    }
  assert.equal(winOf(0, 40), 0);
});

test("three sizes, half, a tap's and double; never more than there is, never a point stranded", () => {
  assert.deepEqual(SIZES, [10, TAP, 40]);
  assert.deepEqual([200, 40, 39, 20, 13, 10, 7, 0, -3].map(sizesOf), [[10, 20, 40], [10, 20, 40], [10, 20], [10, 20], [10], [10], [7], [], []]);
  assert.deepEqual([[20, 200], [40, 200], [40, 25], [20, 13], [20, 7], [10, 7], [20, 0]].map(([b, l]) => fits(b, l)), [20, 40, 20, 10, 7, 7, 0]);
});

test("nothing answered: 200, whenever they came", () => {
  assert.deepEqual({ ...bank([]), bets: null }, { bank: START, held: 0, left: START, bets: null });
  // Someone from the half on: the calls before them are nobody's of theirs.
  const calls = [call(10, 50, [["sam", "yes", 100]], "no", 20), call(90, 50, [["you", "yes", 20]], "yes", 95)];
  assert.equal(bank(calls).bank, 220);
});

test("two calls open at once: both held, still yours, and never bet twice", () => {
  const open = [call(10, 50, [["you", "yes", 100]]), call(20, 40, [["you", "yes", 50]])];
  const l = bank(open);
  assert.deepEqual([l.bank, l.held, l.left], [200, 150, 50]);
  assert.equal(l.bets.get(1).win, 75);
  // The second settles first.
  const one = [open[0], call(20, 40, [["you", "yes", 50]], "yes", 30)];
  assert.deepEqual([bank(one).bank, bank(one).left], [275, 175]);
  // A third asked for more than was left when it was made: what was left.
  const over = [...open, call(25, 50, [["you", "no", 100]])];
  assert.deepEqual([bank(over).held, bank(over).left, bank(over).bets.get(2).bet], [200, 0, 50]);
});

test("out of points: the call still counts, and what comes back can be bet again", () => {
  const calls = [call(10, 50, [["you", "yes", 200]], "no", 15), call(20, 50, [["you", "yes", 0]], "yes", 25)];
  assert.deepEqual([bank(calls).bank, bank(calls).left], [0, 0]);
  const [row] = tableOf(calls);
  assert.deepEqual([row.bank, row.right, row.of], [0, 1, 2]);
  // All in, and it came: spent again after.
  const won = [call(10, 50, [["you", "yes", 200]], "yes", 15), call(20, 50, [["you", "yes", 400]])];
  assert.deepEqual([bank(won).bank, bank(won).left], [400, 0]);
});

test("called off, or level: the bet comes back", () => {
  const calls = [call(10, 50, [["you", "yes", 100]], "off", 40)];
  assert.deepEqual([bank(calls).bank, bank(calls).left, bank(calls).bets.get(0).came], [200, 200, "back"]);
  // Off with no play to say when (its part never came): back all the same.
  assert.equal(bank([{ ...calls[0], settled: null }]).left, 200);
});

test("a result put right later puts the bank right, and never leaves less than nothing", () => {
  const after = (first) => [call(10, 50, [["you", "yes", 200]], first, 15), call(20, 50, [["you", "yes", 300]], "yes", 25)];
  assert.equal(bank(after("yes")).bank, 700);
  // The first was no after all: what was bet with its winnings was never there.
  const put = bank(after("no"));
  assert.deepEqual([put.bank, put.held, put.left, put.bets.get(1).bet], [0, 0, 0, 0]);
  // Back open (a score taken off the board): held again.
  const open = bank([call(10, 50, [["you", "yes", 50]]), call(20, 50, [["you", "yes", 20]], "yes", 25)]);
  assert.deepEqual([open.bank, open.held, open.left], [220, 50, 170]);
});

test("a changed answer is the bet it is now", () => {
  // One answer a person a call (the last), so what they'd put on the other one isn't anywhere.
  const calls = [call(10, 40, [["you", "no", 50]], "no", 15)];
  assert.equal(bank(calls).bank, 200 + winOf(50, 60));
});

test("someone behind bets with what they had at their own moment", () => {
  // Twenty minutes behind, but a moment's a moment on the game's timeline: the same calls, the same bank.
  const live = [call(10, 50, [["you", "yes", 200]], "yes", 15), call(20, 50, [["you", "yes", 400]], "no", 30)];
  assert.equal(bank(live).bank, 0);
  // At the 25th minute the second hasn't come: held, and nothing says how it goes.
  const then = [live[0], { ...live[1], right: null, settled: null }];
  assert.deepEqual([bank(then).bank, bank(then).held], [400, 400]);
});

test("a result at the very play the next call came after was known by then", () => {
  const calls = [call(10, 50, [["you", "yes", 200]], "yes", 20.4), call(20, 50, [["you", "yes", 400, 20.2]])];
  assert.equal(bank(calls).held, 400);
});

test("the table: most points, then right calls, then level; points off after them", () => {
  const calls = [
    call(10, 50, [["you", "yes", 20], ["max", "yes", 20], ["sam", "no", 20], ["ada", "no", 20], ["zoe", "yes", null]], "yes", 15),
    call(20, 50, [["max", "yes", 0], ["sam", "yes", 20], ["ada", "yes", 20], ["zoe", "yes", null]], "yes", 25),
  ];
  const rows = tableOf(calls);
  assert.deepEqual(rows.map((r) => [r.who, r.bank, r.right, r.of, r.place]), [["max", 220, 2, 2, 1], ["you", 220, 1, 1, 2], ["ada", 200, 1, 2, 3], ["sam", 200, 1, 2, 3], ["zoe", null, 2, 2, null]]);
  // Everyone level: you named first.
  const level = tableOf([call(10, 50, [["max", "yes", 20], ["you", "yes", 20]])]);
  assert.deepEqual(level.map((r) => [r.who, r.place]), [["you", null], ["max", null]], "nobody leads while everyone has the same");
  const two = tableOf([call(10, 50, [["max", "yes", 20], ["you", "yes", 20], ["sam", "no", 20]], "yes", 15)]);
  assert.deepEqual(two.map((r) => [r.who, r.place]), [["you", 1], ["max", 1], ["sam", 3]]);
  // A person's call counts for right ones and moves no points.
  const more = tableOf(calls, [{ right: ["yes"], answers: [{ who: "you", name: "you", you: true, answer: "yes" }] }]);
  assert.deepEqual(more.slice(0, 2).map((r) => [r.who, r.bank, r.right, r.place]), [["max", 220, 2, 1], ["you", 220, 2, 1]].sort((a) => (a[0] === "you" ? -1 : 1)));
});

test("computer players who sat in for a few are off the table once a friend's on it", () => {
  const alone = [1, 2, 3, 4].map((m) => call(m * 10, 50, [["you", "yes", 20], ["bot:Ada", "no", 10]], "yes", m * 10 + 5));
  assert.deepEqual(tableOf(alone).map((r) => r.who), ["you", "bot:Ada"]);
  const with_ = (n, m) => [...alone.slice(0, n), ...Array.from({ length: m }, (_, i) => call(100 + i * 10, 50, [["you", "yes", 20], ["sam", "yes", 20]], "yes", 105 + i * 10))];
  assert.deepEqual(tableOf(with_(2, 6)).map((r) => r.who).sort(), ["sam", "you"]);
  assert.deepEqual(tableOf(with_(4, 2)).map((r) => r.who).sort(), ["bot:Ada", "sam", "you"]);
});

test("somebody with no chips on any of theirs has the 200 they came with: taken back off the first one, they'd be last with nothing till the next", () => {
  const rows = tableOf([call(10, 50, [["you", "yes", 0], ["sam", "no", 20]], null, null)]);
  assert.deepEqual(rows.map((r) => [r.who, r.bank, r.place]), [["you", START, null], ["sam", START, null]]);
  assert.equal(tableOf([call(10, 50, [["you", "yes", null], ["sam", "no", 20]], null, null)]).find((r) => r.you).bank, null, "with no points to play for there's none to have");
});

test("the first few always have you", () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ who: `p${i}`, name: `P${i}`, you: i === 8, bank: 300 - i, right: 0, of: 1, place: i + 1 }));
  assert.deepEqual(topOf(rows).map((r) => r.who), ["p0", "p1", "p8"]);
  assert.deepEqual(topOf(rows.map((r, i) => ({ ...r, you: i === 1 }))).map((r) => r.who), ["p0", "p1", "p2"]);
});

test("chips add up to the most there is on one, and a chip there's less than room for is what's left of it", () => {
  const make = { chips: CHIPS };
  let pile = [];
  for (const n of [20, 20]) pile = addChip(pile, n, 200, mostOf(make));
  assert.deepEqual([pile, sumOf(pile)], [[20, 20], 40], "two 20s are 40");
  assert.equal(addChip(pile, 5, 200, mostOf(make)), pile, "and that's the most");
  assert.deepEqual(addChip([10, 20], 20, 200, 40), [10, 20, 10]);
  assert.deepEqual(addChip([20], 20, 33, 40), [20, 13], "never more than they have");
  assert.equal(mostOf({ chips: DOUBLE }), 80);
  // One from before the last day of 2026 says nothing of chips, and goes by what it was.
  assert.deepEqual([chipsOf({}), mostOf({})], [[10, 20, 40], 40]);
  assert.ok(chipsFine({}) && chipsFine(make) && !chipsFine({ chips: [50, 100, 500] }));
});

test("one tap on an answer's the middle chip; what's in hand goes on whole; a page opened again knows what was on one", () => {
  const make = { chips: CHIPS };
  assert.equal(stakeIn([], false, 200, make), 10);
  assert.equal(stakeIn([20, 20], false, 200, make), 40);
  assert.equal(stakeIn([], true, 200, make), 0, "all of it taken back off: it still counts, for nothing");
  assert.equal(stakeIn([], false, 4, make), 4);
  assert.deepEqual(handOf({ key: "a", pile: [20, 10] }, "a", 30, make), [20, 10]);
  assert.deepEqual(handOf({ key: "a", pile: [20, 10] }, "b", null, make), [], "another question's an empty hand");
  assert.deepEqual(handOf(null, "a", 35, make), [20, 10, 5]);
  assert.deepEqual(handOf({ key: "a", pile: [20] }, "a", 13, make), [10, 3], "the server had less for them than they put down");
});
