// Looking for a show by its name (src/lib/find-shows.ts): one row a show, the season most people mean chosen, and a season by its number.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const jiti = require("jiti")(__filename);
const { findShows, firstSeason } = jiti("../src/lib/find-shows.ts");

const season = (show, n, status = "completed", more = {}) => ({ show, label: `${show} ${n}`, seasonNumber: n, status, premiere: null, tvmazeId: null, country: "US", ...more });
const MOAT = [season("Moat", 14, "airing", { tvmazeId: 7 }), ...Array.from({ length: 13 }, (_, i) => season("Moat", 13 - i, "completed", { tvmazeId: 7 }))];
const KEEP = [season("Moat Keep", 3, "upcoming", { premiere: "2027-01-11", country: "AU" }), season("Moat Keep", 2, "completed", { country: "AU" })];
const ONE = season("Drawbridge", 1);
const LIST = [KEEP[0], ...MOAT, KEEP[1], ONE];
const said = (typed) => findShows(LIST, typed).map((f) => [f.season.label, f.all.length, f.more, f.named]);

test("a show is one row however many seasons it has, its own name before another that has it", () => {
  assert.deepEqual(said("moat"), [["Moat 14", 14, true, false], ["Moat Keep 3", 2, true, false]]);
  assert.deepEqual(said("  Moat  KEEP "), [["Moat Keep 3", 2, true, false]]);
  assert.deepEqual(said("nothing"), []);
  assert.deepEqual(said(" "), []);
});

test("of two called the same, what's on comes before what's over", () => {
  const list = [season("Moat", 1, "completed", { country: "GB", premiere: "1997-05-18" }), season("Moat", 2, "airing", { premiere: "2026-09-01" })];
  assert.deepEqual(findShows(list, "moat").map((f) => f.season.status), ["airing", "completed"]);
});

test("its name and a number find that season, as people say it, the one typed first", () => {
  assert.deepEqual(said("Moat 12"), [["Moat 12", 14, true, true]]);
  assert.deepEqual([said("moat season 12"), said("moat s12")].map((x) => x[0][0]), ["Moat 12", "Moat 12"]);
  // "1" begins ten to fourteen as well: the first season leads, and the others are there.
  assert.deepEqual(said("moat 1").map((x) => x[0]), ["Moat 1", "Moat 14", "Moat 13", "Moat 12", "Moat 11", "Moat 10"]);
});

test("a show with one season has nothing to pick; one whose third is all that's here has the listings' others", () => {
  assert.deepEqual(said("draw"), [["Drawbridge 1", 1, false, false]]);
  const third = season("Tower", 3, "completed", { tvmazeId: 9 });
  assert.equal(findShows([third], "tower")[0].more, true);
  // Nobody's listing to pick them from.
  assert.equal(findShows([{ ...third, tvmazeId: null }], "tower")[0].more, false);
});

test("the season meant by a show's name: on now, else the next to start, else the newest finished", () => {
  const pick = (...xs) => firstSeason(xs.map(([n, status, premiere = null]) => season("Moat", n, status, { premiere }))).seasonNumber;
  assert.equal(pick([5, "completed"], [7, "upcoming", "2027-01-11"], [6, "airing"]), 6);
  assert.equal(pick([5, "completed"], [9, "upcoming"], [8, "upcoming", "2027-05-01"], [7, "upcoming", "2027-01-11"]), 7);
  assert.equal(pick([3, "completed"], [5, "completed"], [4, "completed"]), 5);
});

test("two shows of one name in two countries are two shows", () => {
  const two = [season("Moat House", 2), season("Moat House", 9, "completed", { country: "UK" })];
  assert.deepEqual(findShows(two, "moat house").map((f) => f.season.country), ["US", "UK"]);
});
