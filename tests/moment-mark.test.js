// A moment's mark under a small face (src/lib/game/moment-mark.ts, lane 7 part 11): one short name, whole, any show's.
const test = require("node:test");
const assert = require("node:assert/strict");
const jiti = require("jiti")(__filename, { interopDefault: true });
const { leans, markOf, markWords, thingOf } = jiti("../src/lib/game/moment-mark.ts");

test("a twist's name as the one thing it is", () => {
  assert.equal(thingOf("Idols and advantages"), "Idol");
  assert.equal(thingOf("Journeys"), "Journey");
  assert.equal(thingOf("Shields"), "Shield");
  assert.equal(thingOf("Express Pass"), "Express Pass");
  assert.equal(thingOf("Exile"), "Exile");
  assert.equal(thingOf("New Cast Arrivals"), "New Cast Arrival");
});

test("a moment's mark: its twist's thing, else its own short name; a secret role is never named", () => {
  const twists = [{ id: "idols", name: "Idols and advantages", type: "item" }, { id: "roles", name: "Traitors and Faithful", type: "secretRole" }];
  assert.equal(markOf({ label: "Got an idol or advantage", short: "Got one", from: { twist: "idols" } }, twists), "Idol");
  // One that reads alone says what happened: never "Idol" under someone who only heard of one.
  assert.equal(markOf({ label: "Learned of an advantage", short: "Learned", from: { twist: "idols" } }, twists), "Learned");
  assert.equal(markOf({ label: "Recruited to the Traitors", short: "Recruited", from: { twist: "roles" } }, twists), "Recruited");
  assert.equal(markOf({ label: "Apologized to another cast member", short: "Apologized", from: { custom: true } }, twists), "Apologized");
  assert.equal(markOf({ label: "Quit" }), "Quit");
});

test("whole words only, never ending on a small one", () => {
  assert.equal(markWords("Immunity"), "Immunity");
  assert.equal(markWords("Reached the finale"), "Reached finale");
  assert.equal(markWords("Lost their vote"), "Lost vote");
  assert.equal(markWords("Shared information"), "Shared");
  assert.equal(markWords("Extraordinarily long"), "Extraordinarily");
});

test("a short name that leans on its twist's says nothing by itself (a box on Tonight's strip says its own words instead)", () => {
  assert.deepEqual(["Got one", "Went", "Went home with one", "Learned", "Alone", "Went first"].map(leans), [true, true, true, false, false, false]);
});
