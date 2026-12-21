// Lane 6 part 43: who may read a game at their moment behind live (src/lib/sports/moment-read.ts momentMarkOf), and at what mark: the
// spoiler rule for a categories week so far at your moment on the watch along. Never more than the viewer has reached: a week only
// after every week before it is seen, and only when nothing else of it begun is held. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { momentMarkOf } = jiti("../src/lib/sports/moment-read.ts");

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
