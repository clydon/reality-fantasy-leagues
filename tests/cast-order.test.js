// A show's people are listed by what they go by, whatever order their rows or a game's own list are in (src/lib/game/cast-order.js, list-order.ts, story-key.ts): a list in the order they left tells whoever's
// behind who goes next. Made-up people, no database. Every answer there is, on a real one: scripts/dev-test/check-cast-order.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { byName, castOrder } = require("../src/lib/game/cast-order.js");
const { inOrder, listed } = jiti("../src/lib/game/list-order.ts");
const { choicesOf } = jiti("../src/lib/server/story-key.ts");
const StateLogic = jiti("../src/lib/game/state-logic.js");
const SL = StateLogic.default ?? StateLogic;

const LEFT = [{ name: "Sam Vane" }, { name: "Dev Marsh" }, { name: "Rose Quill", goesBy: "Ace" }, { name: "mo finch" }, { name: "Kim Dale" }];
test("by what they go by, whatever the case, and the list they came in is left as it was", () => {
  const was = JSON.stringify(LEFT);
  assert.deepEqual(byName(LEFT).map((c) => c.name), ["Rose Quill", "Dev Marsh", "Kim Dale", "mo finch", "Sam Vane"]);
  assert.equal(JSON.stringify(LEFT), was);
});
test("in SQL it's a sport's own order where they're a provider's, and by name for everybody else", () => {
  assert.match(castOrder("c"), /^\(CASE WHEN c\.provider_ids IS NOT NULL THEN c\.sort_order END\), lower\(COALESCE\(c\.goes_by, c\.name\)\)/);
  assert.doesNotMatch(castOrder(), /c\./);
});
test("a game lists its people by name, and what it goes by itself doesn't move; a sport's are as they came", (t) => {
  const view = { castaways: LEFT.map((c, i) => ({ ...c, id: `c${i}` })) };
  const stats = t.mock.method(SL.StatsLogic, "on", () => false);
  assert.deepEqual(listed(view).map((c) => c.id), ["c2", "c1", "c4", "c3", "c0"]);
  assert.deepEqual(inOrder(view, ["c0", "gone", "c1", "c2"]), ["c2", "c1", "c0", "gone"]);
  assert.deepEqual(view.castaways.map((c) => c.id), ["c0", "c1", "c2", "c3", "c4"]);
  stats.mock.mockImplementation(() => true);
  assert.deepEqual(listed(view).map((c) => c.id), ["c0", "c1", "c2", "c3", "c4"]);
});
test("a question's faces are by name, one kept from before among them; teams, and how many, stay in the order they were asked", () => {
  const cast = LEFT.map((c, i) => ({ ...c, id: `c${i}` }));
  const who = { options: cast.map((c) => ({ key: c.id, label: c.name, who: [c.name], cast: c.id })) };
  assert.deepEqual(choicesOf(who, cast).map((c) => c.key), ["c2", "c1", "c4", "c3", "c0"]);
  assert.deepEqual(choicesOf({ options: [{ key: "n0", label: "Nobody" }, { key: "n1", label: "One" }, { key: "n2", label: "Two or more" }] }, cast).map((c) => c.key), ["n0", "n1", "n2"]);
});
