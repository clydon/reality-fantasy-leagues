// Whether a season is watched at your own pace (docs/PLAN-new-design.md step 14; src/lib/game/streaming.ts). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { ownPace } = jiti("../src/lib/game/streaming.ts");

test("a drop, or a finished season nobody plays here", () => {
  assert.equal(ownPace({ release: "binge", status: "airing", played: true }), true);
  assert.equal(ownPace({ release: "weekly", status: "completed", played: false }), true);
  assert.equal(ownPace({ release: "weekly", status: "completed", played: true }), false, "a finished season with a game on it is that game's");
  assert.equal(ownPace({ release: "weekly", status: "airing", played: false }), false, "a weekly season on the air is on time");
});
