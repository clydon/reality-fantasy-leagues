// The shows offered before anybody types (src/lib/shelf.ts): on now, starting soon, just finished.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = jiti("../src/lib/shelf.ts");
const NOW = Date.parse("2026-12-23T15:00:00Z");
const s = (status, o = {}) => ({ status, premiere: null, ended: null, ...o });

test("which shelf a season is on", () => {
  assert.equal(S.shelfOf(s("airing"), NOW), "now");
  assert.equal(S.shelfOf(s("upcoming", { premiere: "2027-01-08" }), NOW), "soon");
  assert.equal(S.shelfOf(s("upcoming", { premiere: "2027-06-08" }), NOW), null, "months off");
  assert.equal(S.shelfOf(s("upcoming"), NOW), null, "no day yet");
  assert.equal(S.shelfOf(s("completed", { ended: "2026-11-24T21:00:00Z" }), NOW), "past");
  assert.equal(S.shelfOf(s("completed", { ended: "2026-07-01T21:00:00Z" }), NOW), null, "long over");
  assert.equal(S.shelfOf(s("completed"), NOW), null);
});
test("the day it starts, and the shelves with nothing on them left out", () => {
  assert.deepEqual([S.startsLine("2027-01-08"), S.startsLine(null)], ["Starts Jan 8", "Coming up"]);
  assert.deepEqual(S.onShelves([{ n: 1, shelf: "past" }, { n: 2, shelf: null }, { n: 3, shelf: "now" }]).map((x) => [x.title, x.shows.map((y) => y.n)]), [["On now", [3]], ["Just finished", [1]]]);
});

test("somebody asked what they watch: what their couch does first, on a shelf or none, and once", () => {
  const list = [
    { seasonId: "over", shelf: null },
    { seasonId: "on", shelf: "now" },
    { seasonId: "both", shelf: "now" },
    { seasonId: "past", shelf: "past" },
  ];
  assert.deepEqual(S.wallOf(list, new Set(["over", "both"])).map((x) => [x.title, x.shows.map((s) => s.seasonId)]), [["What your couch watches", ["over", "both"]], ["On now", ["on"]], ["Just finished", ["past"]]]);
  assert.deepEqual(S.wallOf(list).map((x) => x.key), ["now", "past"], "nobody asking: the shelves alone");
});

test("what the couch watches that I don't: shows alone, never a team's season or one game", () => {
  const on = { below: ["Riley"], packers: ["Sam"], game: ["Riley"], mine: ["Sam"], nobody: [] };
  const all = [["below", "competition"], ["packers", "sport"], ["game", "sport"], ["mine", "series"], ["nobody", "competition"]].map(([seasonId, kind]) => ({ seasonId, show: { kind } }));
  assert.deepEqual(S.couchsShows(all, new Set(["mine"]), (id) => on[id]).map((h) => h.seasonId), ["below"]);
});
