// A game with one person in it (lane 7 part 19; src/lib/game/alone.ts, docs/design-round/l7-p19-alone-shape.md): the game's own number and
// what it's measured against, on every view; never a place, a win, or a night's best against nobody. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const A = jiti("../src/lib/game/alone.ts");
const M = jiti("../src/lib/game/modules.ts");
const { teamNightWords } = jiti("../src/lib/game/episode-view.ts");
const { headLine } = jiti("../src/lib/game/page-parts.ts");
const { tableOf } = jiti("../src/lib/game/game-view.ts");
const S = require("../src/lib/game/state-logic.js");

test("one yardstick a game, the one it already holds", () => {
  assert.equal(A.yardOf({ value: 25, raceTo: 85, lineup: { got: 25, best: 36, started: true } }), "60 points to the finish", "a race says its finish alone");
  assert.equal(A.yardOf({ value: 86.5, raceTo: 85 }), "past the finish at 85");
  assert.equal(A.yardOf({ value: 83.5, raceTo: 85, over: true }), "1.5 points short of 85");
  assert.equal(A.yardOf({ value: 1070, bank: 500 }), "up 570 from 500");
  assert.equal(A.yardOf({ value: 380.4, bank: 500 }), "down 120 from 500");
  assert.equal(A.yardOf({ value: 500, bank: 500 }), "level with the 500 you started on");
  assert.equal(A.yardOf({ value: 115, budget: 100 }), "up $15 from $100");
  assert.equal(A.yardOf({ value: 25, lineup: { got: 25, best: 36, started: true } }), "69% of possible points");
  assert.equal(A.yardOf({ value: 0, lineup: { got: 0, best: 36, started: false } }), null, "nobody started: no share of anything");
  assert.equal(A.yardOf({ value: 24, team: { still: 3, of: 3 } }), "3 of 3 still in");
  assert.equal(A.yardOf({ value: 24, team: { still: 0, of: 3 } }), "all of yours are out");
  assert.equal(A.yardOf({ value: 49, team: { still: 0, of: 3, best: { name: "Sharonda", place: 1 } } }), "your Sharonda won the show");
  assert.equal(A.yardOf({ value: 46, team: { still: 0, of: 3, best: { name: "Devin", place: 2 } } }), "your Devin finished 2nd");
  assert.equal(A.yardOf({ value: 5, picks: { right: 5, of: 5 } }), "right on 5 of 5");
  assert.equal(A.yardOf({ value: 13 }), null);
});

test("your best night: from the second one on, and only for something", () => {
  const n = (...xs) => xs.map((points, i) => ({ episode: i + 1, points }));
  assert.equal(A.bestNight(n(4)), null, "one night is no best");
  assert.deepEqual(A.bestNight(n(4, 8.5, 2)), { episode: 2, points: 8.5 });
  assert.equal(A.bestNight(n(0, -2)), null);
  assert.equal(A.bestNight(n(3, 1, 3)), null, "two level: neither stands out");
  assert.equal(A.bestNightWords(n(3, 1, 3, 3), (e) => `Ep ${e}`), "best night +3, 3 times");
  assert.equal(A.bestNightWords(n(3, 1, 3), (e) => `Ep ${e}`), "best night +3, twice");
  assert.deepEqual(A.nightsOf({ through: 2, season: { worth: { episodes: [1, 2], seats: { a: [127, 105] } } }, prices: { budget: 100 } }, "a"), [{ episode: 1, points: 27 }, { episode: 2, points: -22 }]);
  assert.equal(A.bestYet(n(4, 2, 5)), true);
  assert.equal(A.bestYet(n(4, 5, 5)), false, "level with one before isn't the best yet");
  assert.equal(A.bestYet(n(4)), false);
  assert.equal(A.bestNightWords(n(4, 8.5, 2), (e) => `Ep ${e}`), "best night Ep 2, +8.5");
});

test("the lead's words: the number where a place would be, then its yardstick; a season over is won by nobody", () => {
  const one = (lead, value, alone, more = {}) => M.leadWords({ lead, seats: [{ name: "Alex", place: 1, value, you: true, alone }], ...more });
  const w = one("points-race", 25, "70% of your best lineup");
  assert.deepEqual([w.chip, w.fact, w.line], ["25 points", "70% of your best lineup", "25 points · 70% of your best lineup"]);
  assert.equal(one("streak", 5, "right on 5 of 5").chip, "5 in a row");
  assert.equal(one("worth", 115, "up $15 from $100").chip, "$115");
  assert.equal(one("points-race", 1070.4, "up 570 from 500", { unit: "bank" }).chip, "1,070");
  assert.equal(one("points-race", 10, null, { unit: "lines" }).line, "10 lines");
  const end = M.lifeWords({ life: "end", game: "Called It", winners: ["You"], you: { place: 1, tied: false, won: true }, alone: { line: "44 points · best night Ep 9, +6", chip: "44 points" } });
  assert.deepEqual(end, { line: "44 points · best night Ep 9, +6", chip: "44 points" });
  assert.deepEqual(M.cardWords(w, { life: "end", line: w.line }, { place: 1, alone: true }), { chip: "25 points", fact: "70% of your best lineup", won: false });
  assert.deepEqual(M.endNotice("Called It", { winners: ["You"], you: { place: 1, tied: false, won: true }, alone: "44 points" }), { title: "Called It is over", body: "44 points" });
  const out = M.aloneEnd({ lives: 0, out: true, alone: "right on 7 of 9" }, w);
  assert.deepEqual(out, { line: "Out of lives · right on 7 of 9", chip: "Out", fact: "Right on 7 of 9" });
  // The couch's own game, with one of you.
  assert.equal(M.togetherWords({ alone: true, coop: { result: "lost" } }), "You lost");
  assert.equal(M.leadWords({ lead: "co-op", seats: [{ name: "Alex", place: 1, value: 0, you: true }], coop: { lives: 2 } }).line, "You have 2 lives left");
});

test("the night: praised only when it was your best, never still 1st", () => {
  const part = (before, after, nights, more = {}) => ({
    table: {
      rows: [{ playerId: "a", name: "Alex", you: true, before: { place: 1, rank: "1", total: before }, after: { place: 1, rank: "1", total: after }, alone: null }],
      nights: nights.map((points, i) => ({ episode: i + 1, points })),
      ...more,
    },
  });
  assert.deepEqual(teamNightWords(part(16.5, 25, [8, 8.5, 8.5]), 3), { head: "+8.5 points", body: "25 points so far" });
  assert.deepEqual(teamNightWords(part(16, 25, [8, 8, 9]), 3), { head: "your best night yet", body: "+9 points · 25 points so far" });
  assert.deepEqual(teamNightWords(part(16, 16, [8, 8, 0]), 3), { head: "no points", body: "16 points so far" });
  assert.deepEqual(teamNightWords(part(16, 25, [8, 8, 9]), 3, { gone: ["Ori"] }), { head: "Ori went home", body: "+9 points · 25 points so far" });
  assert.deepEqual(teamNightWords(part(16, 18, [8, 8, 2], { over: true }), 3), { head: "+2 points", body: "18 points in all" });
});

test("the line under its name promises no win over anyone", () => {
  const page = (rank, facts = {}, get = "draft") => ({ get, rank, main: "team", places: [], questions: [], stages: null, facts: { start: 3, scoreBy: "moments", ...facts } });
  const say = (p, seats) => headLine({ page: p, table: Array.from({ length: seats }, () => ({})) }, "Episode", 3);
  assert.equal(say(page("total"), 4), "Start 3 each episode · most fantasy points wins");
  assert.equal(say(page("total"), 1), "Start 3 each episode");
  assert.equal(say(page("total", { raceTo: 85 }), 1), "Start 3 each episode · first to 85");
});

test("a table of one carries its yardstick; with anyone beside them, never", () => {
  const league = (people) =>
    S.migrateLeagueState({
      settings: { leagueTypeId: "classic-draft", showFormat: "survivor", ownershipMode: "shared", teamSize: 2, startEpisode: 1 },
      players: people.map((id) => ({ id, name: id, color: "#000", active: true })),
      draftOrder: people,
      tribes: [],
      castaways: [0, 1, 2, 3].map((i) => ({ id: `c${i}`, name: `C${i} Person`, status: "active", tribeId: null, ownerIds: i < 2 ? people : [], placementOrder: null, exitMethod: null, exitEpisodeId: null })),
      episodes: [1, 2].map((n) => ({ id: `ep${n}`, number: n, events: [], scoringEvents: [], bets: [], picks: [], lineups: {} })),
    });
  const one = league(["ann"]);
  S.addElimination(one, "ep1", "c0", "Voted Out");
  assert.equal(tableOf(one, "ann", () => null)[0].alone, "1 of 2 still in");
  assert.ok(tableOf(league(["ann", "bo"]), "ann", () => null).every((r) => !("alone" in r)));
});
