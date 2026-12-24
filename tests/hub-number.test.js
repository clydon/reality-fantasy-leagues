/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// The number that surprises, under Channels' first view (src/lib/hub/number.ts; the rule: docs/design-round/hub-channels.md). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { numbersIn, numberFor, ofMany } = jiti("../src/lib/hub/number.ts");

const cast = (counts, last = 7) => Object.entries(counts).map(([name, n]) => ({ name: `${name} Whole`, first: name, photo: null, counts: { won: n }, events: n ? [[last, "won", 1, n]] : [] }));
const stats = [{ key: "points", name: "Points" }, { key: "won", name: "Challenges won" }];
const of = (counts, o = {}) => numbersIn({ stats: o.stats ?? stats, cast: cast(counts, o.last), through: 7 });
const show = (counts, team = [], o) => numberFor([{ seasonId: "s", numbers: of(counts, o), team: new Set(team) }]);

test("three or more, led alone: a tie, a small count and an amount are no number", () => {
  assert.deepEqual(of({ Ori: 4, Rizo: 4, Kate: 1 }), []);
  assert.deepEqual(of({ Ori: 2 }), []);
  assert.deepEqual(of({ Ori: 9 }, { stats: [{ key: "won", name: "Zero votes at Tribal Council" }] }), [], "nine of nothing");
  assert.equal(of({ Ori: 9 }, { stats: [{ key: "won", name: "Each jury vote received" }] })[0].name, "Jury votes received");
  assert.deepEqual(of({ Ori: 40 }, { stats: [{ key: "won", name: "Gratuity", amount: true }] }), []);
  assert.deepEqual(of({ Ori: 4, Rizo: 3 }).map((x) => [x.goes, x.n, x.next]), [["Ori", 4, { goes: "Rizo", n: 3 }]]);
});

test("a count is three or more, so what it counts is said as many", () => {
  assert.equal(ofMany("Each jury vote received"), "Jury votes received");
  assert.equal(ofMany("Each vote against"), "Votes against");
  assert.equal(ofMany("Each hidden idol found"), "Hidden idols found");
  assert.equal(ofMany("Each rose"), "Roses");
  assert.equal(ofMany("Challenges won"), "Challenges won", "a name that's many already is left as it is");
  assert.equal(ofMany("Voted with the majority"), "Voted with the majority");
});

test("mine leads it, or nobody else has one and it's just happened, or twice the next", () => {
  assert.equal(show({ Ori: 4, Rizo: 3 }), null, "a small lead by nobody of mine");
  assert.deepEqual([show({ Ori: 4, Rizo: 3 }, ["Ori Whole"]).why, show({ Ori: 4, Rizo: 3 }, ["Ori Whole"]).n], ["On your team. Next is Rizo with 3", 4]);
  assert.equal(show({ Ori: 3 }).why, "Nobody else has any");
  assert.equal(show({ Ori: 3 }, [], { last: 4 }), null, "weeks ago");
  assert.equal(show({ Ori: 6, Rizo: 3 }).goes, "Ori");
  assert.equal(show({ Ori: 4, Rizo: 2 }), null, "twice, but of nothing much");
});

test("mine before a first of its kind before a lead", () => {
  const seasons = [
    { seasonId: "lead", numbers: of({ Ori: 12, Rizo: 3 }), team: new Set() },
    { seasonId: "first", numbers: of({ Kate: 3 }), team: new Set() },
    { seasonId: "mine", numbers: of({ Sam: 4, Joe: 3 }), team: new Set(["Sam Whole"]) },
  ];
  assert.equal(numberFor(seasons).seasonId, "mine");
  assert.equal(numberFor(seasons.slice(0, 2)).seasonId, "first");
  assert.equal(numberFor([]), null);
});
