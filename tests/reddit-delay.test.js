// How long a Reddit comment waits past its moment in the watch along (src/lib/sports/reddit-delay.ts): a game live shows them as
// they're posted (the user, 2026-12-21), the top few a minute after a little for the votes; behind live, a minute, as before.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { REDDIT_DELAY, redditDelay } = jiti("../src/lib/sports/reddit-delay.ts");

test("live, every comment comes as it's posted; the top few a minute wait 20 s; behind live, a minute", () => {
  assert.equal(redditDelay(true, "all"), 0);
  for (const n of [2, 5, 10]) assert.equal(redditDelay(true, n), 20_000);
  for (const pace of ["all", 2, 10]) assert.equal(redditDelay(false, pace), REDDIT_DELAY);
  assert.equal(REDDIT_DELAY, 60_000);
});
