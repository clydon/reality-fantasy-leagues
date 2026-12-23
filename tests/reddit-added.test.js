// Who gets a Reddit thread somebody added to a watch along, and which one stands for a subreddit (src/lib/reddit-added.ts;
// docs/PLAN-watch-along-talk.md, "Who gets an added thread"): the plan's table, row by row. One person never swaps the real thread for
// everyone. And each thread's own switch. The same over the real routes: scripts/dev-test/check-added-thread.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { whoGets, threadsFor, addedKey, isNear, isUsable, flipThread, THREADS_MOST } = jiti("../src/lib/reddit-added.ts");

const H = 3_600_000;
const couch = { couch: true, near: true };
const t = (sub, id) => ({ sub, id });

test("the table: a subreddit the app reads, where the finder found nothing, is for everyone watching", () => {
  assert.equal(whoGets({ ...couch, reads: true, has: false }), "everyone");
});
test("the table: the same, where there's already a thread, is for them and their couch, in its place", () => {
  assert.equal(whoGets({ ...couch, reads: true, has: true }), "couch");
});
test("the table: any other subreddit is for them and their couch", () => {
  assert.equal(whoGets({ ...couch, reads: false, has: false }), "couch");
  assert.equal(whoGets({ ...couch, reads: false, has: true }), "couch");
});
test("the table: a room's host adds it for the room, anyone else in it for themselves alone", () => {
  for (const reads of [true, false])
    for (const has of [true, false]) {
      assert.equal(whoGets({ ...couch, reads, has, room: "host" }), "room");
      assert.equal(whoGets({ ...couch, reads, has, room: "guest" }), "you");
    }
});
test("not in the table: on no couch it's yours alone; one from days before is never everyone's", () => {
  assert.equal(whoGets({ couch: false, near: true, reads: true, has: false }), "you");
  assert.equal(whoGets({ couch: true, near: false, reads: true, has: false }), "couch");
});

test("nobody's added thread takes the finder's place for anyone but their own couch", () => {
  const found = [t("survivor", "real")];
  const everyone = [t("Survivor", "swapped")];
  assert.deepEqual(threadsFor({ found, everyone, theirs: [] }).map((x) => x.id), ["real"]);
  assert.deepEqual(threadsFor({ found, everyone, theirs: [t("survivor", "mine")] }), [{ sub: "survivor", id: "mine", added: true }]);
});
test("one added for everyone stands only while the finder has none", () => {
  assert.deepEqual(threadsFor({ found: [], everyone: [t("survivor", "early")], theirs: [] }), [{ sub: "survivor", id: "early", added: true }]);
});
test("one a subreddit, the finder's first, yours before your couch's, four at most", () => {
  const got = threadsFor({ found: [t("lions", "a"), t("vikings", "b")], everyone: [], theirs: [t("nfl", "you"), t("NFL", "couch"), t("vikings", "c")] });
  assert.deepEqual(got.map((x) => x.id), ["a", "c", "you"]);
  assert.equal(threadsFor({ found: ["a", "b", "c", "d", "e"].map((x) => t(x, x)), everyone: [], theirs: [] }).length, THREADS_MOST);
});

test("where it's kept: everyone's under the episode's own key, anyone else's under theirs, inside the column's 120", () => {
  const uuid = "4d502b21-ffa7-4ac3-8925-2914d0ad1090";
  const key = `ep:${uuid}:12`;
  assert.equal(addedKey(key, "everyone", null), key);
  const keys = ["couch", "room", "you"].map((w) => addedKey(key, w, uuid));
  assert.equal(new Set([key, ...keys]).size, 4);
  assert.ok(keys.every((k) => k.startsWith(`${key}|`) && k.length <= 120));
});

test("which threads can be: the night's own near it, a week's open one for a couch, none from long after", () => {
  const at = Date.parse("2026-12-10T01:00:00Z");
  assert.ok(isNear(at - 2 * H, at) && isNear(at + 3 * H, at));
  assert.ok(!isNear(at - 30 * H, at) && isUsable(at - 30 * H, at));
  assert.ok(!isUsable(at - 15 * 24 * H, at) && !isUsable(at + 13 * H, at));
});

test("a switch is by subreddit; the last one off is Off, and what you had comes back", () => {
  const subs = ["detroitlions", "MinnesotaVikings"];
  const one = flipThread("MinnesotaVikings", { subs, amount: "all", silenced: ["survivor"] });
  assert.deepEqual(one, { amount: "all", silenced: ["survivor", "minnesotavikings"] });
  const none = flipThread("detroitlions", { subs, ...one });
  assert.deepEqual(none, { amount: "off", silenced: ["survivor", "minnesotavikings"] });
  assert.deepEqual(flipThread("minnesotavikings", { subs, ...none }), { amount: "few", silenced: ["survivor", "detroitlions"] });
  assert.deepEqual(flipThread("minnesotavikings", { subs, ...one }), { amount: "all", silenced: ["survivor"] });
});
