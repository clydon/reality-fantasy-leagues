// Lane 6 part 43: who may read a game at their moment behind live (src/lib/sports/moment-read.ts momentMarkOf), and at what mark: the
// spoiler rule for a categories week so far at your moment on the watch along. Never more than the viewer has reached: a week only
// after every week before it is seen, and only when nothing else of it begun is held. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { momentMarkOf, momentsFrom, momentsWith, momentFor, momentsKey } = jiti("../src/lib/sports/moment-read.ts");

const held = { everything: false, ownMark: false, mark: 4, episode: 5, unseen: 0 };

test("shown everything: read as ever, at no mark (the games being played cut at the moment)", () => {
  assert.equal(momentMarkOf({ ...held, everything: true, mark: null }), null);
});

test("hiding sports scores, every week before it seen: through the week being watched", () => {
  assert.equal(momentMarkOf(held), 5);
});

test("a week further on than the one after your mark: not read (a week between would show)", () => {
  assert.equal(momentMarkOf({ ...held, mark: 3 }), undefined);
  assert.equal(momentMarkOf({ ...held, mark: 0 }), undefined);
});

test("another game of that week begun and not shown: not read (its lines would be in the week)", () => {
  assert.equal(momentMarkOf({ ...held, unseen: 1 }), undefined);
});

test("at a game's own pace or a late joiner's seat: not read (the mark is the game's own)", () => {
  assert.equal(momentMarkOf({ ...held, ownMark: true }), undefined);
});

test("a game that isn't one of the season's: not read", () => {
  assert.equal(momentMarkOf({ ...held, episode: null }), undefined);
});

test("a mark already past the week: kept (nothing less than you've seen)", () => {
  assert.equal(momentMarkOf({ ...held, mark: 6 }), 6);
});

const { reachedAt } = jiti("../src/lib/sports/moment-read.ts");
const plays = [
  { at: "2026-12-21T12:00:10Z" },
  { at: null },
  { at: "2026-12-21T12:00:40Z" },
  { at: "2026-12-21T12:01:30Z" },
  { at: "2026-12-21T12:01:30Z", final: true },
];
const start = Date.parse("2026-12-21T12:00:00Z");

test("the moment asked: the last play you've reached, so it moves only as a play reaches you", () => {
  assert.equal(reachedAt(plays, Date.parse("2026-12-21T12:00:50Z"), start), Date.parse("2026-12-21T12:00:40Z"));
  assert.equal(reachedAt(plays, Date.parse("2026-12-21T12:01:10Z"), start), Date.parse("2026-12-21T12:00:40Z"));
});

test("before the first play, the start (the week level); with neither, nothing asked", () => {
  assert.equal(reachedAt(plays, Date.parse("2026-12-21T12:00:05Z"), start), start);
  assert.equal(reachedAt([], Date.now(), null), null);
});

test("the final's correction is never a play reached", () => {
  assert.equal(reachedAt([{ at: "2026-12-21T12:00:10Z", final: true }], Date.parse("2026-12-21T13:00:00Z"), start), start);
});

const { startMoment } = jiti("../src/lib/sports/moment-read.ts");
const kick = Date.parse("2026-12-21T18:00:00Z");

test("Watch from the start: just before the first play", () => {
  assert.equal(startMoment([{ at: "2026-12-21T18:01:00Z" }, { at: "2026-12-21T18:03:00Z" }], true, kick), Date.parse("2026-12-21T18:01:00Z") - 1000);
});

test("a game on with no plays in yet starts at its own start, never 'not played yet' (lane 6 part 44)", () => {
  assert.equal(startMoment([], true, kick), kick);
  assert.equal(startMoment([{ at: "2026-12-21T19:00:00Z", final: true }], true, new Date(kick).toISOString()), kick);
});

test("before the start, or with no start known: nothing to watch from", () => {
  assert.equal(startMoment([], false, kick), null);
  assert.equal(startMoment([], true, null), null);
});

// Lane 6 part 64 (BACKLOG 673): a season's games as its page, Home's row and the Games sheet may tell them while you're behind on one.
const MIN = 60_000;
const NOW = Date.parse("2026-12-20T20:00:00Z");
const started = NOW - 100 * MIN;
const clock = (behind, wall = NOW, running = true) => ({ mode: "synced", at: wall - behind * MIN, wall, running });
const row = (o) => ({ event: "1", episode: 5, clock: null, place: null, taped: false, startsAt: started, finalAt: null, ...o });

test("behind live on a game being watched: it and the rest of the season at your moment", () => {
  const m = momentsFrom([row({ clock: clock(20) })], NOW);
  assert.deepEqual(m, { all: NOW - 20 * MIN, on: { 1: NOW - 20 * MIN }, before: 4 });
  assert.equal(momentFor(m, "2"), NOW - 20 * MIN, "another game of the week, as the watch along has it");
});

test("a clock paused and left holds its own game, and no other", () => {
  const wall = NOW - 60 * MIN;
  const place = { mode: "synced", moment: wall - 5 * MIN, wall, running: false };
  const m = momentsFrom([row({ clock: clock(5, wall, false), place })], NOW);
  assert.deepEqual(m, { all: null, on: { 1: wall - 5 * MIN }, before: 4 });
  assert.equal(momentFor(m, "2"), undefined, "as it stands now");
  const just = NOW - 5 * MIN;
  assert.equal(momentsFrom([row({ clock: clock(5, just, false), place: { ...place, moment: just - 5 * MIN, wall: just } })], NOW).all, just - 5 * MIN, "paused a moment ago: still watching");
});

test("walked off with the clock running: where you left it, never the end it ran on to by itself", () => {
  const wall = NOW - 90 * MIN;
  const place = { mode: "synced", moment: wall - 20 * MIN, wall, running: true };
  const left = row({ clock: clock(20, wall), place, finalAt: NOW - 60 * MIN, startsAt: NOW - 200 * MIN });
  assert.deepEqual(momentsFrom([left], NOW), { all: null, on: { 1: wall - 20 * MIN }, before: 4 });
  const near = NOW - 10 * MIN;
  assert.equal(momentsFrom([row({ clock: clock(20, near), place: { ...place, moment: near - 20 * MIN, wall: near } })], NOW).all, NOW - 20 * MIN, "ten minutes away: it still runs");
  assert.equal(momentsFrom([row({ clock: clock(20, wall), place, finalAt: wall - 30 * MIN })], NOW), null, "past its end when you left");
});

test("live, past its final, or not begun: nothing is held", () => {
  assert.equal(momentsFrom([], NOW), null);
  assert.equal(momentsFrom([row({ clock: { mode: "live" } })], NOW), null);
  assert.equal(momentsFrom([row({ clock: clock(20), finalAt: NOW - 30 * MIN })], NOW), null, "your clock is past it");
  assert.equal(momentsFrom([row({ clock: clock(20), startsAt: NOW + 5 * MIN })], NOW), null);
  assert.notEqual(momentsFrom([row({ clock: clock(20), finalAt: NOW - 10 * MIN })], NOW), null, "over live, not where you are");
});

test("watched as if live with no clock kept: as if it hadn't begun, the other games as they stand", () => {
  assert.deepEqual(momentsFrom([row({ taped: true })], NOW), { all: null, on: { 1: 0 }, before: 4 });
});

test("two games behind at once: each at its own moment; the rest at the later one", () => {
  const m = momentsFrom([row({ clock: clock(20) }), row({ event: "2", episode: 3, clock: clock(40) })], NOW);
  assert.deepEqual([momentFor(m, "1"), momentFor(m, "2"), momentFor(m, "3")], [NOW - 20 * MIN, NOW - 40 * MIN, NOW - 20 * MIN]);
  assert.equal(m.before, 2, "a pick waits at the week before the first of them");
  // The first's watch along: the second never past yours there.
  const at = momentsWith(NOW - 20 * MIN, "1", m);
  assert.deepEqual([momentFor(at, "1"), momentFor(at, "2")], [NOW - 20 * MIN, NOW - 40 * MIN]);
  assert.equal(momentsWith(NOW - 40 * MIN, "2", m), NOW - 40 * MIN, "the first is ahead of the second's: one moment does");
  assert.notEqual(momentsKey(m), momentsKey(at));
});

test("a clock's moment moves in steps, so a page asked again at once is the same read", () => {
  const key = (t) => momentsKey(momentsFrom([row({ clock: clock(20) })], t));
  assert.equal(key(NOW), key(NOW + 9_000));
  assert.notEqual(key(NOW), key(NOW + 10_000));
});
