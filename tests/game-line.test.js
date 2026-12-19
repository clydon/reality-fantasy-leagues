// A game's line read as plain numbers (src/lib/sports/game-line.ts; BACKLOG 551): each team's chance, its projected score and the total
// from one line, how much of a game is played from its clock, and "on pace for". No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const L = jiti("../src/lib/sports/game-line.ts");

test("one line gives the chance, the projected score and the total, away's then home's", () => {
  const p = L.projectionOf("football/nfl", { favorite: "home", by: 3, total: 44.5 });
  assert.deepEqual(p.chance, [41, 59]);
  // The favourite half the total plus half the spread: 23.75 and 20.75.
  assert.deepEqual(p.score, [21, 24]);
  assert.equal(p.total, 44.5);
  assert.deepEqual(L.projectionOf("football/nfl", { favorite: "away", by: 7, total: 47 }).score, [27, 20]);
  assert.deepEqual(L.projectionOf("basketball/nba", { favorite: "even", by: null, total: 220 }), { chance: [50, 50], score: [110, 110], total: 220 });
});

test("a sport whose line isn't a points spread says its total only; no line says nothing", () => {
  assert.deepEqual(L.projectionOf("hockey/nhl", { favorite: "home", by: 1.5, total: 6.5 }), { chance: null, score: null, total: 6.5 });
  assert.equal(L.projectionOf("football/nfl", null), null);
  assert.equal(L.projectionOf("football/nfl", { favorite: null, by: null, total: null }), null);
  // A favourite with no total: the chance, no score.
  assert.deepEqual(L.projectionOf("football/nfl", { favorite: "away", by: 3, total: null }), { chance: [59, 41], score: null, total: null });
});

test("the matchup read's line by side id, and the slate's re-export agree", () => {
  assert.deepEqual(L.lineFromMatchup({ favorite: "12", by: 3, even: false, total: 44.5 }, "6", "12"), { favorite: "home", by: 3, total: 44.5 });
  assert.equal(L.lineFromMatchup({ favorite: null, by: null, even: true, total: 40 }, "6", "12").favorite, "even");
  const { chanceFromLine } = jiti("../src/lib/sports/slate-standings.ts");
  assert.equal(chanceFromLine, L.chanceFromLine);
});

test("how much is played, from the clock or the feed's words", () => {
  assert.equal(L.playedAt("football/nfl", 1, "15:00"), 0);
  assert.equal(L.playedAt("football/nfl", 3, "7:30"), 0.625);
  assert.equal(L.playedAt("football/nfl", 5, "8:00"), 1);
  assert.equal(L.playedAt("baseball/mlb", 5, null), null);
  assert.equal(L.playedFromDetail("football/nfl", "Halftime"), 0.5);
  assert.equal(L.playedFromDetail("football/nfl", "End of 1st"), 0.25);
  assert.equal(L.playedFromDetail("football/nfl", "7:30 - 3rd"), 0.625);
  assert.equal(L.playedFromDetail("football/nfl", "4:12 - OT"), 1);
  assert.equal(L.playedFromDetail("basketball/mens-college-basketball", "10:00 - 2nd"), 0.75);
});

test("on pace for: so far plus the projection for the time left; a part's share and how much of it is played", () => {
  assert.equal(L.onPace(44.5, 10, 0.5), 32);
  assert.equal(L.onPace(44.5, 51, 1), 51);
  assert.deepEqual(L.partShare("football/nfl", [1, 2], false, 0.25), { share: 0.5, played: 0.5 });
  assert.deepEqual(L.partShare("football/nfl", [3, 4], true, 0.25), { share: 0.5, played: 0 });
  // Whole points (a half read as a betting line), and both whole numbers when it sits on the question's own line.
  assert.equal(L.totalWords(42.5, 44.5), "43");
  assert.equal(L.totalWords(44.5, 44.5), "44 or 45");
  assert.equal(L.totalWords(47, 44.5), "47");
  assert.equal(L.totalWords(47.5), "48");
});
