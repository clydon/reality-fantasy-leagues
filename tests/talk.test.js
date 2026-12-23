// The watch along's talk as rows (src/lib/talk.ts; docs/PLAN-watch-along-talk.md, "The rules"): Reddit between two people is one row,
// people in a burst are never split, what it's saying now is only what came since, the count is of everything that came and not of the
// words kept, and Reddit's room at the foot is what friends aren't using. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { foldTalk, counter, countWords, missedBefore, standsFor, topOf, nextNow, footFor, isQuiet, thin, readNext, heldFor, TWO_LINES } = jiti("../src/lib/talk.ts");

const S = 1000;
const MIN = 60 * S;
let id = 0;
const c = (at, more = {}) => ({ id: `c${++id}`, sub: "survivor", at, place: at, score: 1, body: "five words said right here", url: "", ...more });
const said = (key, at) => ({ key, place: at, person: true });
const shape = (rows) => rows.map((r) => (r.line ? r.key + (r.tight ? "*" : "") : `[${r.stretch.cs.length}]`)).join(" ");

test("Reddit between two people is one row; what's come since the last is what it says now", () => {
  const { rows, now } = foldTalk([said("a", 100 * S), said("b", 200 * S)], [c(50 * S), c(110 * S), c(150 * S), c(199 * S), c(201 * S), c(230 * S)]);
  assert.equal(shape(rows), "[1] a [3] b");
  assert.equal(now.cs.length, 2);
  assert.equal(now.from, 200 * S);
});

test("within twenty seconds is one burst: nothing comes between, and it waits for the next stretch", () => {
  const { rows, now } = foldTalk([said("a", 100 * S), said("b", 104 * S), said("c", 119 * S), said("d", 160 * S)], [c(90 * S), c(101 * S), c(110 * S), c(130 * S), c(170 * S)]);
  assert.equal(shape(rows), "[1] a b* c [3] d");
  // The stretch starts where the burst did, so what came inside it is counted there.
  assert.equal(rows[4].stretch.from, 100 * S);
  assert.equal(now.cs.length, 1);
});

test("a result or a call is a row of its own: Reddit before it and after it are two stretches", () => {
  const { rows } = foldTalk([said("a", 100 * S), { key: "r", place: 110 * S }, said("b", 115 * S)], [c(105 * S), c(112 * S)]);
  // b is still in a's burst (15 s): the card doesn't start the clock again.
  assert.equal(shape(rows), "a [1] r b");
});

test("a friend behind you speaks into the middle: only the stretch they're in is split", () => {
  const cs = [10, 20, 30, 40, 50, 60].map((s) => c(s * MIN));
  const before = foldTalk([said("a", 5 * MIN), said("b", 70 * MIN)], cs);
  const after = foldTalk([said("a", 5 * MIN), said("late", 35 * MIN), said("b", 70 * MIN)], cs);
  assert.equal(shape(before.rows), "a [6] b");
  assert.equal(shape(after.rows), "a [3] late [3] b");
});

test("nobody's spoken: no rows, and all of it is now", () => {
  const { rows, now } = foldTalk([], [c(1), c(2)]);
  assert.deepEqual(rows, []);
  assert.equal(now.cs.length, 2);
});

test("the count is of what came, not of the words kept; an off subreddit's aren't in it", () => {
  const ticks = [
    { place: 65 * S, sub: "lions", n: 3 },
    { place: 10 * S, sub: "lions", n: 40 },
    { place: 20 * S, sub: "Vikings", n: 7 },
    { place: 60 * S, sub: "lions", n: 1, more: true },
  ];
  const all = counter(ticks);
  assert.deepEqual(all(0, 60 * S), { n: 47, more: false });
  assert.deepEqual(all(0, 61 * S), { n: 48, more: true });
  assert.deepEqual(all(-Infinity, Infinity), { n: 51, more: true });
  assert.deepEqual(counter(ticks, ["vikings"])(0, 60 * S), { n: 40, more: false });
  assert.deepEqual(counter([])(0, 10), { n: 0, more: false });
});

test("the count's words: whole numbers, and a hundred at a time once some were missed", () => {
  assert.equal(countWords({ n: 77, more: false }), "77");
  assert.equal(countWords({ n: 1204, more: false }), "1,204");
  assert.equal(countWords({ n: 347, more: true }), "300+");
  assert.equal(countWords({ n: 42, more: true }), "42+");
});

test("a read that starts after the last one ended missed some; one that overlaps, a short one and the first didn't", () => {
  const newest = new Map();
  const read = (from, n) => Array.from({ length: n }, (_, i) => c(from + i * 100));
  assert.equal(missedBefore(read(0, 100), newest).size, 0, "the first read");
  assert.equal(missedBefore(read(5_000, 100), newest).size, 0, "it overlaps");
  const late = read(40_000, 100);
  assert.deepEqual([...missedBefore(late, newest)], [late[0].id]);
  assert.equal(missedBefore(read(90_000, 12), newest).size, 0, "a short read has everything");
});

test("what stands for a stretch: the votes once there are some, else the newest with something to say", () => {
  const voted = c(1, { score: 40, body: "lol" });
  const plain = c(2);
  const newer = c(3);
  const link = c(4, { body: "look at this one https://example.com/x right now" });
  const short = c(5, { body: "WOW" });
  const essay = c(6, { body: Array(40).fill("word").join(" ") });
  assert.equal(standsFor([voted, plain, newer]).id, voted.id);
  assert.equal(standsFor([plain, newer, link, short, essay]).id, newer.id);
  assert.equal(standsFor([plain, newer], null, newer.id).id, plain.id, "never the one at the foot");
  assert.equal(standsFor([plain], null, plain.id).id, plain.id, "unless it's all there is");
  assert.equal(standsFor([]), null);
  const mine = c(1, { sub: "DetroitLions" });
  const theirs = c(9, { sub: "minnesotavikings" });
  assert.equal(standsFor([mine, theirs], "detroitlions").id, mine.id, "your own team's a little ahead");
  assert.equal(standsFor([mine, { ...theirs, score: 3 }], "detroitlions").id, theirs.id, "but not ahead of votes");
});

test("the best six are told in the order they were said", () => {
  const cs = Array.from({ length: 20 }, (_, i) => c(i, { score: i % 3 === 0 ? 10 : 1 }));
  const six = topOf(cs, 6);
  assert.equal(six.length, 6);
  assert.deepEqual(six.map((x) => x.at), [...six.map((x) => x.at)].sort((a, b) => a - b));
  assert.ok(six.every((x) => x.score === 10));
});

test("what Reddit says now: the last few at once, then one of what's new, held long enough to read; nothing old, nothing twice", () => {
  const seen = new Set();
  const first = [c(1 * S), c(40 * S), c(41 * S), c(42 * S)];
  const a = nextNow(first, seen, null, 2);
  assert.deepEqual(a.show.map((x) => x.at), [41 * S, 42 * S]);
  assert.equal(nextNow(first, seen, null, 2), null, "nothing new");
  const more = [...first, c(43 * S), c(44 * S, { score: 9, body: "a long one ".repeat(12) }), c(45 * S)];
  const b = nextNow(more, seen, null, 2);
  assert.equal(b.show.length, 1);
  assert.equal(b.show[0].at, 44 * S);
  assert.equal(b.wait, 9 * S);
  assert.equal(heldFor(c(1)), 6 * S);
  assert.equal(nextNow(more, seen, null, 2), null, "what it passed over stays passed");
});

test("Reddit's room: two lines while people talk, most of it once they're quiet, all of it alone, none where both don't fit", () => {
  const at = (x) => footFor({ room: 400, amount: "few", alone: false, quiet: false, any: true, ...x });
  assert.equal(at({}), TWO_LINES);
  assert.equal(at({ quiet: true }), 240);
  assert.equal(at({ alone: true, quiet: true }), 400);
  assert.equal(at({ amount: "all" }), 136);
  assert.equal(at({ amount: "all", quiet: true }), 240);
  // Somebody's only just spoken: no third of the talk standing empty over "0 from Reddit".
  assert.equal(at({ amount: "all", since: false }), TWO_LINES);
  assert.equal(at({ quiet: true, since: false }), TWO_LINES);
  assert.equal(at({ amount: "off", alone: true }), 0);
  assert.equal(at({ any: false }), 0);
  assert.equal(at({ room: 180 }), 0);
  assert.equal(at({ room: 180, amount: "all" }), 0);
  assert.equal(at({ room: 180, quiet: true }), 108);
});

test("quiet is ninety seconds without a word, from when the last one reached you", () => {
  assert.equal(isQuiet(200 * S, 120 * S, 80 * S), false);
  assert.equal(isQuiet(200 * S, 100 * S, 100 * S), true);
  assert.equal(isQuiet(500 * S, 100 * S, 5 * S), false, "a friend behind you, just now");
  assert.equal(isQuiet(5, null, 0), true);
});

test("what's kept is thinned from the oldest: the newest whole, the best few of each minute before", () => {
  const cs = Array.from({ length: 1000 }, (_, i) => c(i * S, { score: i % 60 === 7 ? 50 : 1 }));
  const kept = thin(cs, 400);
  assert.deepEqual(kept.slice(-200), cs.slice(-200));
  assert.ok(kept.length < 400);
  for (let m = 0; m < 12; m++) assert.ok(kept.some((x) => x.at === (m * 60 + 7) * S), `minute ${m} keeps its best`);
  assert.equal(thin(cs, 2000), cs);
});

test("reading a stretch whole: whole minutes, no more than a read holds", () => {
  const flat = (n) => (a, b) => ((b - a) / MIN) * n;
  assert.deepEqual(readNext(90 * S, 200 * S, flat(10)), { from: 1 * MIN, to: 4 * MIN });
  assert.deepEqual(readNext(0, 60 * MIN, flat(10)), { from: 0, to: 10 * MIN });
  assert.deepEqual(readNext(0, 60 * MIN, flat(100)), { from: 0, to: 3 * MIN });
  assert.deepEqual(readNext(0, 60 * MIN, flat(900)), { from: 0, to: 1 * MIN }, "never nothing");
});
