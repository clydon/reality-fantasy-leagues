// What the couch has said and sent as one reader may know it (src/lib/game/couch-talk.ts; docs/PLAN-hub.md slice 2): at a mark, behind it and
// past it; someone who hides where they are; someone off the couch; a season watched at its own pace. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { talkOf } = jiti("../src/lib/game/couch-talk.ts");
const { foldFor, isFolded } = jiti("../src/lib/game/chat-fold.ts");

const DAY = 24 * 3600_000;
const NOW = Date.parse("2026-11-10T20:00:00Z");
/** Episode n came out n weeks in; five are out. */
const airs = [1, 2, 3, 4, 5, 6].map((n) => ({ number: n, airAt: new Date(NOW - (5 - n) * 7 * DAY - DAY).toISOString() }));
const after = (n, hours = 2) => new Date(Date.parse(airs[n - 1].airAt) + hours * 3600_000).toISOString();
const gif = (title) => ({ id: "g", url: "https://media.giphy.com/media/g/200w.gif", w: 200, h: 100, title });
const said = (who, text, n, authorAt, o = {}) => ({ user_id: who, type: "message", created_at: after(n), text, seasonId: "s", authorAt, ...o });
const read = (mark, rows, gifs = [], o = {}) =>
  // As said.ts hands them on: what they may not read, without its words.
  talkOf([...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).map((m) => (isFolded(m, foldFor(airs, mark, null, NOW), "alex") ? { ...m, held: true, text: null, gif: null } : { ...m, held: false })), gifs, {
    me: "alex",
    members: new Set(["alex", "riley", "casey"]),
    markOf: () => mark,
    airsOf: () => airs,
    ...o,
  });
const words = (t) => t.bits.map((b) => [b.text ?? b.gif.title, b.episode]);

test("words up to my mark, with their episode; past it who and where, and no word of it nor how many", () => {
  const rows = [said("riley", "three", 3, 5), said("riley", "four", 4, 5), said("riley", "four again", 4, 5, { created_at: after(4, 5) }), said("casey", "two", 2, 2)];
  const at4 = read(4, rows);
  assert.deepEqual(words(at4), [["four again", 4], ["two", 2]], "each person's newest");
  assert.deepEqual(at4.waiting, []);
  const at3 = read(3, rows);
  assert.deepEqual(words(at3), [["three", 3], ["two", 2]]);
  assert.deepEqual(at3.waiting, [{ userId: "riley", seasonId: "s", episode: 4 }]);
  assert.doesNotMatch(JSON.stringify(at3), /four/);
  const at0 = read(0, rows);
  assert.deepEqual(at0.bits, []);
  assert.doesNotMatch(JSON.stringify(at0), /two|three|four/);
});

test("someone behind the newest one out is never said to be on it", () => {
  assert.deepEqual(words(read(5, [said("casey", "catching up", 5, 3)])), [["catching up", 3]]);
  // The chat folds by when it was said, so it opens at the one that was out then, wherever they were.
  assert.deepEqual(read(4, [said("casey", "catching up", 5, 3)]).waiting, [{ userId: "casey", seasonId: "s", episode: 5 }]);
});

test("someone who hides where they are: their words without an episode, and nothing of theirs waits anywhere", () => {
  const rows = [said("riley", "three", 3, null), said("riley", "five", 5, null)];
  const at3 = read(3, rows);
  assert.deepEqual(words(at3), [["three", null]]);
  assert.deepEqual(at3.waiting, []);
  assert.doesNotMatch(JSON.stringify(at3), /five/);
});

test("GIFs: at or under my mark with the picture, past it only that there is one; each episode's kept", () => {
  const gifs = [
    { userId: "riley", seasonId: "s", episode: 4, at: after(4), gif: gif("gasp") },
    { userId: "alex", seasonId: "s", episode: 4, at: after(4), gif: gif("mine") },
    { userId: "riley", seasonId: "s", episode: 5, at: after(5), gif: null },
    { userId: "casey", seasonId: "s", episode: 5, at: after(5), gif: gif("late") },
  ];
  const t = read(4, [], gifs);
  assert.deepEqual(words(t).sort(), [["gasp", 4], ["mine", 4]]);
  assert.ok(t.bits.every((b) => b.react));
  assert.deepEqual(t.waiting.map((x) => [x.userId, x.episode]), [["riley", 5], ["casey", 5]]);
  assert.doesNotMatch(JSON.stringify(t), /late/, "even where the read brought it");
  assert.deepEqual(words(read(3, [], gifs)), [], "and my own past a mark I've gone back from");
  assert.ok(!read(3, [], gifs).waiting.some((x) => x.userId === "alex"));
});

test("words and a GIF past the same episode are one thing to say of them", () => {
  const t = read(4, [said("riley", "five", 5, 5)], [{ userId: "riley", seasonId: "s", episode: 5, at: after(5), gif: null }]);
  assert.deepEqual(t.waiting, [{ userId: "riley", seasonId: "s", episode: 5 }]);
});

test("a season at its own pace goes by how far they were when they wrote it", () => {
  const rows = [said("riley", "two", 5, 5, { author_seen: 2 }), said("casey", "five", 5, 5, { author_seen: 5 })];
  const t = read(2, rows);
  assert.deepEqual(words(t), [["two", 2]]);
  assert.deepEqual(t.waiting, [{ userId: "casey", seasonId: "s", episode: 5 }]);
});

test("nobody off the couch, no reveal line, not my own words; nothing's past someone with no spoiler protection", () => {
  const rows = [said("gone", "left", 2, 2), said("riley", "revealed episode 2", 2, 2, { type: "reveal" }), said("alex", "me", 2, 2), said(null, "a bot", 2, 2), said("riley", "five", 5, 5)];
  const t = read(Infinity, rows);
  assert.deepEqual(words(t), [["five", 5]]);
  assert.deepEqual(t.waiting, []);
});

test("who waits comes in the couch's own order, whoever spoke last", () => {
  const [r, c] = [said("riley", "five", 5, 5), said("casey", "five too", 5, 5)];
  const late = (m) => ({ ...m, created_at: after(5, 9) });
  const a = read(4, [late(r), c]).waiting;
  assert.deepEqual(a, read(4, [r, late(c)]).waiting);
  assert.deepEqual(a.map((x) => x.userId), ["riley", "casey"]);
});

test("a long message is cut at a word", () => {
  const t = read(5, [said("riley", "word ".repeat(200), 5, 5)]);
  assert.ok(t.bits[0].text.length <= 282 && t.bits[0].text.endsWith("word…"));
});
