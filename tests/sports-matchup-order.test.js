"use strict";
// The order your matchups in a league stand in (src/lib/sports/matchup-order.ts; BACKLOG 897, 898). Seen on the user's own phone, December 24:
// the NFL's Results went from Z to A by name, and all of last week's opened at once, since a game that was over was asked for its NEXT start
// alone and so stood as one with no time. The times are what the server says of a game once it's played (server/sports/mine.ts myGameTimes).
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { byStart, newestDay, startOf } = jiti("../src/lib/sports/matchup-order.ts");

const played = (title, at) => ({ title, at: startOf({ next: null, at }) });
// A week of games no list of this week's has any more: in no order, and named so that A to Z is wrong too.
const WEEK = [played("Vikings at Patriots", "2026-12-11T01:15:00Z"), played("Bears at Dolphins", "2026-12-13T18:00:00Z"), played("Steelers at Jaguars", "2026-12-15T01:15:00Z"), played("Bills at Packers", "2026-12-14T01:20:00Z"), played("Texans at Commanders", "2026-12-13T18:00:00Z")];

test("finished games stand newest first by when they were played, never by name", () => {
  assert.deepEqual([...WEEK].sort(byStart).reverse().map((m) => m.title), ["Steelers at Jaguars", "Bills at Packers", "Texans at Commanders", "Bears at Dolphins", "Vikings at Patriots"]);
});

test("Results opens on the newest game day alone, the East's: Sunday night's game is Sunday's", () => {
  assert.deepEqual(newestDay(WEEK).map((m) => m.title), ["Steelers at Jaguars"], "Monday's");
  assert.deepEqual(newestDay(WEEK.filter((m) => !/Steelers/.test(m.title))).map((m) => m.title), ["Bears at Dolphins", "Bills at Packers", "Texans at Commanders"]);
  assert.deepEqual(newestDay([]), []);
});

test("one to come is by its next start, and one nobody knows the time of is last", () => {
  assert.equal(startOf({ next: "2026-12-27T18:00:00Z", at: "2026-12-20T18:00:00Z" }), "2026-12-27T18:00:00Z");
  assert.equal(startOf({ next: null }), null, "a read a phone kept from before the start was in it");
  const some = [{ title: "A", at: null }, { title: "B", at: "2026-12-27T18:00:00Z" }, { title: "C", at: "2026-12-25T01:15:00Z" }];
  assert.deepEqual(some.sort(byStart).map((m) => m.title), ["C", "B", "A"]);
});
