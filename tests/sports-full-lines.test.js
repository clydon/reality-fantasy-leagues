// A question about a stat worked out from others (hockey's points: goals and assists) reads it at your moment, on the phone's own lines
// (src/lib/sports/full-lines.ts; the live test of 2026-12-22: Haula's two assists were "0" all night). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { fullLines, countedOnly } = jiti("../src/lib/sports/full-lines.ts");
const { namedShareAt } = jiti("../src/lib/sports/moment-table.ts");

test("hockey's points are read off goals and assists; a line said on its own leaves them out", () => {
  const raw = { 1: { G: 3, A: 2 }, 2: { A: 2 }, 3: { SOG: 1 } };
  const full = fullLines("hockey/nhl", raw);
  assert.deepEqual([full[1].PTS, full[2].PTS, full[3].PTS ?? 0], [5, 2, 0]);
  assert.deepEqual(countedOnly("hockey/nhl", full[2]), raw[2]);
  const named = { take: "most", stat: "PTS", points: 3, picks: [{ playerId: "ann", ids: ["1", "3"] }, { playerId: "bo", ids: ["2"] }] };
  assert.equal(namedShareAt(named, raw), null, "the counts alone: nobody has any");
  assert.deepEqual(namedShareAt(named, full), { ann: 3, bo: 0 });
});

test("a line on its own says what it did before, whatever the sport works out from it", () => {
  for (const [league, raw] of [["basketball/nba", { PTS: 2, FGM: 1, FGA: 3 }], ["baseball/mlb", { AB: 4, H: 1 }], ["football/nfl", { CAR: 4, RYDS: 20 }], ["hockey/nhl", { SA: 30, SV: 28 }]])
    assert.deepEqual(countedOnly(league, fullLines(league, { 1: raw })[1]), raw, league);
});

test("a sport whose points the box score counts reads as it did", () => {
  assert.equal(fullLines("basketball/nba", { 1: { PTS: 11, REB: 3 } })[1].PTS, 11);
  assert.deepEqual(fullLines("golf/pga", { 1: { STR: 70 } }), { 1: { STR: 70 } });
});

test("what comes in only at the final isn't what a player did tonight: 27 points, never 29 minutes", () => {
  const { leadLine } = jiti("../src/lib/sports/box-words.ts");
  const said = (league, line) => leadLine(Object.entries(countedOnly(league, line)).map(([key, value]) => ({ key, value })), league, 3);
  assert.match(said("basketball/nba", { MIN: 29, PTS: 27, REB: 4, PM: 11 }), /^27 PTS/);
  assert.equal(said("basketball/nba", { MIN: 4 }), null, "on the floor and nothing else: nothing to say");
  assert.deepEqual(countedOnly("hockey/nhl", { TOI: 1120, A: 1, PM: 2 }), { A: 1 });
});
