// A sports game's push at its final (src/lib/sports/game-push.ts; lane 6, BACKLOG 590 (a); the table in
// docs/design-round/l6-glance-spec.md): one at a Call it's final, one at a week's last final; the result for someone who sees it, the
// held line (sports are held by default) for everyone else. Pure: no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { finalPush } = jiti("../src/lib/sports/game-push.ts");

const EJ = { sides: [{ id: "phi", short: "Eagles", score: 24, winner: true }, { id: "nyj", short: "Jets", score: 17, winner: false }] };
const seats4 = [
  { name: "You", place: 1, you: true },
  { name: "Jordan", place: 1, you: false },
  { name: "Riley", place: 3, you: false },
  { name: "Sam", place: 4, you: false },
];
const call = (mine, outcome, more = {}) => ({
  shape: "call",
  game: EJ,
  pick: { mine, words: mine === "phi" ? "Eagles" : "Jets", outcome, side: true },
  seats: [],
  others: [{ name: "Riley", mine: "nyj" }, { name: "Sam", mine: "nyj" }, { name: "Jordan", mine: "phi" }],
  ...more,
});

test("a Call it: held by default, then right or wrong with the score and who had the other side", () => {
  const right = finalPush(call("phi", "right"));
  assert.deepEqual(right.held, { title: "Eagles at Jets is over", body: "Your pick's result is waiting" });
  assert.deepEqual(right.result, { title: "You were right: Eagles won", body: "24 to 17 · Riley and Sam had the Jets" });
  const wrong = finalPush({ ...call("nyj", "wrong"), others: [{ name: "Alex", mine: "phi" }] });
  assert.deepEqual(wrong.result, { title: "You were wrong: Eagles won", body: "24 to 17 · Alex had them" });
  assert.equal(finalPush({ ...call("phi", "right"), others: [] }).result.body, "24 to 17", "nobody on the other side: the score alone");
});

test("a Call it: nothing before it's settled or without a pick; a tie and a called-off game say so", () => {
  assert.equal(finalPush(call("phi", "waiting")), null);
  assert.equal(finalPush({ ...call("phi", "right"), pick: null }), null);
  const level = { sides: [{ id: "phi", short: "Eagles", score: 20 }, { id: "nyj", short: "Jets", score: 20 }] };
  assert.deepEqual(finalPush({ ...call("phi", "off"), game: level }).result, { title: "Eagles at Jets ended in a tie", body: "20 to 20 · no winner, no points" });
  assert.deepEqual(finalPush({ ...call("phi", "off"), game: { sides: EJ.sides.map((s) => ({ ...s, score: null, winner: null })) } }).result, { title: "Eagles at Jets was called off", body: "Your pick doesn't count" });
});

test("a Call it on a line: what you said, then the game", () => {
  const over = finalPush({ ...call("over", "right"), pick: { mine: "over", words: "Over 41.5", outcome: "right", side: false } });
  assert.deepEqual(over.result, { title: "You were right: Over 41.5", body: "Eagles at Jets · Eagles won 24 to 17" });
});

test("a week: held by default; won, tied and lost in the composer's words, the tally and who was next", () => {
  const week = (seats, right = 5) => finalPush({ shape: "week", week: "Week 12 picks", right, of: 7, seats });
  assert.deepEqual(week(seats4).held, { title: "Results ready: Week 12 picks", body: "Your result is waiting" });
  assert.deepEqual(week(seats4).result, { title: "You and Jordan tied for 1st", body: "Week 12 picks · 5 of 7 right" });
  const won = [{ name: "You", place: 1, you: true }, { name: "Jordan", place: 2, you: false }, { name: "Riley", place: 3, you: false }];
  assert.deepEqual(week(won).result, { title: "You won Week 12 picks", body: "5 of 7 right · Jordan 2nd" });
  const lost = [{ name: "Jordan", place: 1, you: false }, { name: "You", place: 2, you: true }, { name: "Riley", place: 3, you: false }];
  assert.deepEqual(week(lost, 4).result, { title: "Jordan won Week 12 picks", body: "You were 2nd · 4 of 7 right" });
  const tiedSecond = [{ name: "You", place: 1, you: true }, { name: "Jordan", place: 2, you: false }, { name: "Riley", place: 2, you: false }];
  assert.equal(week(tiedSecond).result.body, "5 of 7 right · Jordan and Riley tied 2nd");
  const all = [{ name: "You", place: 1, you: true }, { name: "Jordan", place: 1, you: false }];
  assert.deepEqual(week(all).result, { title: "Everyone tied Week 12 picks", body: "5 of 7 right" });
  const many = ["A", "B", "C", "D"].map((n) => ({ name: n, place: 1, you: false }));
  assert.equal(week([...many, { name: "You", place: 5, you: true }]).result.title, "A, B and 2 more tied Week 12 picks");
});

test("no push words ever say a code or 'pts'", () => {
  const lines = [finalPush(call("phi", "right")), finalPush({ shape: "week", week: "Week 12 picks", right: 5, of: 7, seats: seats4 })].flatMap((x) => [x.result, x.held]);
  for (const l of lines) assert.doesNotMatch(`${l.title} ${l.body}`, /\bT\d|\bpts\b/);
});
