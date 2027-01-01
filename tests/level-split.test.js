// Two level on a game's number (lane 7 part 19; src/lib/game/level-split.ts): what split them is said in a few words, on the row above and
// in the lead's line; where nothing split them they share the place. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const { splitOf, aheadWords, levelWords } = jiti("../src/lib/game/level-split.ts");
const { leadWords } = jiti("../src/lib/game/modules.ts");
const { tableOf } = jiti("../src/lib/game/game-view.ts");
const { finishLine } = jiti("../src/new/show/season-story.ts");

const g = (rank, score = "moments") => ({ rank: { by: rank }, score: { by: score } });
const split = (spec, a, b, ra = {}, rb = {}) => splitOf(spec, { row: ra, key: a }, { row: rb, key: b });

test("which part of the ranking split them, by how the game ranks", () => {
  assert.equal(split(g("total"), [44], [44]), null, "level on everything: they share the place");
  assert.equal(split(g("total"), [45], [44]), null, "the number says it");
  assert.deepEqual(split(g("weeks"), [1, 4, 88, 88], [1, 4, 80, 90]), { on: "points" });
  assert.deepEqual(split(g("matchups"), [0, 6, 120, -1], [0, 6, 110, -2]), { on: "points" });
  assert.deepEqual(split(g("matchups"), [0, 6, 120, -1], [0, 6, 120, -2]), { on: "seed" });
  assert.equal(split(g("matchups"), [2, 6, 120, -1], [1, 6, 130, -2]), null, "how far each went in the playoffs says itself");
  assert.deepEqual(split(g("worth"), [180, 40], [180, 30]), { on: "points" });
  // A pool on lives is drawn as hearts: points are said only where the hearts don't show the order.
  assert.deepEqual(split(g("standing", "survive"), [1, 20, 1], [1, 18, 1], { lives: 1 }, { lives: 1 }), { on: "points" });
  assert.equal(split(g("standing", "survive"), [1, 20, 2], [1, 18, 1], { lives: 2 }, { lives: 1 }), null);
});

test("an Outlast level on points names the castaway who lasted longer", () => {
  const c = (name, placementOrder, status = "eliminated") => ({ name, placementOrder, status });
  const best = split(g("total", "place"), [33, 16], [33, 14], { roster: [c("Ana Lopez", 3), c("Eric Miles", 16)] }, { roster: [c("Bo Dean", 14)] });
  assert.deepEqual(best, { on: "best finish", who: "Eric" });
  assert.equal(aheadWords(best), "Eric lasted longer");
  const still = split(g("total", "place"), [33, 16], [33, 14], { roster: [c("Eric Miles", null, "active")] }, { roster: [c("Bo Dean", 14)] });
  assert.equal(aheadWords(still), "Eric is still in");
  assert.equal(aheadWords({ on: "points", over: "Sam" }), "ahead of Sam on points");
  assert.equal(levelWords(best, "Riley", false), "Level with Riley · their Eric lasted longer");
  assert.equal(levelWords(best, "Riley", true), "Level with Riley · your Eric lasted longer");
});

test("the lead's words: behind or ahead on what split you, never a tie that isn't one", () => {
  const seat = (name, place, value, more = {}) => ({ name, place, value, ...more });
  const on = { split: { on: "points" } };
  const race = (...seats) => leadWords({ lead: "points-race", seats });
  assert.equal(race(seat("Riley Cho", 1, 9, on), seat("Alex", 2, 9, { you: true })).fact, "Behind Riley on points");
  assert.equal(race(seat("Riley Cho", 1, 9, on), seat("Alex", 2, 9, { you: true })).line, "2nd · behind Riley on points");
  assert.equal(race(seat("Alex", 1, 9, { you: true, ...on }), seat("Riley Cho", 2, 9)).fact, "Ahead of Riley on points");
  assert.equal(race(seat("Alex", 1, 9, { you: true }), seat("Riley Cho", 1, 9)).fact, "With Riley", "sharing the place");
  // Someone with more comes first.
  assert.equal(race(seat("Jo", 1, 12), seat("Riley Cho", 2, 9, on), seat("Alex", 3, 9, { you: true })).fact, "3 points behind Jo");
  const weeks = (...seats) => leadWords({ lead: "weeks-won", seats }).fact;
  assert.equal(weeks(seat("Riley Cho", 1, 4, on), seat("Alex", 2, 4, { you: true })), "4 episodes won · behind Riley on points");
  assert.equal(weeks(seat("Alex", 1, 4, { you: true, ...on }), seat("Riley Cho", 2, 4)), "4 episodes won · ahead of Riley on points");
});

test("the season's last line: tied only where the place is shared", () => {
  const row = (name, place, total, more = {}) => ({ playerId: name, name, place, rank: String(place), total, ...more });
  const you = row("Alex", 1, 33, { split: { on: "points" } });
  assert.equal(finishLine([you, row("Sam", 2, 33)], you), "Won · ahead of Sam on points");
  const tied = row("Alex", 1, 33, { rank: "T1" });
  assert.equal(finishLine([tied, row("Sam", 1, 33, { rank: "T1" })], tied), "Tied for 1st with Sam");
});

test("the table every view reads carries it", () => {
  const s = S.migrateLeagueState({
    settings: { leagueTypeId: "classic-draft", showFormat: "survivor", ownershipMode: "exclusive", teamSize: 2, startEpisode: 1 },
    players: ["ann", "bo", "cy"].map((id) => ({ id, name: id, color: "#000", active: true })),
    draftOrder: ["ann", "bo", "cy"],
    tribes: [],
    // Six out in order c0 to c4, c5 the winner: ann holds c0 and c5, bo c1 and c4, cy c2 and c3 (level on 5 each).
    castaways: [0, 1, 2, 3, 4, 5].map((i) => ({ id: `c${i}`, name: `C${i} Person`, status: "active", tribeId: null, ownerIds: [["ann", "bo", "cy", "cy", "bo", "ann"][i]], placementOrder: null, exitMethod: null, exitEpisodeId: null })),
    episodes: [1, 2, 3, 4, 5].map((n) => ({ id: `ep${n}`, number: n, events: [], scoringEvents: [], bets: [], picks: [], lineups: {} })),
  });
  for (let n = 1; n <= 5; n++) S.addElimination(s, `ep${n}`, `c${n - 1}`, "Voted Out");
  const rows = tableOf(s, "ann", () => null);
  assert.deepEqual(rows.map((r) => [r.playerId, r.total]), [["ann", rows[0].total], ["bo", rows[0].total], ["cy", rows[0].total]], "level on points");
  assert.deepEqual(rows.map((r) => r.place), [1, 2, 3]);
  assert.deepEqual(rows.map((r) => (r.split ? aheadWords(r.split) : null)), ["C5 is still in", "C4 lasted longer", null]);
});

test("nobody's in a place before there's anything to be placed by: what they all have, or nothing", () => {
  const seat = (name, more = {}) => ({ name, place: 1, value: 0, ...more });
  const on = (x, more = {}) => { const w = leadWords({ seats: ["Alex", "Riley Cho", "Jo"].map((n, i) => seat(n, { ...more, ...(i ? {} : { you: true }) })), ...x }); return [w.line, w.chip, w.fact]; };
  for (const lead of ["points-race", "weeks-won", "streak", "pool", "race"]) for (const t of on({ lead, raceTo: 50 })) assert.doesNotMatch(t, /1st|[Tt]ied|[Ww]ith Riley|[Ll]evel/, `${lead}: ${t}`);
  assert.deepEqual(on({ lead: "points-race" }), ["No points yet", "", "No points yet"]);
  assert.deepEqual(on({ lead: "points-race", once: true }), ["Points at the finale", "", "Points at the finale"]);
  assert.deepEqual(on({ lead: "points-race", unit: "bank", held: true }, { value: 500 })[0], "Bank 500");
  assert.match(on({ lead: "pool" }, { lives: 2 })[0], /^Still in . 2 lives left$/);
  // One point, and there's a place to be in.
  const two = leadWords({ lead: "points-race", seats: [seat("Alex", { you: true, value: 2 }), seat("Riley Cho", { place: 2 })] });
  assert.match(two.line, /^1st/);
  // Level on something they've earned is a tie still.
  assert.equal(leadWords({ lead: "points-race", seats: [seat("Alex", { you: true, value: 9 }), seat("Riley Cho", { value: 9 })] }).fact, "With Riley");
});
