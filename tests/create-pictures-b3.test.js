// B3 of docs/PLAN-create-a-game.md: the limits that follow this couch and this cast (round 24c). A team fitted to the cast fits who
// plays with it, so changing the way never leaves a game our check refuses; the couch's computer players count as seats.
const test = require("node:test");
const assert = require("node:assert/strict");
const g = require("../src/lib/game/start-gallery/index.js");

const pg = (extra = {}) => g.pageFacts({ show: "Survivor", ctx: {} }, { couch: 4, pool: 13, ...extra });
const fantasy = (p) => g.baseSpec(g.baseById("fantasy"), { from: 8, to: null }, p);
const inTurns = (s, p) => g.setControl(g.setControl(s, "draft", "order", "snake", p), "draft", "own", "exclusive", p);

test("picking your own 5 each, back to turns: the team fits to 3 for 13 still in and 4 of you, its starters with it", () => {
  const p = pg();
  const f = g.fitToLimits(inTurns(fantasy(p), p), p);
  assert.equal(f.spec.get.each, 3);
  assert.ok(f.spec.count.start < 3, "a lineup you set is fewer than the team");
  assert.deepEqual(g.check(f.spec, p).problems, []);
  assert.match(f.fitted[0].said, /^Teams fitted to 3 each \(was 5\): 13 still in for 4/);
});

test("fewer still in: 9 for 4 of you fits a team of 2 with 1 playing, and our check takes it", () => {
  const p = pg({ pool: 9 });
  const f = g.fitToLimits(inTurns(fantasy(p), p), p);
  assert.equal(f.spec.get.each, 2);
  assert.equal(f.spec.count.start, 1);
  assert.deepEqual(g.check(f.spec, p).problems, []);
  assert.deepEqual(f.fitted.map((x) => x.key), ["size.each", "size.n"]);
});

test("computer players are seats: two more make the most a team can be smaller", () => {
  const p = { ...pg(), bots: 2 };
  assert.equal(g.limitsFor(inTurns(fantasy(p), p), p)["size.each"].max, 2);
  assert.equal(g.limitsFor(inTurns(fantasy(pg()), pg()), pg())["size.each"].max, 3);
});

test("Traitors stop one short of the couch; teams at one each", () => {
  const p = pg();
  const s = g.applyChange(fantasy(p), "traitors", p);
  const lim = g.limitsFor(s, p);
  assert.equal(lim["traitors.count"].max, 3);
  assert.equal(lim["teams.of"].max, 4);
  const states = g.changeStates(s, "twists", p);
  assert.equal(states.find((c) => c.id === "traitors").controls.find((k) => k.id === "count").limit.max, 3);
});

// Decision 34 (the user, 2026-12-07: "1A"): the episodes a game has left hold it too.
const lives = (p) => g.baseSpec(g.baseById("lives"), { from: 12, to: null }, p);
const winControl = (s, p, id, k) => g.changeStates(s, "compete", p).find((c) => c.id === id).controls.find((x) => x.id === k);

test("two episodes left: Last one standing's lives stop at 2, and say why", () => {
  const p = { ...pg(), from: 12, left: 2 };
  const k = winControl(lives(p), p, "standing", "lives");
  assert.equal(k.limit.max, 2);
  assert.equal(k.limit.why, "2 episodes left");
});

test("a season whose length isn't known yet isn't limited by a guess", () => {
  const p = { ...pg(), from: 12, left: null };
  assert.equal(winControl(lives(p), p, "standing", "lives").limit, undefined);
});

test("a game made shorter brings its lives down with it, said for the toast", () => {
  const long = { ...pg(), from: 6, left: 8 };
  let s = g.setControl(lives(long), "standing", "lives", 4, long);
  s = { ...s, span: { from: 12, to: 13 } };
  const f = g.fitToLimits(s, long);
  assert.equal(winControl(f.spec, long, "standing", "lives").value, 2);
  assert.match(f.fitted.find((x) => x.key === "standing.lives").said, /^2 lives each \(was 4\): 2 episodes left$/);
});
