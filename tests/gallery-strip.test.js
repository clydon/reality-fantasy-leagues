// Start a game's How long? timeline (src/new/couch/gallery-bold/model.ts stripOf): the episodes a game would play, in cells.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { stripOf } = jiti("../src/new/couch/gallery-bold/model.ts");

const listed = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => ({ number: from + i, title: null, airAt: `2026-11-${String(10 + i).padStart(2, "0")}T01:15:00Z` }));
const input = (o) => ({ ep: "week", names: null, stages: [], total: 22, ownPace: false, sport: true, ...o });
const cells = (s) => s.cells.map((c) => `${c.top}:${c.under}${c.in ? "*" : ""}`);

test("the next to air: the aired before it, then the next two, the rest and the last", () => {
  const s = stripOf(input({ from: 10, aired: 9, listed: listed(10, 22) }), { from: 10, to: 10 });
  assert.equal(cells(s)[0], "1–9:aired");
  assert.equal(s.cells[1].top, "10");
  assert.ok(s.cells[1].in && !s.cells[2].in);
});

test("BACKLOG 383: a start on the week under way is its own cell, in the game, never folded into the played", () => {
  const s = stripOf(input({ from: 9, aired: 9, listed: listed(10, 22) }), { from: 9, to: 9 });
  assert.deepEqual(cells(s).slice(0, 3).map((c) => c.replace(/:(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d+/, ":day")), ["1–8:aired", "9:under way*", "10:day"]);
  // A show's Include it says "on now".
  assert.equal(stripOf(input({ sport: false, ep: "episode", from: 9, aired: 9, listed: listed(10, 22) }), { from: 9, to: null }).cells[1].under, "on now");
});
