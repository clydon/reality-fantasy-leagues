// A game's page, its own part (lane 8 part 4; docs/design-round/l8-p4-page-shape.md): the line under the name, who won each episode, when a
// race was won, a guillotine's track, what makes you win said before the finale (src/lib/game/page-parts.ts), the season a game's own rule
// has (page-season.ts, on real engine states). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const P = jiti("../src/lib/game/page-parts.ts");
const { pageSeasonOf } = jiti("../src/lib/game/page-season.ts");
const { finaleNeed } = jiti("../src/lib/game/finale-need.ts");
const { compileGame } = jiti("../src/lib/game/game-page/compile.ts");

const page = (spec) => ({ page: compileGame(spec) });
const line = (spec, slots = null) => P.headLine(page(spec), "Episode", slots);
const lineup = { get: { by: "draft", each: 5 }, count: { start: 3 }, score: { by: "moments" } };

test("the line under the name: what you do, then how you win", () => {
  assert.equal(line({ ...lineup, rank: { by: "total" } }), "Start 3 each episode · most points wins");
  assert.equal(line({ ...lineup, rank: { by: "total", race: { to: 85 } } }), "Start 3 each episode · first to 85 wins");
  assert.equal(line({ ...lineup, rank: { by: "weeks" } }, 2), "Start 2 each episode · win the most episodes");
  assert.equal(line({ ...lineup, rank: { by: "matchups" } }), "Start 3 each episode · win your matchups");
  assert.equal(line({ ...lineup, rank: { by: "standing", cut: [{ at: { every: 4 } }] } }), "Start 3 each episode · last place goes every 4 episodes");
  assert.equal(line({ ...lineup, rank: { by: "standing", cut: [{ at: { every: 2 }, out: "half" }] } }), "Start 3 each episode · the bottom half goes every 2 episodes");
  assert.equal(line({ get: { by: "pick", each: 1 }, score: { by: "moments" }, rank: { by: "matchups" } }), "Pick someone each episode · head to head");
  assert.equal(line({ get: { by: "draft", each: 3 }, score: { by: "place" }, rank: { by: "total" } }), "A team of 3 · the longer they last, the better");
  assert.equal(line({ get: { by: "draft", each: 3 }, score: { by: "place", reverse: true }, rank: { by: "total" } }), "A team of 3 · the sooner they go, the better");
  assert.equal(line({ ...lineup, rank: { by: "total", teams: { of: 2 } } }), "Start 3 each episode · the best team total wins");
  assert.equal(line({ get: { by: "pick" }, score: { by: "survive", lives: 3 }, rank: { by: "standing" } }), "Pick who stays · 3 lives · last one standing");
});

test("a game in stages says its parts, never one stage's rule", () => {
  const stages = [{ id: "a", name: "Guillotine", game: { ...lineup, rank: { by: "standing", cut: [{ at: { every: 2 } }] } } }, { id: "b", name: "New draft", game: { ...lineup, rank: { by: "total" } } }];
  assert.equal(line({ stages, overall: { by: "points" } }), "Two parts: Guillotine, then New draft");
});

const sq = (xs) => xs.map(([points, won, total], i) => ({ episode: i + 1, points, total: total ?? null, best: false, won: !!won }));
test("who won each episode, by how much, a tie and a night nobody scored", () => {
  const plays = { episodes: [1, 2, 3], rows: { a: sq([[7.5, true], [4, true], [0, false]]), b: sq([[5, false], [4, true], [0, false]]) } };
  assert.deepEqual(P.episodesWon({ plays }), [
    { episode: 1, winners: ["a"], margin: 2.5, points: 7.5 },
    { episode: 2, winners: ["a", "b"], margin: null, points: 4 },
    { episode: 3, winners: [], margin: null, points: 0 },
  ]);
});

test("the episode a race was won in, and nobody who fell short", () => {
  const plays = { episodes: [1, 2], rows: { a: sq([[40, false, 40], [46, false, 86]]), b: sq([[41, false, 41], [41, false, 82]]) } };
  assert.deepEqual(P.reachedAt({ plays, ...page({ ...lineup, rank: { by: "total", race: { to: 85 } } }) }), { a: 2 });
});

test("a guillotine's track: who's left between the cuts, to the last episode", () => {
  const g = { ...page({ ...lineup, rank: { by: "standing", cut: [{ at: { every: 4 } }] } }), table: [1, 2, 3, 4], from: 6, through: 5 };
  assert.deepEqual(P.cutSteps(g, 13, (n) => `Ep ${n}`).map((s) => [s.name, s.when, s.state]), [["4 left", "Ep 6 to 9", "next"], ["3 left", "Ep 10 to 13", "next"]]);
  assert.deepEqual(P.cutSteps({ ...g, through: 9 }, 13, (n) => `Ep ${n}`).map((s) => s.state), ["done", "now"]);
});

test("what makes you win is said of the finale before it starts, of tonight once it's on", () => {
  const seats = [{ id: "a", name: "Alex", you: true, value: 10 }, { id: "b", name: "Jordan Lee", you: false, value: 14.5 }];
  const x = { lead: "points-race", seats, swing: null };
  assert.equal(finaleNeed(x).line, "You win if you outscore Jordan by more than 4.5 from here");
  assert.equal(finaleNeed({ ...x, ahead: true }).line, "You win if you outscore Jordan by more than 4.5 in the finale");
  const won = (a, b) => finaleNeed({ lead: "weeks-won", ahead: true, seats: [{ ...seats[0], value: a }, { ...seats[1], value: b }] }).line;
  assert.equal(won(6, 5), "You win unless Jordan wins the finale");
  assert.equal(won(5, 5), "Win the finale and you win it all");
  assert.equal(won(4, 5), "Win the finale and you're level with Jordan");
});

test("an Outlast's finale is bounded by how far theirs can still last and the open call: past that, it's won", () => {
  const cast = ["m", "j", "d"].map((id) => ({ id, name: id, left: false }));
  const facts = compileGame({ get: { by: "draft", each: 1 }, score: { by: "place" }, rank: { by: "total" } });
  const wg = { page: facts, cast, table: [{ playerId: "r", team: ["m"] }] };
  // Three left: theirs can outlast two.
  assert.equal(P.reachLeft(wg, "r"), 2);
  const seats = [{ id: "a", name: "Alex", you: true, value: 43, most: 2 }, { id: "r", name: "Riley", you: false, value: 33, most: 9 }];
  assert.equal(finaleNeed({ lead: "points-race", ahead: true, seats }).line, "You've won it: nobody can catch you");
  assert.equal(finaleNeed({ lead: "points-race", ahead: true, seats: [seats[0], { ...seats[1], most: 11 }] }).line, "You win unless Riley outscores you by more than 10 in the finale");
});

// ---------- on real engine states ----------

const CTX = { moments: [{ id: "individualImmunity", label: "Won immunity", defaultPoints: 3, answeredBy: "research" }], results: true, winner: true, roles: [], grouped: true, jury: true, votes: true, phases: [{ id: "premerge" }, { id: "merged" }] };
function league(spec, episodes = 4) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 9; i++) S.addCastaway(s, `C${i}`);
  s.players = ["ann", "bo", "cy"].map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  s.castaways.forEach((c, i) => (c.ownerIds = [["ann", "bo", "cy"][Math.floor(i / 3)]]));
  for (let n = 1; n <= episodes; n++) S.ensureEpisodeNumber(s, n, false);
  return s;
}
const out = (s, n, i) => S.addElimination(s, s.episodes.find((e) => e.number === n).id, s.castaways[i].id, "Voted Out");

test("a plain game has no season of its own: nothing is read for it", () => {
  const s = league({ preset: "outlast" });
  out(s, 1, 8);
  assert.equal(pageSeasonOf(s, "ann"), null);
});

test("a market's worth after each episode is the engine's own, the last one the one it stands at", () => {
  const s = league({ preset: "outlast", get: { by: "draft", each: 3, budget: { total: 100, trade: {} } }, count: { best: 3 }, score: { by: "moments", points: { individualImmunity: 3 } }, rank: { by: "worth" } });
  out(s, 1, 8);
  out(s, 2, 7);
  const w = pageSeasonOf(s, "ann").worth;
  assert.deepEqual(w.episodes, [1, 2]);
  const now = S.MarketLogic.view(s);
  for (const p of ["ann", "bo", "cy"]) assert.equal(w.seats[p].at(-1), now.worth[p]);
  assert.equal(w.seats.cy.length, 2);
});

test("the season story: a watcher's bench counts as many starters as anyone's, and who led a run of values", () => {
  const { slotsOf, ledFrom } = jiti("../src/new/show/season-story.ts");
  const week = (n) => ({ started: Array.from({ length: n }, (_, i) => ({ id: String(i), points: 1 })), bench: [] });
  assert.equal(slotsOf({ lineup: null, you: null, table: [{ weeks: [week(2)] }, { weeks: [week(1)] }] }), 2);
  assert.equal(slotsOf({ lineup: null, you: { weeks: [week(3)] }, table: [] }), 3);
  assert.equal(ledFrom({ a: [1, 2, 3, 5], b: [2, 2, 1, 4] }, "a", [6, 7, 8, 9]), 7);
  assert.equal(ledFrom({ a: [1], b: [2] }, "a", [6]), null);
});

test("before a head to head's first game, everyone's pairing once; none after it's played", () => {
  const s = league({ preset: "outlast", rank: { by: "matchups", odd: "bye" } });
  const f = pageSeasonOf(s, "ann").first;
  assert.equal(f.episode, 1);
  assert.deepEqual(f.pairs.flat().filter(Boolean).sort(), ["ann", "bo", "cy"]);
  assert.equal(f.pairs.length, 2);
  out(s, 1, 8);
  assert.equal(pageSeasonOf(s, "ann")?.first, undefined);
});
