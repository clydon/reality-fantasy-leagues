// Game settings' Recommended (src/lib/game/recommended.ts, BACKLOG 234): a game's sizes from the base it was started from (kept
// at its start as settings.recommended), else its preset's; never one set of numbers for every game. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { sizesOf, baseSizes, recommendedOf } = jiti("../src/lib/game/recommended.ts");
const { buildDemoState } = jiti("../src/lib/game/demo-season-builder.ts");
const S = require("../src/lib/game/state-logic.js");

const data = {
  id: "test", showId: "survivor", showName: "Test", seasonName: "Test", episodeCount: 8,
  players: ["ann", "bo"].map((key) => ({ key, name: key, color: "#000" })),
  castaways: Array.from({ length: 12 }, (_, i) => ({ key: `k${i}`, name: `Castaway ${i}`, placement: i + 1, exitEpisode: Math.min(i + 1, 8), exitMethod: "Voted Out" })),
};
const league = (type) => S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(data, type, 3))));

test("a base's own sizes: Salary cap 4 each with 2 playing, Fantasy league 5 and 3, best ball's best 3, Outlast a team of 3", () => {
  assert.deepEqual(baseSizes("cap"), { activeSlots: 2, benchSlots: 2 });
  assert.deepEqual(baseSizes("fantasy"), { activeSlots: 3, benchSlots: 2 });
  assert.deepEqual(baseSizes("bestball"), { activeSlots: 3, benchSlots: 2 });
  assert.equal(baseSizes("outlast").teamSize, 3);
  assert.deepEqual(baseSizes("pool"), {}, "a pick each episode: no team");
  assert.deepEqual(baseSizes("nope"), {});
  assert.deepEqual(sizesOf({ preset: "weekly-calls" }), {});
});

test("a game's Recommended: kept from its base, else its preset's", () => {
  const lineup = league("active-roster");
  assert.deepEqual(recommendedOf(lineup), { activeSlots: 3, benchSlots: 2, teamSize: 3 }, "Weekly Lineup's own, as before");
  lineup.settings.recommended = baseSizes("cap");
  const rec = recommendedOf(lineup);
  assert.deepEqual([rec.activeSlots, rec.benchSlots], [2, 2], "a Salary cap game's: 2 playing, 2 on the bench");
  assert.equal(recommendedOf(league("classic-draft")).teamSize, 3, "Outlast's team of 3");
});
