// What a friend is told about a watch along (src/lib/game/plan-words.ts), and what whoever's asking sees before it goes: one wording for both.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { planAsk, planHow } = jiti("../src/lib/game/plan-words.ts");

const ask = (over = {}) => planAsk({ host: "Riley", show: "Survivor 51", ep: "Episode 7", live: true, when: "Sun 8 PM", ...over });

test("a planned one says who, what, how and when, and asks", () => {
  assert.deepEqual(ask(), { title: "Riley planned a watch along", body: "Survivor 51 · Episode 7, as it airs, Sun 8 PM. Are you in?" });
  assert.equal(ask({ live: false, when: "8 PM tonight" }).body, "Survivor 51 · Episode 7, starting together, 8 PM tonight. Are you in?");
});

test("one starting now says so, and never a time", () => {
  const now = ask({ now: true });
  assert.equal(now.title, "Riley is starting Episode 7 now");
  assert.doesNotMatch(now.body, /8 PM/);
});

test("the plan's own card uses the same two words for how", () => {
  assert.equal(planHow(true), "As it airs");
  assert.equal(planHow(false), "Starting together");
  assert.ok(ask().body.includes(planHow(true).toLowerCase()));
});
