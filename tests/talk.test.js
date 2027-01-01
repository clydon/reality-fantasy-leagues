// The watch along's talk as rows (src/lib/talk.ts; docs/design-round/watch-along-one-spec.md, "Reddit"): between two people Reddit is its best three and any a friend put
// their face on, what's left out is a line once there's enough of it and never between every two things said, people in a burst are never split, the count is of everything
// that came and not of the words kept, and Reddit's room at the foot is what friends aren't using. Run with `npm test`.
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
/** A line by its key, a comment as a dot, what's left out by its number. */
const shape = (rows) => rows.map((r) => (r.line ? r.key + (r.tight ? "*" : "") : r.said ? "." : `[${r.left.count.n}]`)).join(" ");
const many = (from, n, step = 2 * S) => Array.from({ length: n }, (_, i) => c(from + i * step));

test("between two people: the best three, in the order they were said, and what's left out in a line", () => {
  const cs = many(101 * S, 20);
  cs[2].score = cs[9].score = cs[15].score = 50;
  const rows = foldTalk([said("a", 100 * S), said("b", 200 * S)], cs);
  assert.equal(shape(rows), "a . . . [17] b");
  assert.deepEqual(rows.filter((r) => r.said).map((r) => r.said.id), [cs[2].id, cs[9].id, cs[15].id]);
  assert.equal(rows[4].left.cs.length, 17);
  assert.ok(rows[4].left.cs.every((x) => !rows[4].left.shown.has(x.id)), "none of them twice");
  // One or two over aren't worth a fold: they show.
  assert.equal(shape(foldTalk([said("a", 100 * S), said("b", 200 * S)], many(101 * S, 5))), "a . . . . . b");
});

test("one a friend put their face on shows, wherever it came", () => {
  const cs = many(101 * S, 20);
  const rows = foldTalk([said("a", 100 * S), said("b", 200 * S)], cs, { faced: new Set([cs[0].id]) });
  assert.equal(rows[1].said.id, cs[0].id);
  assert.equal(shape(rows), "a . . . . [16] b");
  // Since the last of them too, where it wasn't one of those chosen.
  assert.equal(shape(foldTalk([said("a", 1 * S)], many(2 * S, 3), { plainFrom: 0, picked: () => false, faced: new Set() })), "a");
  const few = many(2 * S, 3);
  assert.equal(shape(foldTalk([said("a", 1 * S)], few, { plainFrom: 0, picked: () => false, faced: new Set([few[1].id]) })), "a .");
});

test("the number's of what came, and never a line between every two things said", () => {
  const people = [100, 200, 300, 400, 500, 600].map((s, i) => said("abcdef"[i], s * S));
  const cs = people.flatMap((p) => many(p.place + 21 * S, 10));
  // Three people's words apart; what the ones between left out is in the next one's number.
  assert.equal(shape(foldTalk(people, cs)), "a . . . b . . . [14] c . . . d . . . e . . . [21] f . . .");
  const count = (from, to) => ({ n: from < 0 ? 0 : 40, more: to > 550 * S });
  const rows = foldTalk(people, cs, { count });
  assert.equal(shape(rows), "a . . . [37] b . . . c . . . d . . . [111] e . . . f . . .");
  assert.equal(rows.filter((r) => r.left)[1].left.from, 200 * S);
  // Too few to say anything of.
  assert.equal(shape(foldTalk(people.slice(0, 2), many(121 * S, 10))), "a . . . b");
});

test("one that's open stays the same one as somebody speaks", () => {
  const cs = many(221 * S, 30);
  const a = foldTalk([said("a", 100 * S), said("b", 200 * S)], cs).find((r) => r.left);
  const b = foldTalk([said("a", 100 * S), said("b", 200 * S), said("d", 300 * S)], cs).find((r) => r.left);
  assert.equal(a.key, b.key);
});

test("within twenty seconds is one burst: nothing comes between, and it waits till they're done", () => {
  const rows = foldTalk([said("a", 100 * S), said("b", 104 * S), said("c", 119 * S), said("d", 160 * S)], [c(90 * S), c(101 * S), c(110 * S), c(130 * S), c(170 * S)]);
  assert.equal(shape(rows), ". a b* c . . . d .");
});

test("the app's own lines keep their place among them: a stretch is between two people, whatever else happened in it", () => {
  const plays = [110, 120, 130, 140, 150].map((s) => ({ key: `p${s}`, place: s * S }));
  const cs = many(101 * S, 20);
  for (const i of [3, 8, 16]) cs[i].score = 90;
  assert.equal(shape(foldTalk([said("a", 50 * S), ...plays, said("b", 200 * S)], cs)), "a . p110 . p120 p130 . p140 p150 [17] b");
});

test("nobody's spoken: every one of them is a line, in order of time, and so is a poll (1142, 1175)", () => {
  const cs = Array.from({ length: 31 }, (_, i) => c(i * 10 * S));
  const polls = [{ key: "p1", place: 95 * S }, { key: "p2", place: 205 * S }];
  assert.equal(plainSince(polls, cs, 60, () => 60), -Infinity);
  const rows = foldTalk(polls, cs, { plainFrom: -Infinity });
  assert.equal(rows.length, 33);
  assert.ok(rows.every((r) => !r.left), "nothing's left out");
  const places = rows.map((r) => r.said?.place ?? r.line.place);
  assert.deepEqual(places, [...places].sort((a, b) => a - b));
  // One poll more, and every other row is where it was among the rest.
  assert.deepEqual(foldTalk(polls.slice(1), cs, { plainFrom: -Infinity }).map((r) => r.key), rows.map((r) => r.key).filter((k) => k !== "p1"));
});

test("a friend has spoken: only as many plain lines after them as fit, one at least, and none with no room", () => {
  const cs = [10, 20, 110, 120, 130, 140].map((s) => c(s * S));
  const talk = [said("a", 100 * S), said("b", 105 * S)];
  assert.equal(plainSince(talk, cs, 130, () => 60), 130 * S);
  assert.equal(plainSince(talk, cs, 5, () => 60), 140 * S);
  assert.equal(plainSince(talk, cs, 9999, () => 60), 110 * S, "nothing from before they spoke");
  assert.equal(plainSince(talk, cs, 0, () => 60), Infinity);
  assert.equal(shape(foldTalk(talk, cs, { plainFrom: 130 * S })), ". . a b* . . . .");
  // At A few, the ones that were chosen: the rest of them are nobody's gap.
  const picked = (x) => x.place % (20 * S) === 0;
  assert.equal(plainSince(talk, cs, 130, () => 60, picked), 120 * S);
  assert.equal(shape(foldTalk(talk, cs, { plainFrom: 120 * S, picked })), ". . a b* . . .");
});

test("how tall one is: its lines at the talk's width", () => {
  assert.ok(tallOf(c(0, { body: "short" }), 412) < 34);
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
