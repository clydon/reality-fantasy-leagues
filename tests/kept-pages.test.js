// What a phone kept of a show's pages, and when it may still be shown (src/lib/kept-pages.ts, docs/PLAN-speed.md step 2).
const test = require("node:test");
const assert = require("node:assert");
const jiti = require("jiti")(__filename);
const { trueUntil, pageRead, usable, KEEP_MS, PAGE_READS } = jiti("../src/lib/kept-pages.ts");

const NOW = Date.parse("2026-12-22T17:00:00Z");
const H = 3_600_000;
const iso = (h) => new Date(NOW + h * H).toISOString();
const row = (o = {}) => ({ who: "a", group: "s1", name: "games", shape: PAGE_READS.games, key: ["new-design", "games", "s1", "c"], json: "{}", at: NOW - H, until: null, hidden: 0, ...o });
const me = { who: "a", hidden: 0 };

test("which reads are a page's, and whose", () => {
  assert.deepEqual(pageRead(["new-design", "games", "s1", "c1"]), { name: "games", group: "s1" });
  assert.deepEqual(pageRead(["new-design", "couch", "c1", "games"]), { name: "couch-games", group: "couch:c1" });
  assert.equal(pageRead(["new-design", "couch", "c1", "invite"]), null);
  assert.equal(pageRead(["new-design", "draft", "s1", "c1"]), null);
  assert.equal(pageRead(["new-design", "start", "s1", "c1", null, true, null]), null, "Start a game opened a way of its own");
  assert.equal(pageRead(["new-design", "stats", "s1", "c1", 2, 4]), null, "a slider's own range");
  assert.deepEqual(pageRead(["new-design", "stats", "s1", "c1", "every"]), { name: "every-stat", group: "s1" }, "every stat, under the stats' own key");
  assert.deepEqual(pageRead(["new-design", "shapes", "s1", 8]), { name: "shapes", group: "s1" });
  assert.deepEqual(pageRead(["new-design", "results", "s1", "c1", 8]), { name: "results", group: "s1" });
  assert.deepEqual(pageRead(["new-design", "one-chat", "c1", "s1", null]), { name: "one-chat", group: "s1" }, "a show's Chat is the show's");
  assert.deepEqual(pageRead(["new-design", "one-chat", "c1", null, null]), { name: "one-chat", group: "couch:c1" }, "the couch's is the couch's");
  assert.equal(pageRead(["new-design", "one-chat", "c1", "s1", "2026-12-09T00:00:00.000000Z|l:x"]), null, "a chat read back in");
  assert.equal(pageRead(["new-design", "backstage", "s1", "c1", null, true]), null, "Show me: results past where you are");
  assert.equal(pageRead(["league", "s1"]), null);
});

test("until the first moment it names", () => {
  assert.equal(trueUntil({ games: [{ lineup: { locksAt: iso(30), airsAt: iso(31) } }], aired: iso(-200) }, NOW), NOW + 30 * H);
  assert.equal(trueUntil({ aired: iso(-200), at: iso(-1) }, NOW), null, "a message an hour old names nothing to come");
  assert.equal(trueUntil({ upNext: { live: true, airAt: iso(-1) } }, NOW), NOW + 3 * H, "kept while it was on air");
  assert.equal(trueUntil({ day: "2026-12-30", n: 5 }, NOW), null);
});

test("another person's, or from before something was hidden again: none, and forgotten", () => {
  assert.deepEqual(usable([row(), row({ who: "b", group: "s2" })], me, NOW), { show: [], forget: true });
  assert.deepEqual(usable([row()], { who: "a", hidden: 1 }, NOW), { show: [], forget: true });
  assert.equal(usable([row()], me, NOW).show.length, 1);
});

test("an episode has aired since: none of that show's, the others stay", () => {
  const kept = [row({ until: NOW - 1 }), row({ name: "episodes" }), row({ group: "s2" })];
  assert.deepEqual(usable(kept, me, NOW).show.map((r) => r.group), ["s2"]);
});

test("a read left from before the last visit goes alone", () => {
  const kept = [row({ name: "calls", at: NOW - 60 * H, until: NOW - 40 * H }), row()];
  assert.deepEqual(usable(kept, me, NOW).show.map((r) => r.name), ["games"]);
});

test("a shape this build doesn't draw, a read it doesn't keep, or too old: that read alone", () => {
  const kept = [row(), row({ name: "episodes", shape: 0 }), row({ name: "gone-read" }), row({ name: "stats", at: NOW - KEEP_MS - 1 })];
  assert.deepEqual(usable(kept, me, NOW).show.map((r) => r.name), ["games"]);
});
