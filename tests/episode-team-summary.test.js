// The latest scored episode (src/lib/game/episode-team-summary.ts). Runs on a made-up Active Roster demo season, so no database is needed.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { buildDemoState } = jiti("../src/lib/game/demo-season-builder.ts");
const { latestScoredEpisode } = jiti("../src/lib/game/episode-team-summary.ts");
const S = require("../src/lib/game/state-logic.js");

const EPISODES = 12;
const data = {
  id: "test", showId: "survivor", showName: "Test", seasonName: "Test", episodeCount: EPISODES,
  players: ["ann", "bo", "cy"].map((key) => ({ key, name: key, color: "#000" })),
  castaways: Array.from({ length: 20 }, (_, i) => ({
    key: `k${i}`, name: `Castaway ${i}`, placement: 20 - i,
    exitEpisode: Math.min(i + 1, EPISODES), exitMethod: i === 19 ? "Sole Survivor" : "Voted Out",
  })),
};
const state = S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(data, "active-roster", 6))));

test("summarizes the latest scored episode, never a later one", () => {
  const ep = latestScoredEpisode(state);
  assert.ok(ep, "a scored episode exists");
  assert.ok(ep.number <= 6);
  assert.ok(S.ActiveRosterLogic.episodeEvents(state, ep).length > 0);
});
