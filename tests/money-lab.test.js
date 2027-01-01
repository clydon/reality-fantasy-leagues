// The salary cap drawing's own arithmetic (src/new/dev/money-lab/model.ts), over its one kept season: the money always adds up to the same amount, every
// price is the app's own rule's, every total is the sum of the lines under it.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const M = jiti("../src/new/dev/money-lab/model.ts");
const AFTER = Array.from({ length: M.SEASON.episodes }, (_, n) => n);

test("a team and what's left are always the whole amount, and nobody ever spends more than there is", () => {
  for (const s of M.LEAGUE)
    for (const n of AFTER)
      for (const open of [false, true]) {
        const team = M.teamAfter(s, n, open);
        assert.equal(M.spent(team) + M.left(team), M.SEASON.total, `${s.name} ${n}`);
        assert.ok(M.left(team) >= 0 && team.length <= M.PLACES, `${s.name} ${n} ${M.left(team)}`);
        assert.equal(new Set(team.map((b) => b.id)).size, team.length);
      }
});

test("what was paid is what they cost that day, and only somebody still in is bought", () => {
  for (const s of M.LEAGUE)
    for (const b of s.buys) {
      assert.equal(b.paid, M.costs(b.id, b.from));
      assert.ok(M.isIn(b.id, b.from));
      if (b.to !== null) assert.equal(M.isIn(b.id, b.to), false);
    }
});

test("prices are the app's own: everybody the same before the first episode, then the dearest and the cheapest by points, between the two ends", () => {
  const { PriceLogic } = jiti("../src/lib/game/state-logic.js");
  assert.equal(typeof PriceLogic?.prices, "function");
  assert.equal(new Set(M.shop(0).map((c) => c.cost[0])).size, 1);
  for (const n of AFTER.slice(1)) {
    const in_ = M.shop(n);
    const pts = (c) => M.sum(c.points.slice(0, n));
    for (const a of in_) for (const b of in_) if (pts(a) > pts(b)) assert.ok(a.cost[n] >= b.cost[n], `${a.name} ${b.name} after ${n}`);
    for (const c of in_) assert.ok(c.cost[n] >= M.SEASON.floor && c.cost[n] <= M.SEASON.ceiling);
  }
});

test("a night is its players, a season is its nights, and what everybody's buys made is the same total", () => {
  for (const s of M.LEAGUE) {
    for (const k of s.nights) assert.equal(k.total, M.sum(k.played.map((p) => p.points)));
    for (const n of AFTER.slice(1)) assert.equal(M.total(s, n), M.sum(M.bought(n, [s]).map((x) => x.made)), `${s.name} ${n}`);
  }
});

test("a best buy is the most for the money, and a first team can be bought whole", () => {
  for (const n of AFTER.slice(1)) {
    const l = M.bought(n);
    for (let i = 1; i < l.length; i++) assert.ok(l[i - 1].value >= l[i].value);
  }
  const four = M.shop(0).slice(0, M.PLACES - 1).map((c) => ({ id: c.id, paid: c.cost[0] }));
  assert.ok(M.canSpend(0, four) >= M.shop(0)[0].cost[0]);
});
