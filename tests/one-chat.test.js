/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// The one Chat's order (docs/PLAN-talk.md slice 4; src/lib/game/one-chat.ts): where a night stands, how far back a read goes and how the next one
// does, which nights stand open, and what the couch's box holds a line to. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { newestOf, placeFrom, cursorOf, placedAt, standOpen, sameRun, whoWasIn, boxFor, CHAT_PAGE } = jiti("../src/lib/game/one-chat.ts");

const at = (m, us = 0) => placedAt(Date.UTC(2026, 11, 9) + m * 60_000).replace("000Z", `${String(us).padStart(3, "0")}Z`);
const lines = (n, from = 0) => Array.from({ length: n }, (_, i) => ({ kind: "line", key: `l${String(i + from).padStart(4, "0")}`, at: at(i + from) }));

test("oldest first, to the microsecond; two at one moment by their keys", () => {
  const got = newestOf([{ key: "b", at: at(5) }, { key: "a", at: at(5) }, { key: "z", at: at(4, 999) }, { key: "c", at: at(5, 1) }]);
  assert.deepEqual(got.items.map((x) => x.key), ["z", "a", "b", "c"]);
  assert.equal(got.back, null);
});

test("a read sends a page, and says where one more begins", () => {
  const all = lines(CHAT_PAGE * 2 + 5);
  const first = newestOf(all);
  assert.equal(first.items.length, CHAT_PAGE);
  assert.equal(first.items[0].key, "l0065");
  const second = newestOf(all, placeFrom(first.back));
  assert.deepEqual([second.items.length, second.items[0].key], [CHAT_PAGE * 2, "l0005"]);
  const third = newestOf(all, placeFrom(second.back));
  assert.deepEqual([third.items.length, third.back], [all.length, null], "the last page, short, is the whole of it");
});

test("read back, nothing slides away as more is said; and the line it began at may go", () => {
  const all = lines(CHAT_PAGE + 10);
  const from = placeFrom(newestOf(all).back);
  const later = [...all, ...lines(30, all.length)];
  assert.equal(newestOf(later, from).items[0].key, "l0000");
  assert.equal(newestOf(later.slice(1), from).items[0].key, "l0001", "gone: from the next one on");
  assert.equal(newestOf(all, { at: at(99999), key: "x" }).items.length, CHAT_PAGE, "a place past the end: the newest");
});

test("a place is only ever one we wrote", () => {
  const p = { at: at(3, 7), key: "night:2f7c1e9a-0000-4000-8000-000000000001:12" };
  assert.deepEqual(placeFrom(cursorOf(p)), p);
  for (const bad of [null, "", "x", "2026-12-09|a", `${at(1)}|`, `${at(1)}|a b`, `${at(1)}|'; drop`]) assert.equal(placeFrom(bad), null, String(bad));
});

test("the last two nights stand open, a game among them, and never a line or one that waits", () => {
  const items = [["night", "a"], ["night", "b"], ["line", "c"], ["game", "d"], ["held", "e"], ["line", "f"]].map(([kind, key]) => ({ kind, key }));
  assert.deepEqual([...standOpen(items)], ["b", "d"]);
});

test("one person still talking, about the same show, within ten minutes", () => {
  const l = (userId, m, season = null) => ({ userId, at: at(m), season });
  assert.ok(sameRun(l("r", 0), l("r", 9)));
  for (const [a, b] of [[l("r", 0), l("r", 10)], [l("r", 0), l("c", 1)], [l("r", 0, "s"), l("r", 1)], [l(null, 0), l(null, 1)], [null, l("r", 0)]]) assert.ok(!sameRun(a, b));
});

test("who was in it", () => {
  assert.equal(whoWasIn(["Riley"], true, 3), "Riley and you");
  assert.equal(whoWasIn(["Riley", "Casey"], true, 3), "Riley, Casey and you", "three of three is a few people, by name");
  assert.equal(whoWasIn([], true, 3), "just you");
  assert.equal(whoWasIn(["Riley", "Casey", "Sam"], false, 5), "Riley, Casey and Sam");
  assert.equal(whoWasIn(["Riley", "Casey", "Sam", "Jo", "Al", "Mo"], true, 12), "Riley, Casey, 4 others and you");
  assert.equal(whoWasIn(["Riley", "Casey", "Sam"], true, 4), "The whole couch");
});

test("the box asks about the last to air where somebody's still behind", () => {
  const show = (seasonId, out, airedAt, seen) => ({ seasonId, out, airedAt, others: Object.entries(seen).map(([id, n]) => ({ id, seen: n })) });
  assert.deepEqual(boxFor([show("s", 12, 100, { casey: 11, riley: 12 }), show("t", 3, 200, { riley: 3 }), show("b", 5, 50, { casey: 0 })]), { seasonId: "s", episode: 12, behind: ["casey"] });
  assert.deepEqual(boxFor([show("s", 12, 100, { riley: 12 }), show("t", 3, 200, {})]), { seasonId: "t", episode: 3, behind: [] }, "nobody behind: held to the last to air, nothing asked");
  assert.equal(boxFor([show("s", 0, 0, { riley: 0 })]), null);
  assert.equal(boxFor([]), null);
});
