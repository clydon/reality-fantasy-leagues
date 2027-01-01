// The watch along's talk as rows (src/lib/talk.ts; docs/PLAN-watch-along-talk.md, "The rules"): Reddit between two people is one row,
// people in a burst are never split, what it's saying now is only what came since, the count is of everything that came and not of the
// words kept, and Reddit's room at the foot is what friends aren't using. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { foldTalk, counter, countWords, missedBefore, standsFor, topOf, nextNow, footFor, isQuiet, thin, readNext, heldFor, plainSince, tallOf, TWO_LINES, cameIn, intoFor, firstOf, inMinutes } = jiti("../src/lib/talk.ts");

const S = 1000;
const MIN = 60 * S;
let id = 0;
const c = (at, more = {}) => ({ id: `c${++id}`, sub: "survivor", at, place: at, score: 1, body: "five words said right here", url: "", ...more });
const said = (key, at) => ({ key, place: at, person: true });
/** A line by its key, a stretch by how many are in it, a comment on its own as a dot. */
const shape = (rows) => rows.map((r) => (r.line ? r.key + (r.tight ? "*" : "") : r.said ? "." : `[${r.stretch.cs.length}]`)).join(" ");

test("Reddit between two people is one row; so is what's come since, all but the plain lines", () => {
  const cs = [c(50 * S), c(110 * S), c(150 * S), c(199 * S), c(201 * S), c(230 * S), c(231 * S)];
  const rows = foldTalk([said("a", 100 * S), said("b", 200 * S)], cs);
  assert.equal(shape(rows), "[1] a [3] b [3]");
  assert.equal(rows[4].stretch.from, 200 * S);
  const some = foldTalk([said("a", 100 * S), said("b", 200 * S)], cs, 230 * S);
  assert.equal(shape(some), "[1] a [3] b [1] . .");
  assert.equal(some[4].stretch.to, 230 * S, "what's folded is counted up to the first plain one");
  // A stretch somebody has open stays the same one as a friend speaks.
  assert.equal(foldTalk([said("a", 100 * S), said("b", 200 * S), said("d", 300 * S)], cs)[4].key, rows[4].key);
});

test("within twenty seconds is one burst: nothing comes between, and it waits for the next stretch", () => {
  const rows = foldTalk([said("a", 100 * S), said("b", 104 * S), said("c", 119 * S), said("d", 160 * S)], [c(90 * S), c(101 * S), c(110 * S), c(130 * S), c(170 * S)]);
  assert.equal(shape(rows), "[1] a b* c [3] d [1]");
  // The stretch starts where the burst did, so what came inside it is counted there.
  assert.equal(rows[4].stretch.from, 100 * S);
});

test("a result or a call is a row of its own: Reddit before it and after it are two stretches", () => {
  const rows = foldTalk([said("a", 100 * S), { key: "r", place: 110 * S }, said("b", 115 * S)], [c(105 * S), c(112 * S)]);
  // b is still in a's burst (15 s): the card doesn't start the clock again.
  assert.equal(shape(rows), "a [1] r b [1]");
});

test("a friend behind you speaks into the middle: only the stretch they're in is split", () => {
  const cs = [10, 20, 30, 40, 50, 60].map((s) => c(s * MIN));
  assert.equal(shape(foldTalk([said("a", 5 * MIN), said("b", 70 * MIN)], cs)), "a [6] b");
  assert.equal(shape(foldTalk([said("a", 5 * MIN), said("late", 35 * MIN), said("b", 70 * MIN)], cs)), "a [3] late [3] b");
});

test("nobody's spoken: every one of them is a line, in order of time, and so is a poll (1142, 1175)", () => {
  const cs = Array.from({ length: 31 }, (_, i) => c(i * 10 * S));
  const polls = [{ key: "p1", place: 95 * S }, { key: "p2", place: 205 * S }];
  assert.equal(plainSince(polls, cs, 60, () => 60), -Infinity);
  const rows = foldTalk(polls, cs, -Infinity);
  assert.equal(rows.length, 33);
  assert.ok(rows.every((r) => !r.stretch), "none of them behind a row");
  const places = rows.map((r) => r.said?.place ?? r.line.place);
  assert.deepEqual(places, [...places].sort((a, b) => a - b));
  // One poll more, and every other row is where it was among the rest.
  assert.deepEqual(foldTalk(polls.slice(1), cs, -Infinity).map((r) => r.key), rows.map((r) => r.key).filter((k) => k !== "p1"));
});

test("a friend has spoken: only as many plain lines after them as fit, one at least, and none with no room", () => {
  const cs = [10, 20, 110, 120, 130, 140].map((s) => c(s * S));
  const talk = [said("a", 100 * S), said("b", 105 * S)];
  assert.equal(plainSince(talk, cs, 130, () => 60), 130 * S);
  assert.equal(plainSince(talk, cs, 5, () => 60), 140 * S);
  assert.equal(plainSince(talk, cs, 9999, () => 60), 110 * S, "nothing from before they spoke");
  assert.equal(plainSince(talk, cs, 0, () => 60), Infinity);
  assert.equal(shape(foldTalk(talk, cs, 130 * S)), "[2] a b* [2] . .");
  // At A few, the ones that were chosen: the rest of them are nobody's gap.
  const picked = (x) => x.place % (20 * S) === 0;
  assert.equal(plainSince(talk, cs, 130, () => 60, picked), 120 * S);
  assert.equal(shape(foldTalk(talk, cs, 120 * S, picked)), "[2] a b* [1] . .");
});

test("how tall one is: its lines at the talk's width", () => {
  assert.ok(tallOf(c(0, { body: "short" }), 412) < 32);
  assert.ok(tallOf(c(0, { body: "x".repeat(200) }), 412) > 80);
  assert.ok(tallOf(c(0, { body: "x".repeat(200) }), 360) >= tallOf(c(0, { body: "x".repeat(200) }), 412));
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

test("A few: the best of what's there at once, then one of what's new, held long enough to read; nothing twice", () => {
  const seen = new Set();
  const chosen = new Set();
  const next = (cs, hold) => {
    const got = nextNow(cs, seen, chosen, null, hold);
    for (const x of got?.show ?? []) chosen.add(x.id);
    return got;
  };
  // Three minutes of it, twenty a minute.
  const first = Array.from({ length: 60 }, (_, i) => c(i * 3 * S, { score: 1 + (i % 20) }));
  const a = next(first);
  assert.equal(a.show.length, 15, "five a minute, as a history keeps");
  assert.ok(a.show.every((x) => x.score >= 16));
  assert.equal(next(first), null, "nothing new");
  const more = [...first, c(181 * S), c(182 * S, { score: 9, body: "a long one ".repeat(12) }), c(183 * S)];
  assert.equal(next(more, true), null, "one of them's open, or it's paused");
  const b = next(more);
  assert.deepEqual(b.show.map((x) => x.at), [182 * S]);
  assert.equal(b.wait, 9 * S);
  assert.equal(heldFor(c(1)), 6 * S);
  assert.equal(next(more), null, "what it passed over stays passed");
  // Gone on ten minutes: what's between is filled in too, paused or not.
  const on = [...more, ...Array.from({ length: 40 }, (_, i) => c(600 * S + i * 3 * S))];
  assert.equal(next(on, true).show.length, 10);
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

// ---- coming in (1199) ----

test("all that's been said is asked for as you come to a moment: opened, moved, or the phone put away", () => {
  const at = (moment, wall) => ({ moment, wall });
  assert.ok(cameIn(null, at(0, 0)), "just opened");
  assert.ok(!cameIn(at(0, 0), at(1 * S, 1 * S)), "the clock running on");
  assert.ok(!cameIn(at(9 * MIN, 0), at(9 * MIN, 1 * S)), "paused, it stands still");
  assert.ok(cameIn(at(20 * MIN, 0), at(19 * MIN, 1 * S)), "gone back");
  assert.ok(cameIn(at(20 * MIN, 0), at(41 * MIN, 1 * S)), "gone on");
  // Asleep: the clock ran on exactly as the wall did, and nothing was read in between.
  assert.ok(cameIn(at(20 * MIN, 0), at(40 * MIN, 20 * MIN)), "asleep for twenty minutes");
  assert.ok(!cameIn(at(20 * MIN, 0), at(21 * MIN, 1 * MIN)), "a tab behind another, looked at once a minute");
});

test("how far in is asked for in whole minutes, the minute you're in and never before it began", () => {
  assert.equal(intoFor(24 * MIN, MIN), 23 * MIN);
  assert.equal(intoFor(24 * MIN + 1, MIN), 24 * MIN, "the minute you're part way through: the end of it is held here till it's due");
  assert.equal(intoFor(0, MIN), 0);
  assert.equal(intoFor(30 * S, MIN), 0);
});

test("when the first comment is: the server's word for it, or one read since; never an older one, nor of a thread switched off", () => {
  const next = [{ sub: "survivor", at: 54 * S }, { sub: "Other", at: 20 * S }];
  assert.equal(firstOf({ next, pool: [], begins: 0, off: [] }), 20 * S);
  assert.equal(firstOf({ next, pool: [], begins: 0, off: ["other"] }), 54 * S);
  assert.equal(firstOf({ next: [], pool: [c(-5 * S), c(80 * S), c(30 * S, { score: -9 })], begins: 0, off: [] }), 80 * S);
  assert.equal(firstOf({ next: [], pool: [], begins: 0, off: [] }), null);
});

test("how long till it, in a game: minutes, never the game's own clock", () => {
  assert.equal(inMinutes(20 * S), "in a minute");
  assert.equal(inMinutes(61 * S), "in 2 min");
  assert.equal(inMinutes(12 * MIN), "in 12 min");
});
