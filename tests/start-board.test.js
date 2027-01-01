// The block for a game nobody's made yet (src/lib/game/start-board.ts, game-steps.ts, src/new/start/board.tsx; docs/design-round/game-board-shape.md, "Start a game"): what's said of
// a game that's only on somebody's phone, worked out from its spec as it's tapped. Every kind there is has its block, its three steps and something to change; a team nobody has yet is
// drawn with anybody who's in; what scores is the show's till it's theirs. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { changed, factsOf, making, onSet, openOf, paceOf, picturesOf, pointsOf, seatsOf, startWith } = jiti("../src/lib/game/start-board.ts");
const { stepsOf } = jiti("../src/lib/game/game-steps.ts");
const { cellsOf, saidOf } = jiti("../src/lib/game/game-board.ts");
const { canChange, leversOf } = jiti("../src/lib/game/game-levers.ts");
const { tapped } = jiti("../src/lib/game/game-taps.ts");
const C = require("../src/lib/game/start-gallery/index.js");
const SP = require("../src/lib/game/start-gallery/sports.js");
const { pageCtx } = jiti("../src/lib/game/capability-rows.ts");
const { sportPageContext } = jiti("../src/lib/sports/page.ts");

const pg = C.pageFacts({ ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: 5, pool: 14 }, pack: { episodes: { total: 13, aired: 7, next: { number: 8 } } } }, { show: "Survivor" });
const cast = Array.from({ length: 13 }, (_, i) => ({ id: `c${i}`, name: `Cast ${i}`, photo: null }));
const on = {
  season: { part: "episode", parts: "episodes", total: 13, next: 8, end: "finale" },
  facts: { sport: null, phases: { merged: "the merge" }, at: { merged: 9 }, group: "Tribe", pairs: false },
  people: [{ id: "u1", userId: "u1", name: "Sam", you: true, role: "runs" }, { id: "u2", userId: "u2", name: "Mo", asked: true }],
  cast,
  gone: { id: "g", name: "Gone", photo: null, out: true },
  starts: [8, 9, { phase: "merged" }],
  ends: [8, 9, 10, 11, 12, { phase: "merged" }, null],
  runs: { choices: ["own", "live", "strict"], recommended: "own", exclusive: "live", alone: null },
  worth: [
    { id: "imm", says: "Immunity win", show: { exclusive: 3, shared: 4 }, of: "imm" },
    { id: "idol", says: "Idol", show: 2, of: "idol" },
    { id: "win", says: "Won it", show: 10, of: "out", last: true },
    { id: "out", says: "Voted out", show: -3, of: "out" },
  ],
  saved: [{ id: "mom", name: "Mom rules", base: "nominus", points: { imm: 10 } }],
  hints: ["Someone cries"],
  usual: {},
  airsAt: null,
};
const specOf = (id) => C.baseSpec(C.baseById(id), { from: 8, to: null }, pg);
const kinds = C.BASES.filter((b) => b.spec).map((b) => [b.id, specOf(b.id)]).filter(([, s]) => s);
const words = { part: "episode", parts: "episodes", group: "tribe", slot: "tribe", start: null };

test("every kind can be drawn before it's made, with something in it to change", () => {
  assert.ok(kinds.length > 40, `${kinds.length} kinds`);
  for (const [id, s] of kinds) {
    const g = making(s, on);
    const cells = cellsOf(g.spec, on.season, factsOf(on, g));
    const p = picturesOf(on, g);
    assert.ok(cells.length >= 3, id);
    assert.ok(cells.some((c) => canChange(c.id, openOf(on, s), s)), `${id}: nothing in it can change`);
    assert.ok(p.people[0].you && p.team.every((f) => f === null || !f.out), id);
    for (const c of cells) for (const w of saidOf(c)) assert.ok(!/undefined|null|NaN/.test(w), `${id} ${c.id}: ${w}`);
    // Whatever a part's sheet has, a tap on it is a game.
    for (const c of cells) for (const x of leversOf(C, c.id, g.spec, pg)) assert.ok(x.c.label !== undefined, `${id} ${c.id}`);
  }
});

test("how it goes, in three: two to four words each, for every kind and every sport's", () => {
  const all = [...kinds.map(([id, s]) => [id, s, { part: "episode" }])];
  for (const family of SP.SPORT_FAMILIES) {
    const league = typeof family.core === "string" ? family.core : null;
    if (!league) continue;
    sportPageContext(league, { part: { singular: "week", plural: "weeks" } });
    for (const b of SP.SPORT_BASES) {
      if (b.coming || !b.sports.includes(family.id)) continue;
      let s = null;
      try {
        s = SP.sportSpec(SP.sportBase(b.id, league) ?? SP.sportBase(b.id), league);
      } catch {
        s = null;
      }
      if (s) all.push([`${league} ${b.id}`, s, { part: "week", sport: league }]);
    }
  }
  for (const [id, s, o] of all) {
    const steps = stepsOf(s, o);
    assert.equal(steps.length, 3, id);
    for (const w of steps) assert.ok(w && w.split(" ").length <= 5 && w.length <= 24, `${id}: "${w}"`);
  }
  const of = (id) => stepsOf(specOf(id), { part: "episode" });
  assert.deepEqual(of("outlast"), [`Draft ${specOf("outlast").get.each}`, "They stay in", "Most points wins"]);
  assert.deepEqual(of("lives"), ["Pick one each episode", "Miss, lose a life", "Last one standing"]);
});

test("a team nobody has yet is anybody who's in, and a blank past the last of them; nobody's on a side, picking first or knocked out", () => {
  const big = { ...specOf("fantasy"), get: { ...specOf("fantasy").get, each: 14 } };
  const p = picturesOf(on, making(big, on));
  assert.deepEqual([p.team.length, p.team.filter((f) => f).length, new Set(p.team.map((f) => f?.id)).size], [14, 13, 14]);
  assert.ok(!p.sides && !p.order && !p.weeks && !p.finals && !p.theirs && !p.came);
  // What a place is worth, before anybody's got anywhere.
  assert.deepEqual(picturesOf(on, making(specOf("outlast"), on)).places.map((x) => [x.face, x.points]), [[null, 13], [null, 7], [null, 1]]);
});

test("what scores is the show's, by whose the people can be, till it's theirs", () => {
  const s = specOf("fantasy");
  const of = (spec, set) => { const p = pointsOf(on.worth, spec, on.saved, set ?? null); return [p.name, p.set, Object.fromEntries(p.things.map((x) => [x.id, x.v]))]; };
  const mine = (own) => ({ ...s, get: { ...s.get, own } });
  assert.deepEqual(of(mine("shared")), ["Default", "show", { imm: 4, idol: 2, win: 10, out: -3 }]);
  assert.deepEqual(of(mine("exclusive")), ["Default", "show", { imm: 3, idol: 2, win: 10, out: -3 }]);
  const g = making(mine("shared"), on);
  const none = onSet(g, on.worth, on.saved, "nominus");
  assert.deepEqual([of(none.spec), none.saved], [["No negatives", "nominus", { imm: 4, idol: 2, win: 10, out: 0 }], null]);
  const mom = onSet(g, on.worth, on.saved, "saved:mom");
  assert.deepEqual([of(mom.spec, mom.saved), startWith(mom).points], [["Mom rules", "saved:mom", { imm: 10, idol: 2, win: 10, out: 0 }], { set: "saved:mom" }]);
  assert.deepEqual(onSet(mom, on.worth, on.saved, "show").spec, g.spec, "and back is as it was");
  assert.equal(of({ ...g.spec, score: { ...g.spec.score, points: { imm: 7 } } })[1], "own");
  // Only some of it counts: nothing else is said to score.
  assert.deepEqual(Object.keys(of({ ...g.spec, score: { ...g.spec.score, only: ["idol"] } })[2]), ["idol"]);
});

test("how it runs goes with what it is, till somebody's said", () => {
  const shared = making({ ...specOf("fantasy"), get: { ...specOf("fantasy").get, own: "shared", order: "blind" } }, on);
  assert.equal(shared.run.pace, "own");
  const alone = changed(on, shared, tapped(C, shared, { set: ["draft", "own", "exclusive"] }, pg));
  assert.deepEqual([alone.run.pace, alone.paced], ["live", false], "nobody shares: it's played together");
  const said = changed(on, shared, tapped(C, shared, { run: ["pace", "strict"] }, pg));
  assert.deepEqual([changed(on, said, tapped(C, said, { set: ["draft", "own", "exclusive"] }, pg)).run.pace, said.paced], ["strict", true]);
  // One that starts when a stage does can't wait for each of you.
  assert.equal(paceOf(on, { ...shared.spec, span: { from: { phase: "merged" }, to: null } }), "live");
  assert.deepEqual(openOf(on, { ...shared.spec, span: { from: { phase: "merged" }, to: null } }).pace.only, ["live", "strict"]);
  // Playing alone, a sport's is live like any other (941).
  assert.equal(paceOf({ people: on.people.slice(0, 1), runs: { choices: ["own", "live"], recommended: "live", exclusive: "live", alone: null } }, shared.spec), "live");
});

test("what Start it sends: the game, how it runs, and who plays beside you", () => {
  const g = { ...making(specOf("fantasy"), on, { n: 2, level: "sharp" }), run: { pace: "live", lock: null, hidden: true } };
  const sent = startWith(g);
  assert.deepEqual([sent.pace, sent.bots, sent.level, sent.spec.extras.hideStarters], ["live", 2, "sharp", true]);
  assert.ok(C.check(sent.spec, pg).ok, JSON.stringify(C.check(sent.spec, pg).problems));
  assert.equal(seatsOf(on, g).filter((s) => s.bot).length, 2);
  // It never ends before it starts.
  assert.deepEqual(openOf(on, { ...g.spec, span: { from: 10, to: null } })["span.to"].only, [10, 11, 12, { phase: "merged" }, null]);
});

test("a sport's that's to run all season says where it really ends, and it's only asked to go on through the playoffs once somebody has", () => {
  const league = SP.sportSpec(SP.sportBase("sp-league", "football/nfl") ?? SP.sportBase("sp-league"), "football/nfl");
  const week = { part: "week", parts: "weeks", total: 22, next: 3, end: null, regular: 18, rest: 1 };
  const nfl = { ...on, season: week, facts: { sport: "football/nfl", runs: { regular: 18, final: "the Super Bowl" } }, runs: { choices: ["live"], recommended: "live", exclusive: "live", alone: null }, worth: [], saved: [], hints: null };
  const all = { ...league, span: { from: 3, to: null } };
  // Won by its players' stats, it's over a week before the regular season is; by who wins, with it.
  const g = making(all, nfl);
  assert.equal(g.spec.span.to, 17);
  assert.equal(factsOf(nfl, g).runs.regular, 17);
  assert.equal(startWith(g).timing, undefined);
  const page = C.pageFacts({ ...sportPageContext("football/nfl", { part: { singular: "week", plural: "weeks" } }), couch: 8, pool: 344 }, { line: { next: 3, total: 22, regular: 18, rest: 1 } });
  // Its playoffs are its last weeks, and moving them moves its end.
  const four = tapped(C, g, { set: ["matchups", "playoffs", 4] }, page);
  const from = (s) => C.controlsFor(s, "matchups", page).find((c) => c.id === "from");
  assert.deepEqual([from(four.spec).value, from(four.spec).def], [16, 16]);
  const sooner = tapped(C, four, { set: ["matchups", "from", 14] }, page);
  assert.deepEqual([sooner.spec.span.to, from(sooner.spec).value, sooner.spec.rank.playoffs], [15, 14, { teams: 4 }]);
  assert.equal(C.setControl(sooner.spec, "matchups", "from", 16, page).span.to, 17);
  assert.equal(making({ ...all, score: { by: "answers" }, ask: [] }, nfl).spec.span.to, 18);
  // On through the playoffs, once somebody says so.
  assert.equal(startWith({ ...g, spec: { ...g.spec, span: { from: 3, to: null } } }).timing, "final");
  // A show's has nothing to say of it.
  assert.deepEqual([making(specOf("fantasy"), on).spec.span.to, startWith(making(specOf("fantasy"), on)).timing], [null, undefined]);
});
