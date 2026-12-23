// How long a Reddit comment waits past its moment in the watch along (src/lib/sports/reddit-delay.ts): a game live shows them as
// they're posted (the user, 2026-12-21); behind live, a minute, as before.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { REDDIT_DELAY, redditDelay } = jiti("../src/lib/sports/reddit-delay.ts");

test("live, every comment comes as it's posted; behind live, a minute", () => {
  assert.equal(redditDelay(true), 0);
  assert.equal(redditDelay(false), REDDIT_DELAY);
  assert.equal(REDDIT_DELAY, 60_000);
});
