// The reveal's game slide, every kind of game (lane 8 part 1; docs/design-round/l8-p1-slide-shape.md): the rows and lines a game's rule
// earns (src/lib/game/slide-rows.ts), the night of a game with no team (episode-view.ts plainNight, through revealIn), and which games get
// a slide (slidesOf). Real engine states, no server, no database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const R = jiti("../src/lib/game/slide-rows.ts");
const { revealIn, slidesOf, teamNightWords } = jiti("../src/lib/game/episode-view.ts");

const CTX = { moments: [{ id: "individualImmunity", label: "Won immunity", defaultPoints: 3, answeredBy: "research" }], results: true, winner: true, roles: [], grouped: true, jury: true, votes: true, phases: [{ id: "premerge" }, { id: "merged" }] };
const PLAYERS = ["ann", "bo", "cy"];
const REF = { leagueId: "L", name: "Game", gameType: "", gameName: "Game", yourRole: null, solo: null };

/** Nine castaways C0 to C8, three seats holding three each in order (ann C0-C2, bo C3-C5, cy C6-C8) where the game drafts. */
function league(spec, { held = true } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 9; i++) S.addCastaway(s, `C${i}`);
  s.players = PLAYERS.map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  if (spec.preset === "survival-pool") S.updateSettings(s, "leagueTypeId", "pickem");
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  if (held) s.castaways.forEach((c, i) => (c.ownerIds = [PLAYERS[Math.floor(i / 3)]]));
  for (let n = 1; n <= 5; n++) S.ensureEpisodeNumber(s, n, false);
  return s;
}
const ep = (s, n) => s.episodes.find((e) => e.number === n);
const cid = (s, i) => s.castaways[i].id;
function tribal(s, n, gone, votes = []) {
  S.addElimination(s, ep(s, n).id, cid(s, gone), "Voted Out");
  ep(s, n).voteRecord = { sure: true, votes: votes.map(([a, b]) => [cid(s, a), cid(s, b)]), out: [cid(s, gone)] };
}

test("a bounty's rows: who of yours did it, or who it was paid to, adding up to the engine's own points", () => {
  const s = league({ preset: "outlast", score: { by: "place", bounty: { points: 2 } } });
  // bo's C3 voted out by ann's C0 and C1 and cy's C6: ann takes 4, cy 2, bo pays 6.
  tribal(s, 1, 3, [[0, 3], [1, 3], [6, 3], [4, 3], [3, 0]]);
  const at = (who) => R.bountyRows(s, ep(s, 1), who).map((r) => [r.label, r.line, r.points]);
  assert.deepEqual(at("ann"), [["Bounty on C3", "Voted out by your C0 and C1", 4]]);
  assert.deepEqual(at("cy"), [["Bounty on C3", "Voted out by your C6", 2]]);
  assert.deepEqual(at("bo"), [["Bounty on your C3", "Paid to ann and cy", -6]]);
  const lines = S.BountyLogic.episodeLines(s, ep(s, 1), S.BountyLogic.of(s));
  for (const p of PLAYERS) assert.equal(R.bountyRows(s, ep(s, 1), p).reduce((t, r) => t + r.points, 0), lines.get(p));
  // On the slide they're rows, and the night still adds up.
  assert.deepEqual(revealIn(REF, s, "ann", 1, () => null).moved.map((r) => r.points), [4]);
  // No bounty in the game: none.
  assert.deepEqual(R.bountyRows(league({ preset: "outlast" }), ep(s, 1), "ann"), []);
});

test("the season's changes name a castaway as every other row does", () => {
  const s = league({ preset: "outlast", score: { by: "place", bounty: { points: 2 } } });
  Object.assign(s.castaways[3], { name: "Danny Kilby", goesBy: "Kilby" });
  tribal(s, 1, 3, [[0, 3]]);
  assert.deepEqual(R.bountyRows(s, ep(s, 1), "ann").map((r) => r.label), ["Bounty on Kilby"]);
  assert.deepEqual(R.seasonChanges(s, "ann"), [{ episodes: [1], line: "Bounty on Kilby: you +2, bo −2" }]);
});

/** A pool on two lives with a mulligan and a buyback, a second pick that counts every night. */
const LIVES = { preset: "survival-pool", get: { by: "pick", second: { fallback: "counts" } }, score: { by: "survive", lives: 2, mulligans: 1, buyback: { times: 1, before: { episode: 4 }, cost: 1 } }, rank: { by: "standing" } };
const pick = (s, n, who, a, b) => (ep(s, n).picks = [...(ep(s, n).picks || []), { playerId: who, castawayId: cid(s, a), ...(b === undefined ? {} : { second: cid(s, b) }) }]);

test("a pool's night beside each name: who went, a mulligan, else who was picked", () => {
  const s = league(LIVES, { held: false });
  pick(s, 1, "ann", 0, 8);
  pick(s, 1, "bo", 1, 0);
  pick(s, 2, "ann", 0, 7);
  pick(s, 2, "bo", 2, 1);
  tribal(s, 1, 8);
  tribal(s, 2, 7);
  assert.equal(R.poolDid(s, "ann", 1), "Used a mulligan");
  assert.equal(R.poolDid(s, "bo", 1), "C1 and C0");
  assert.equal(R.poolDid(s, "ann", 2), "C7 went home");
  assert.equal(R.poolDid(s, "cy", 1), "Used a mulligan");
  // What's left, as the watch along's door says it; a buyback past its deadline can't save anyone.
  assert.equal(R.extrasLeft(s, "bo", 2), "You can still use a mulligan and buy back in once");
  assert.equal(R.extrasLeft(s, "ann", 2), "You can still buy back in once");
  assert.equal(R.extrasLeft(s, "ann", 4), null);
});

test("two picks: the news names the one who went home, and is a cost only when nothing saved it", () => {
  const s = league(LIVES, { held: false });
  pick(s, 1, "ann", 0, 8);
  pick(s, 2, "ann", 0, 7);
  tribal(s, 1, 8);
  tribal(s, 2, 7);
  const one = revealIn(REF, s, "ann", 1, () => null).game;
  assert.deepEqual([one.title, one.line, one.cost], ["C8 went home", "Your mulligan saved you", false]);
  const two = revealIn(REF, s, "ann", 2, () => null).game;
  assert.deepEqual([two.title, two.line, two.cost], ["C7 went home", "You lost a life · 1 left", true]);
  assert.deepEqual(two.faces.map((f) => f.fate), ["in", "out"]);
});

test("someone the show calls by another name is called it on every row (cast-name.js), as on every other screen", () => {
  const kilby = { name: "Danny Kilby", goesBy: "Kilby" };
  const pool = league(LIVES, { held: false });
  Object.assign(pool.castaways[8], kilby);
  pick(pool, 1, "ann", 0, 8);
  pick(pool, 2, "ann", 1, 8);
  tribal(pool, 1, 7);
  tribal(pool, 2, 8);
  assert.equal(revealIn(REF, pool, "ann", 1, () => null).game.title, "C0 and Kilby stayed");
  assert.equal(revealIn(REF, pool, "ann", 2, () => null).game.title, "Kilby went home");
  assert.deepEqual([R.poolDid(pool, "ann", 1), R.leftWords(pool, [pool.castaways[8]])], ["C0 and Kilby", "Kilby went home"]);
  const bounty = league({ preset: "outlast", score: { by: "place", bounty: { points: 2 } } });
  Object.assign(bounty.castaways[3], kilby);
  tribal(bounty, 1, 3, [[0, 3]]);
  assert.equal(R.bountyRows(bounty, ep(bounty, 1), "ann")[0].label, "Bounty on Kilby");
  assert.equal(revealIn(REF, bounty, "bo", 1, () => null).night.head, "Kilby went home");
});

test("someone who reached the end finished, never went home", () => {
  const s = league({ preset: "outlast" });
  S.addElimination(s, ep(s, 1).id, cid(s, 0), "Voted Out");
  S.addElimination(s, ep(s, 1).id, cid(s, 1), "Lost Final Tribal (Jury Vote)");
  S.addElimination(s, ep(s, 1).id, cid(s, 2), "Sole Survivor");
  const [out, final] = [s.castaways[0], s.castaways[1]];
  assert.equal(R.leftWords(s, [out]), "C0 went home");
  assert.equal(R.leftWords(s, [final]), "C1 finished 8th");
  assert.equal(R.leftWords(s, [out, final, out]), "C0 went home, C1 finished 8th");
});

test("a game over before the episode has no slide, unless it's the only one", () => {
  const part = (leagueId, o = {}) => ({ leagueId, lineup: null, game: null, table: { leagueId, gameName: leagueId, rows: [] }, match: null, night: null, name: leagueId, ...o });
  assert.deepEqual(slidesOf([part("A", { ended: true }), part("B")]).map((x) => x.leagueId), ["B"]);
  assert.deepEqual(slidesOf([part("A", { ended: true })]).map((x) => x.leagueId), ["A"]);
});

test("a game in stages: the team of the stage on tonight, and each seat's place in it beside the overall", () => {
  const row = (playerId, place) => ({ playerId, userId: null, name: playerId, you: playerId === "ann", before: { place, rank: "", total: 0 }, after: { place, rank: "", total: 5 } });
  const table = (leagueId, rows) => ({ leagueId, gameName: leagueId, rows });
  const stages = [{ key: "a", name: "Guillotine", state: "done" }, { key: "b", name: "New draft", state: "now" }];
  const lineup = { gameName: "New draft", starters: [{ name: "C0", points: 2 }], total: 2, soFar: false };
  const base = { game: null, match: null, night: null };
  const [slide, ...rest] = slidesOf([
    { ...base, leagueId: "P", lineup: null, table: table("P", [row("ann", 2), row("bo", 1)]), stages, name: "Cut & Redraft" },
    { ...base, leagueId: "S1", stageOf: "P", ended: true, lineup: null, table: table("S1", [row("ann", 1)]), name: "Guillotine" },
    { ...base, leagueId: "S2", stageOf: "P", lineup, table: table("S2", [row("ann", 1), row("bo", 2)]), name: "New draft" },
  ]);
  assert.equal(rest.length, 0);
  assert.equal(slide.lineup, lineup);
  assert.deepEqual(slide.table.rows.map((r) => r.did), ["1st in New draft", "2nd in New draft"]);
});

test("a bank's night is its gap, and a tie at the top names who with", () => {
  const row = (name, before, after, you = false) => ({ playerId: name, userId: null, name, you, before, after });
  const at = (place, total) => ({ place, rank: String(place), total });
  const part = (rows, unit) => ({ table: { leagueId: "L", gameName: "G", rows, ...(unit ? { unit } : {}) }, match: null, game: null });
  assert.deepEqual(teamNightWords(part([row("Alex", at(1, 867), at(1, 1047), true), row("Riley Cho", at(2, 667), at(2, 667))], "bank"), 5), { head: "still 1st", body: "+180 · 380 ahead of Riley" });
  assert.deepEqual(teamNightWords(part([row("Alex", at(2, 10), at(1, 12), true), row("Riley Cho", at(1, 11), at(1, 12))], "lines"), 5), { head: "up to tied 1st", body: "+2 lines · level with Riley" });
});
