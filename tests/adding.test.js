// Add to my shows (src/lib/game/adding.ts): which picture heads it, what's said over the name and on the yellow, and what of the season is a number.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const A = jiti("../src/lib/game/adding.ts");

// A Friday afternoon, by the phone's own clock.
const NOW = new Date(2026, 11, 25, 15, 0);
const at = (y, m, d, h = 20) => new Date(y, m - 1, d, h).toISOString();
const s = (o = {}) => ({ aired: 4, total: 10, status: "airing", premiere: "2026-12-04", next: null, lastAt: at(2026, 12, 23), ...o });
const TV = "https://static.tvmaze.com/uploads/images";

test("the picture: Home's, then the first episode's, then the listing's, then the poster", () => {
  const still = { medium: `${TV}/medium_landscape/1/1.jpg`, original: `${TV}/original_untouched/1/1.jpg` };
  const all = { ours: "https://image.tmdb.org/t/p/w1280/x.jpg#frame=64,20,1.25", still, listing: `${TV}/original_untouched/2/2.jpg`, poster: `${TV}/medium_portrait/3/3.jpg` };
  assert.deepEqual(A.wideOf(all), { src: all.ours, small: "https://image.tmdb.org/t/p/w300/x.jpg#frame=64,20,1.25", from: "ours" });
  assert.deepEqual(A.wideOf({ ...all, ours: null }), { src: still.original, small: still.medium, from: "still" });
  // A listing's wide picture often has the show's own lettering on it: only with no still.
  assert.deepEqual(A.wideOf({ ...all, ours: null, still: null }), { src: all.listing, from: "listing" });
  // A poster is all there is: the small one at once, and the upload over it.
  assert.deepEqual(A.wideOf({ poster: all.poster }), { src: `${TV}/original_untouched/3/3.jpg`, small: all.poster, from: "poster" });
  assert.deepEqual(A.wideOf({ poster: "/art/x.jpg" }), { src: "/art/x.jpg", from: "poster" });
  assert.equal(A.wideOf({}), null);
  assert.deepEqual(A.wideOf({ still: { medium: still.medium, original: null } }), { src: still.medium, from: "still" });
});

test("a tile wider than a poster has the show's wide picture, at a tile's size: a poster cut that wide loses the name on it", () => {
  const poster = "https://image.tmdb.org/t/p/w500/p.jpg#frame=50,10,1";
  assert.equal(A.tileArt({ wide: "https://image.tmdb.org/t/p/w1280/x.jpg#frame=64,20,1.25", poster }), "https://image.tmdb.org/t/p/w780/x.jpg#frame=64,20,1.25");
  assert.equal(A.tileArt({ wide: "/art/wide.jpg", poster }), "/art/wide.jpg");
  // With none it's the poster as the desk framed it; with neither, nothing.
  assert.equal(A.tileArt({ wide: null, poster }), poster);
  assert.equal(A.tileArt({}), null);
});

test("over the name", () => {
  const k = (o, mine = false) => A.kickerOf(s(o), mine, NOW);
  assert.equal(k({}), "On now");
  assert.equal(k({ lastAt: at(2026, 12, 25, 7) }), "New today");
  assert.equal(k({ status: "completed", aired: 10 }), "Finished");
  assert.equal(k({ status: "upcoming", aired: 0, premiere: "2027-01-07" }), "Starts January 7");
  assert.equal(k({ status: "upcoming", aired: 0, premiere: "2026-12-26" }), "Starts tomorrow");
  assert.equal(k({ status: "airing", aired: 0, premiere: "2026-12-25" }), "Starts today");
  assert.equal(k({ status: "upcoming", aired: 0, premiere: null }), "Coming up");
  assert.equal(k({ status: "upcoming", aired: 0, premiere: "2028-02-01" }), "Starts February 1, 2028");
  assert.equal(k({ lastAt: at(2026, 12, 25, 7) }, true), "On your list");
});

test("the yellow says what's next", () => {
  const n = (o, seen, word) => A.nextWords(s(o), seen, word, NOW);
  assert.equal(n({}, 0), "Next: Episode 1");
  assert.equal(n({}, 3), "Next: Episode 4");
  assert.equal(n({}, 3, "Game"), "Next: Game 4");
  // Caught up on one that's still going: the day of the next one.
  assert.equal(n({ next: { number: 5, airAt: at(2026, 12, 30) } }, 4), "Next: Wednesday");
  assert.equal(n({ next: { number: 5, airAt: at(2026, 12, 25, 21) } }, 4), "Next: today");
  assert.equal(n({ next: { number: 5, airAt: at(2026, 12, 26, 1) } }, 4), "Next: tomorrow");
  assert.equal(n({ next: { number: 5, airAt: at(2027, 1, 3) } }, 4), "Next: Jan 3");
  // A week off is the date, never the same weekday as today's.
  assert.equal(n({ next: { number: 5, airAt: at(2027, 1, 1) } }, 4), "Next: Jan 1");
  assert.equal(n({}, 4), "Next: Episode 5");
  assert.equal(n({ status: "completed", aired: 10 }, 10), "Nothing left to watch");
  // Its last one's out and its listing still says it's on.
  assert.equal(n({ aired: 10 }, 10), "Nothing left to watch");
  assert.equal(n({ status: "upcoming", aired: 0, premiere: "2027-01-07" }, 0), "Starts January 7");
  // Finished, and nobody knows how long it was.
  assert.equal(n({ status: "completed", aired: null, total: null }, 99), "Nothing left to watch");
  assert.equal(n({ status: "completed", aired: null, total: null }, 0), "Next: Episode 1");
});

test("the season as numbers", () => {
  // One out, none, or nobody knows: the two answers are enough.
  assert.equal(A.numbersOf(1, 10), null);
  assert.equal(A.numbersOf(0, 10), null);
  assert.equal(A.numbersOf(null, 10), null);
  // A short season shows the ones to come; a longer one only says them.
  assert.deepEqual(A.numbersOf(2, 8), { last: 8, toCome: 0, scrolls: false });
  assert.deepEqual(A.numbersOf(24, 30), { last: 24, toCome: 6, scrolls: false });
  assert.deepEqual(A.numbersOf(13, null), { last: 13, toCome: 0, scrolls: false });
  assert.deepEqual(A.numbersOf(28, 28), { last: 28, toCome: 0, scrolls: false });
  assert.deepEqual(A.numbersOf(29, 29), { last: 29, toCome: 0, scrolls: true });
  // More out than its listing said it'd have.
  assert.deepEqual(A.numbersOf(12, 10), { last: 12, toCome: 0, scrolls: false });
});

test("a season of hundreds draws only the rows in sight", () => {
  assert.deepEqual(A.rowsIn(39, 0, 52, 238), [0, 6]);
  const [from, till] = A.rowsIn(260, 900, 52, 238);
  assert.ok(from > 0 && till < 38 && till - from <= 12, `${from} to ${till}`);
  assert.ok(from * 52 <= 900 && till * 52 >= 900 + 238);
  assert.deepEqual(A.rowsIn(260, 0, 52, 238), [0, 8]);
  assert.equal(A.rowsIn(260, 99_999, 52, 238)[1], 38);
});

test("who stands where: only on what they've seen, never past what's out", () => {
  const at = A.standing([{ id: "a", seen: 0 }, { id: "b", seen: 3 }, { id: "c", seen: 3 }, { id: "d", seen: 12 }], 10);
  assert.deepEqual([...at].map(([n, p]) => [n, p.map((x) => x.id).join("")]), [[3, "bc"], [10, "d"]]);
});

test("which season, on its pill", () => {
  assert.equal(A.pillOf({ number: 51 }), "Season 51");
  assert.equal(A.pillOf({ number: 6, called: "5" }), "Season 5");
  assert.equal(A.pillOf({ number: 5, called: "New Blood" }), "New Blood");
});
