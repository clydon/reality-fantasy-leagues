// Creating a game, step B5b (docs/PLAN-create-a-game.md decisions 46 to 49): How it plays. Every game's explainer from its spec and
// the engine's own words (start-gallery/explain.js), and the engine's rules tagged with when they happen (describe.js ruleAt).
// Survivor 51's page from the game-words fixture, the NFL's from the sports catalog. No server, no database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/lib/game/start-gallery/index.js");
const SG = require("../src/lib/game/start-gallery/sports.js");
const E = require("../src/lib/game/start-gallery/explain.js");
const T = require("../scripts/engine-capabilities.js");
const F = require("./fixtures/game-words/small-ask.json");

const pg = C.pageFacts(F.pages.s51);
const verdicts = new Map(C.galleryFor(pg, { from: pg.from, to: null }).map((v) => [v.id, v]));
const show = C.BASES.filter((b) => !b.coming && verdicts.get(b.id)?.state === "plays").map((b) => {
  const spec = C.baseSpec(b, { from: pg.from, to: b.len === "1 episode" ? pg.from : null }, pg);
  const v = C.check(spec, pg);
  return { id: b.id, name: b.name, state: "plays", short: v.short, spec, v };
});
const byId = (id) => show.find((g) => g.id === id);

test("every playable show game's explainer: four beats at most, a way to win, and the engine's rules placed, one part each", () => {
  assert.ok(show.length >= 45, `the season's playable games (${show.length})`);
  for (const g of show) {
    const gl = E.glanceOf(g.spec, "episode");
    assert.ok(gl.beats.length >= 2 && gl.beats.length <= 4, `${g.id}: ${gl.beats.length} beats`);
    assert.equal(gl.beats.at(-1).when, "win", `${g.id} ends on how you win`);
    for (const b of gl.beats) assert.ok(b.words.split(/\s+/).length <= 3, `${g.id}: "${b.words}" is three words at most`);
    assert.equal(g.v.ruleAt.length, g.v.rules.length, `${g.id}: a part for every rule`);
    const read = E.readOf(g.v);
    assert.ok(read.win.length, `${g.id}: How you win in the engine's words`);
    assert.equal(read.start.length + read.each.length + read.win.length + read.odd.length, g.v.rules.length, `${g.id}: every rule placed once`);
  }
});

test("the engine places its rules: a draft's draft before it starts, the lineup each episode, Most points wins, the odd cases last", () => {
  const read = E.readOf(byId("fantasy").v);
  assert.match(read.start[0], /^Draft a team of five/);
  assert.match(read.each[0], /^Before each episode, start three/);
  assert.deepEqual(read.win, ["Most points wins."]);
  assert.ok(read.odd.some((r) => /^Scoring starts at/.test(r)));
  // Secret roles are dealt before it starts; three people for $100: who you can have is said before it starts, and what you can change each episode.
  // (No new game has them: one that's going does.)
  const roles = C.baseSpec(C.baseById("traitors"), { from: pg.from, to: null }, pg);
  assert.ok(E.readOf(C.check(roles, { ...pg, had: roles })).start.some((r) => /^Secret roles/.test(r)));
  const cap = E.readOf(byId("cap").v);
  assert.ok(cap.start.some((r) => /^Pick three people for \$100/.test(r)));
  assert.ok(cap.each.some((r) => /you can change one, and never have to/.test(r)));
  assert.ok(cap.win.some((r) => /^Most points wins/.test(r)));
  // A pool's finale is an odd case; its lives are each episode's.
  const lives = E.readOf(byId("lives").v);
  assert.ok(lives.odd.some((r) => /^In the finale/.test(r)));
  assert.ok(lives.each.some((r) => /two lives/.test(r)));
  // Calls made once are made before it starts.
  assert.ok(E.readOf(byId("seasonpred").v).start.some((r) => /^Who wins\?/.test(r)));
});

test("the glance: a lineup repeats under the bracket; an Outlast's watch is Just watch; a call made once repeats nothing", () => {
  const fantasy = E.glanceOf(byId("fantasy").spec);
  assert.deepEqual(fantasy.beats.map((b) => b.words), ["Draft 5", "Start 3", "They score", "Most points"]);
  assert.deepEqual(fantasy.repeats, [1, 2]);
  const outlast = E.glanceOf(byId("outlast").spec);
  assert.deepEqual(outlast.beats.map((b) => b.when), ["start", "watch", "win"]);
  assert.equal(outlast.just, true);
  assert.equal(outlast.repeats, null);
  const ou = E.glanceOf(byId("overunder").spec);
  assert.equal(ou.beats[0].answer, "overUnder");
  assert.equal(typeof ou.beats[0].line, "number");
  assert.equal(ou.repeats, null);
  assert.deepEqual(E.glanceOf(byId("lives").spec).beats.map((b) => b.words), ["Pick who stays", "Two lives", "Last one in"]);
  // A sport's one game repeats nothing.
  assert.equal(E.glanceOf(byId("fantasy").spec, "game", { one: true }).repeats, null);
});

test("Like X, plus Y comes from the engine's short title: a variant names its plain kin, a plain game none", () => {
  assert.deepEqual(E.likeOf(byId("lives"), show), { like: "Survival pool", plus: "2 lives · Buyback" });
  assert.deepEqual(E.likeOf(byId("bounty"), show), { like: "Outlast", plus: "Bounties" });
  assert.equal(E.likeOf(byId("fantasy"), show), null);
  assert.equal(E.likeOf(byId("outlast"), show), null);
  // Sheets of different questions aren't each other's kin.
  assert.equal(E.likeOf(byId("parlay"), show), null);
});

test("a sport's games: the NFL season's playable games derive too; This game's squares, by position", () => {
  const nfl = C.pageFacts(T.ctxOf({ sport: "football", espn: "football/nfl", show: "NFL 2026 season" }), { show: "NFL 2026 season" });
  const rows = SG.sportGallery(nfl).filter((r) => r.state === "plays");
  assert.ok(rows.length >= 8, `the NFL's playable games (${rows.length})`);
  for (const r of rows) {
    assert.equal(r.ruleAt.length, r.rules.length, `${r.id}: a part for every rule`);
    assert.ok(E.readOf(r).win.length, `${r.id}: How you win`);
    assert.equal(E.glanceOf(r.spec, "week").beats.at(-1).when, "win");
  }
  const team = C.pageFacts(T.ctxOf({ sport: "football", espn: "football/nfl", show: "Patriots games", cadence: "game" }), { show: "Patriots games" });
  const sq = SG.sportGame("sp-squares", team);
  const read = E.readOf(sq);
  assert.match(read.start[0], /^Before it starts, take your squares/);
  assert.deepEqual(read.win, ["Most points wins."]);
  assert.deepEqual(E.glanceOf(sq.spec, "game", { one: true }).beats.map((b) => b.words), ["Take squares", "Digits pay", "Most points"]);
});

test("a game in stages: the overall says who wins, each stage's rules keep their own parts", () => {
  const g = byId("redraft");
  assert.equal(g.v.ruleAt.length, g.v.rules.length);
  const read = E.readOf(g.v);
  assert.match(read.win[0], /^Overall/);
  assert.ok(read.start.some((r) => /^Draft: .*Snake-draft/.test(r) || /^Draft: Snake-draft/.test(r)));
});
