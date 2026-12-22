// A pick game's season for one seat (src/lib/game/pick-season.ts, lane 7 part 8): Final's "Your picks" reads it once a pool or a
// picks-for-points game is over: each night's pick, the summary in the game's own terms, and each extra with what it did. Run with
// `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { poolSeasonOf, pointsSeasonOf } = jiti("../src/lib/game/pick-season.ts");

const NAMES = { a: "Aaliyah", b: "Brady", c: "Carter", s: "Sharonda", o: "Ori", j: "Jelly" };
const base = { from: 1, out: null, lives: null, livesOf: null, won: true, mulligans: null, buyback: null, never: false, castCount: 18, name: (id) => NAMES[id], ep: (n) => `Ep ${n}` };
const pk = (episode, castawayId, correct, more = {}) => ({ episode, castawayId, correct, ...more });

test("a streak pool that never repeats counts who was used and who never was", () => {
  const s = poolSeasonOf({ ...base, never: true, through: 3, picks: [pk(1, "a", true), pk(2, "b", true), pk(3, "c", true)] });
  assert.equal(s.summary, "3 of 3 stayed · 3 used · 15 never picked");
  assert.deepEqual(s.nights.map((x) => x.cost), [false, false, false]);
  assert.deepEqual(s.nights.map((x) => x.picks.map((p) => p.id)), [["a"], ["b"], ["c"]]);
  assert.deepEqual(s.extras, []);
});

test("a night without a pick is a night with no picks, never a miss of someone", () => {
  const s = poolSeasonOf({ ...base, through: 2, picks: [pk(1, "a", true), pk(2, null, false, { skipped: true })] });
  assert.deepEqual(s.nights[1].picks, []);
  assert.equal(s.summary, "1 of 1 stayed · 1 used · 17 never picked");
});

test("a lives pool says the lives lost and how it ended, and each extra with what it did", () => {
  const picks = [
    pk(1, "s", true, { second: { id: "o", correct: true, void: false } }),
    pk(2, "b", false, { forgiven: true, second: { id: "s", correct: true, void: false } }),
    pk(3, "s", true, { second: { id: "j", correct: false, void: false }, lifeLost: true }),
  ];
  const s = poolSeasonOf({ ...base, through: 3, lives: 2, livesOf: 3, mulligans: 1, buyback: { cost: 2 }, picks });
  assert.equal(s.summary, "Lost a life Ep 3 · won with 2 lives left");
  assert.deepEqual(s.extras, [
    { name: "Mulligan", words: "Ep 2 · Brady went home; it kept your life", used: true },
    { name: "Second pick", words: "2 of 3 stayed · cost you a life Ep 3 (Jelly)", used: true },
    { name: "Buyback", words: "not used", used: false },
  ]);
  assert.equal(s.nights[1].forgiven, true);
  // The night's mark is what it cost: the mulligan's night kept the life, Ep 3's second pick cost one though the first stayed.
  assert.deepEqual(s.nights.map((x) => x.cost), [false, false, true]);
  assert.equal(s.nights[0].picks[1].second, true);
});

test("someone out early: their nights stop where they went out, and the buyback says what it cost", () => {
  const picks = [pk(1, "a", false, { lifeLost: true, lives: 0, boughtBack: 2 }), pk(2, "b", false, { lifeLost: true, lives: 0 }), pk(3, "c", true)];
  const s = poolSeasonOf({ ...base, through: 3, out: 2, lives: 0, livesOf: 1, won: false, buyback: { cost: 2 }, picks });
  assert.equal(s.nights.length, 2);
  assert.equal(s.summary, "Lost a life Ep 1 and Ep 2 · out Ep 2");
  assert.deepEqual(s.extras, [{ name: "Buyback", words: "bought back in Ep 1 · cost 2 points", used: true }]);
});

test("a pool that let someone be picked again doesn't count who was used", () => {
  const s = poolSeasonOf({ ...base, through: 2, picks: [pk(1, "a", true), pk(2, "a", true)] });
  assert.equal(s.summary, "2 of 2 stayed");
});

test("an unused mulligan is said once, quietly", () => {
  const s = poolSeasonOf({ ...base, through: 1, mulligans: 2, livesOf: null, picks: [pk(1, "a", true)] });
  assert.deepEqual(s.extras, [{ name: "Mulligan", words: "not used", used: false }]);
});

test("picks for points: the ladder's total, the picks made and the best night", () => {
  const s = pointsSeasonOf(
    [
      { episode: 1, plays: [{ id: "a", pts: 2 }, { id: "b", pts: 0 }], total: 4, times: 2 },
      { episode: 2, plays: [{ id: "s", pts: 7.5 }, { id: "o", pts: 4.5 }], total: 12, times: null },
      { episode: 3, plays: [], total: 0, times: 2 },
    ],
    16,
    (n) => `Ep ${n}`,
  );
  assert.equal(s.summary, "16 points from 4 picks · best Ep 2, +12");
  assert.deepEqual(s.nights.map((x) => [x.points, x.times]), [[4, 2], [12, null], [null, 2]]);
});
