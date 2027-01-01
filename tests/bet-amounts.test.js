// The amounts a betting pool's bet offers (src/lib/game/bet-amounts.ts): something between 100 and everything when there's a lot to bet.
const test = require("node:test");
const assert = require("node:assert/strict");
const { amounts } = require("jiti")(__filename)("../src/lib/game/bet-amounts.ts");

test("a small pot is offered as it was", () => {
  assert.deepEqual([0, 4, 20, 50, 100, 150, 200].map(amounts), [[], [], [20], [25, 50], [25, 50, 100], [25, 50, 100, 150], [25, 50, 100, 200]]);
});
test("with a lot to bet there's a half of it too, and a quarter from 1,000", () => {
  assert.deepEqual(amounts(300), [25, 50, 100, 150, 300]);
  assert.deepEqual(amounts(503), [25, 50, 100, 250, 500]);
  assert.deepEqual(amounts(1000), [25, 50, 100, 250, 500, 1000]);
});
test("never more than there is, in fives, going up", () => {
  for (let n = 0; n < 6000; n += 7) {
    const all = amounts(n);
    assert.ok(all.every((x, i) => x % 5 === 0 && x <= n && (!i || x > all[i - 1])), String(n));
    assert.ok(all.length <= 6);
  }
});
