// A game's matchup for a pick (src/lib/sports/pick-matchup.ts; docs/design-round/week-pickem-journey.md): records from the regular
// season's finals, the home or away record where this game is played, the last five newest first (never the game itself), points a
// game, who's hurt (out first, then the sport's own position order), their meetings, and the line read from the book's words. No
// server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const M = jiti("../src/lib/sports/pick-matchup.ts");

const BUF = { id: "2", short: "Bills", abbreviation: "BUF" };
const KC = { id: "12", short: "Chiefs", abbreviation: "KC" };
const NYJ = { id: "20", short: "Jets", abbreviation: "NYJ" };
let n = 0;
const g = (day, opp, home, [a, b], o = {}) => ({
  id: o.id ?? `g${++n}`,
  at: `2026-${day}T18:00:00Z`,
  stage: o.stage ?? "regular",
  home,
  opponent: opp,
  score: [a, b],
  result: a > b ? "W" : a < b ? "L" : "T",
  final: o.final ?? true,
  calledOff: false,
});

const bills = {
  id: "2",
  short: "Bills",
  games: [
    g("09-07", NYJ, true, [31, 10]),
    g("09-14", KC, false, [24, 27]),
    g("09-21", NYJ, false, [20, 20]),
    g("08-20", NYJ, true, [3, 30], { stage: "pre" }),
    { id: "today", at: "2026-12-06T18:00:00Z", stage: "regular", home: false, opponent: KC, score: null, result: null, final: false, calledOff: false },
  ],
  roster: [
    { id: "p1", name: "Kicker Guy", position: "PK", injury: { code: "O", status: "Out" } },
    { id: "p2", name: "Josh Arm", position: "QB", injury: { code: "Q", status: "Questionable" } },
    { id: "p3", name: "Wide Out", position: "WR", injury: { code: "O", status: "Out" } },
    { id: "p4", name: "Healthy One", position: "RB", injury: null },
    { id: "p5", name: "Day To Day", position: "TE", injury: { code: "DTD", status: "Day-To-Day" } },
  ],
};
const chiefs = { id: "12", short: "Chiefs", games: [g("09-14", BUF, true, [27, 24]), g("09-28", NYJ, true, [17, 21])], roster: null };

test("records, where it's played, last five and points a game, from the regular season's finals", () => {
  const m = M.pickMatchup("today", bills, chiefs, null, ["QB", "RB", "WR", "TE", "PK"]);
  const [b, k] = m.sides;
  assert.equal(b.record, "1-1-1", "the preseason's loss doesn't count; the tie does");
  assert.deepEqual(b.where, { home: false, record: "0-1-1" }, "the away side's record away");
  assert.deepEqual(k.where, { home: true, record: "1-1" }, "the home side's record at home");
  assert.deepEqual(b.last.map((x) => x.result), ["T", "L", "W"], "newest first, never the game itself or the preseason");
  assert.deepEqual(b.points, { scored: 25, allowed: 19 });
});

test("who's hurt: out first, then the sport's own position order; any other status (day-to-day) last; the healthy left out", () => {
  const m = M.pickMatchup("today", bills, chiefs, null, ["QB", "RB", "WR", "TE", "PK"]);
  assert.deepEqual(m.sides[0].hurt.map((h) => h.name), ["Wide Out", "Kicker Guy", "Josh Arm", "Day To Day"]);
  assert.equal(m.sides[0].rosterKnown, true);
  assert.equal(m.sides[1].rosterKnown, false, "no roster read: unknown, not 'nobody hurt'");
  assert.deepEqual(m.sides[1].hurt, []);
});

test("their meetings this season, the winner first in the score", () => {
  const m = M.pickMatchup("today", bills, chiefs, null);
  assert.equal(m.meetings.length, 1);
  assert.equal(m.meetings[0].winner, "12");
  assert.deepEqual(m.meetings[0].score, [27, 24]);
});

test("the line from the book's words: the favorite by abbreviation, even, a total alone, none", () => {
  const sides = [BUF, KC];
  assert.deepEqual(M.lineOf({ details: "KC -3.5", spread: -3.5, overUnder: 47.5 }, sides), { favorite: "12", by: 3.5, even: false, total: 47.5 });
  assert.deepEqual(M.lineOf({ details: "EVEN", spread: 0, overUnder: 44 }, sides), { favorite: null, by: null, even: true, total: 44 });
  assert.deepEqual(M.lineOf({ details: "", overUnder: 41 }, sides), { favorite: null, by: null, even: false, total: 41 });
  assert.equal(M.lineOf({ details: "DAL -3" }, sides), null);
  assert.equal(M.lineOf(null, sides), null);
});

test("before any final: no record, no points, nothing in the last five", () => {
  const fresh = { id: "2", short: "Bills", games: [], roster: [] };
  const s = M.pickMatchup("x", fresh, chiefs, null).sides[0];
  assert.equal(s.record, null);
  assert.equal(s.where, null);
  assert.equal(s.points, null);
  assert.deepEqual(s.last, []);
  assert.equal(s.rosterKnown, true);
});
