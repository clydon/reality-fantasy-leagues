// What a game's block never offers and never takes (src/lib/game/block-facts.ts; start-gallery/index.js setControl): a draft by bids where a sport has nowhere to bid, on a new game and on one
// that's there, on the phone and by the server; and a value of another shape than its control's, which changes nothing. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const C = require("../src/lib/game/start-gallery/index.js");
const SP = require("../src/lib/game/start-gallery/sports.js");
const S = require("../src/lib/game/state-logic.js");
const Spec = require("../src/lib/game/game-spec/index.js");
const { bidsAnyway, countsNow, factsFor, fantasyOf, fromNow, turnsOn } = jiti("../src/lib/game/block-facts.ts");
const { putFresh, tapsSaid, usualFor } = jiti("../src/lib/server/game-fresh.ts");
const { scoreAgain, scorePool } = jiti("../src/lib/server/sports/scope.ts");
const { advancedOf, leversOf, OPENS, usualOf } = jiti("../src/lib/game/game-levers.ts");
const { lineAt } = jiti("../src/lib/server/game-board.ts");
const { cellsOf } = jiti("../src/lib/game/game-board.ts");
const { asksMore } = jiti("../src/lib/game/game-taps.ts");
const { sportPageContext } = jiti("../src/lib/sports/page.ts");
const { pageCtx } = jiti("../src/lib/game/capability-rows.ts");

const WEEKS = { part: "week", parts: "weeks", total: 38, next: 3, end: null };
const pageOf = (league) => ({ ...sportPageContext(league, { part: { singular: "week", plural: "weeks" } }), couch: 6, pool: 344 });
const kind = (id, league) => SP.sportSpec(SP.sportBase(id, league) ?? SP.sportBase(id), league, { from: 3, to: null });
const facts = (spec, league) => factsFor(C, pageOf(league), WEEKS, { sport: league, on: turnsOn(spec, league), pace: "live", teams: ["8", "16"] });
const ways = (spec, league) => C.reachOf(spec, "draft", "order", facts(spec, league)).options.map(([o]) => o);

test("a sport's draft offers bids only where they can be placed: a team with a lineup, in football, basketball, baseball and hockey", () => {
  for (const league of ["football/nfl", "basketball/nba", "baseball/mlb", "hockey/nhl"]) assert.ok(ways(kind("sp-league", league), league).includes("auction"), league);
  assert.deepEqual(ways(kind("sp-league", "soccer/eng.1"), "soccer/eng.1"), ["snake", "blind", "draw"], "soccer has a lineup, and nowhere to bid");
  assert.deepEqual(ways(kind("sp-game-draft", "football/nfl"), "football/nfl"), ["snake", "blind", "draw"], "three players for one game");
  assert.deepEqual(ways(kind("ev-season", "golf/pga"), "golf/pga"), ["snake", "blind", "draw"], "a field of golfers");
});

test("a show's always does", () => {
  const page = { ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: 5, pool: 14 }, pack: { episodes: { total: 13, aired: 7, next: { number: 8 } } } };
  const pg = factsFor(C, page, { part: "episode", parts: "episodes", total: 13, next: 8, end: "finale" }, { sport: null, on: "", pace: "live" });
  const spec = C.baseSpec(C.baseById("fantasy"), { from: 8, to: null }, pg);
  assert.ok(C.reachOf(C.setControl(spec, "draft", "own", "exclusive", pg), "draft", "order", pg).options.some(([o]) => o === "auction"));
});

test("one that was made by bids where nobody can now goes on as it is, and nothing else of it is stuck", () => {
  const league = "soccer/eng.1";
  const made = kind("sp-auction", league);
  assert.equal(bidsAnyway(made, league), true);
  const pg = facts(made, league);
  assert.ok(ways(made, league).includes("auction"));
  assert.ok(C.reachOf(made, "draft", "budget", pg).options.length > 1, "what there is to bid with");
  // Once it's another way, there's no going back to bids.
  assert.deepEqual(ways(C.setControl(made, "draft", "order", "snake", pg), league), ["snake", "blind", "draw"]);
});

test("the server says no to it too, on a game nobody has moved in", () => {
  const at = (spec) => S.migrateLeagueState({ settings: { ...Spec.withSpec({}, spec), showFormat: "sports" }, players: [], castaways: [], episodes: [] });
  const tap = { set: ["draft", "order", "auction"] };
  for (const [id, league, ok] of [["sp-league", "football/nfl", true], ["sp-league", "soccer/eng.1", false], ["sp-game-draft", "football/nfl", false]]) {
    const spec = kind(id, league);
    const s = at(spec);
    const put = () => putFresh(s, tap, facts(spec, league), facts(spec, league).ctx);
    if (ok) assert.ok(put() && S.gameOf(s).get.order === "auction", `${id}, ${league}`);
    else assert.throws(put, (e) => e.status === 409 && /nowhere to bid/.test(e.message) && S.gameOf(s).get.order === "snake", `${id}, ${league}`);
  }
});

// ---------- a sport's own two: whose players, and what counts ----------

test("whose players a sport's game picks from, of the two in it; what counts, and a captain: the server makes what the phone drew, and nothing anybody else sent", () => {
  const league = "football/nfl";
  const spec = kind("sp-game-draft", league);
  const pg = facts(spec, league);
  const s = S.migrateLeagueState({ settings: { ...Spec.withSpec({}, spec), showFormat: "sports" }, players: [], castaways: [], episodes: [] });
  const now = () => S.gameOf(s);
  const words = { part: "week", parts: "weeks", start: "kickoff" };
  const does = (tap, said) => { assert.equal(putFresh(s, tap, pg, pg.ctx), true, JSON.stringify(tap)); assert.equal(tapsSaid([tap], now(), pg, words), said); };
  does({ from: ["8"] }, "picked from one team");
  assert.deepEqual(fromNow(now()), ["8"]);
  does({ from: null }, "picked from both teams");
  assert.equal(fromNow(now()), null);
  does({ counts: { by: "touchdowns", too: true, captain: 1.5 } }, "what counts: touchdowns, a captain at ×1.5");
  assert.deepEqual(countsNow(now(), league), { by: "touchdowns", too: true, captain: 1.5 });
  // Back to fantasy points: the sport's own, when it has none to go back to.
  does({ counts: { by: "fantasy", too: false, captain: 0 } }, "what counts: fantasy points");
  assert.deepEqual([countsNow(now(), league), now().score.points], [{ by: "fantasy", too: false, captain: 0 }, fantasyOf(league)]);
  assert.ok(Object.keys(fantasyOf(league)).length > 20);
  for (const odd of [{ from: ["99"] }, { from: "8" }, { from: [] }, { counts: { by: "tackles" } }, { counts: null }, { counts: { captain: 40 } }, { counts: { too: "yes" } }]) assert.equal(putFresh(s, odd, pg, pg.ctx), false, JSON.stringify(odd));
  // A captain's named for the whole week: a lineup that locks a game at a time can't have one.
  const lineup = kind("sp-league", league);
  assert.equal(facts(lineup, league).sportWay(lineup, { counts: { by: "fantasy", too: false, captain: 2 } }), lineup);
});

test("who there is to pick goes with what scores, till its maker says who", () => {
  const league = "football/nfl";
  const was = kind("sp-game-draft", league);
  scorePool(was, league);
  const pg = facts(was, league);
  const td = pg.sportWay(was, { counts: { by: "touchdowns", too: false, captain: 0 } });
  const next = scoreAgain(td, was, league);
  assert.ok(was.pool.where.props.position.includes("PK") && !next.pool.where.props.position.includes("PK"), "no kicker to pick where only touchdowns count");
  assert.deepEqual(scoreAgain({ ...next, score: was.score }, next, league).pool, was.pool, "and there again once they do");
  const own = { ...was, pool: { of: "cast", where: { positions: ["offense"] } } };
  assert.equal(scoreAgain({ ...own, score: td.score }, own, league).pool, own.pool, "whoever chose them, they stay");
});

test("what's put in later isn't said to be changed till somebody changes it, and goes back to how it was put in", () => {
  const page = { ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: 5, pool: 14 }, pack: { episodes: { total: 13, aired: 7, next: { number: 8 } } } };
  const se = { part: "episode", parts: "episodes", total: 13, next: 8, end: "finale" };
  const pg = factsFor(C, page, se, { sport: null, on: "", pace: "live" });
  const rows = (id, change, set) => {
    const came = C.baseSpec(C.baseById(id), { from: 8, to: null }, pg);
    const put = C.applyChange(came, change, pg);
    const spec = set ? C.setControl(put, change, ...set, pg) : put;
    return advancedOf(C, { spec, run: { pace: "live", lock: null, hidden: false }, open: { "*": true }, pg, cells: cellsOf(spec, se, { sport: null, points: { things: [], all: 0, name: null } }), words: { part: "episode", parts: "episodes" }, usual: usualOf(C, came, pg) }).flatMap((g) => g.rows).filter((r) => r.changed).map((r) => [r.key, r.came]);
  };
  assert.deepEqual([rows("sheet", "standing"), rows("fantasy", "toptwist"), rows("fantasy", "captain")], [[], [], []]);
  assert.deepEqual(rows("fantasy", "toptwist", ["of", ["double", "half", "triple"]]), [["toptwist.of", ["double", "half"]]]);
});

test("any episode still to come can count double, whichever's ticked first", () => {
  const pg = C.pageFacts({ ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: 5, pool: 14 }, pack: { episodes: { total: 13, aired: 7, next: { number: 8 } } } }, { line: { next: 8, total: 13, rest: 0 } });
  const s = C.setControl(C.baseSpec(C.baseById("fantasy"), { from: 8, to: null }, pg), "times", "on", [10, "finale"], pg);
  assert.deepEqual(C.reachOf(s, "times", "on", pg).only.filter((x) => typeof x !== "object"), [8, 9, 10, 11, 12, "finale"]);
});

test("a sport's game as it was started has nothing changed in Advanced", () => {
  for (const [league, ids] of [["football/nfl", ["sp-league", "sp-points", "sp-bestball", "sp-game-draft"]], ["basketball/nba", ["sp-league", "sp-cats", "sp-roto"]], ["baseball/mlb", ["sp-league"]]])
    for (const id of ids) {
      const spec = kind(id, league);
      scorePool(spec, league);
      const full = Spec.fullSpec(spec);
      const pg = facts(full, league);
      const se = { ...WEEKS, total: 18 };
      const groups = advancedOf(C, { spec: full, run: { pace: "live", lock: null, hidden: false }, open: { "*": true }, pg, cells: cellsOf(full, se, { sport: league, points: { things: [], all: 0, name: null } }), words: { part: "week", parts: "weeks", start: "kickoff" }, usual: usualFor(full, pg, {}), season: se });
      const changed = groups.flatMap((g) => g.rows).filter((r) => r.changed).map((r) => `${r.key}: ${r.value}`);
      assert.deepEqual(changed, [], `${league} ${id}`);
    }
});

// ---------- a value of another shape ----------

/** What's no value of a control of each kind; any kind that isn't here takes one plain thing. */
const NOT = {
  counts: ["x", 3, true, null, [], ["x"], { x: "y" }, { x: -1 }],
  checklist: ["x", 3, null, {}, [{}]],
  part: ["x", -1, 2.5, true, [], {}, { phase: 3 }],
  parts: ["x", 3, null, {}, ["x"], [{}]],
  when: ["x", 3, [], {}],
  amounts: ["x", 3, null, {}, ["x"], [NaN]],
  texts: ["x", 3, null, {}, [{}]],
  moments: ["x", 3, null, [], {}, { x: 1 }],
  stats: ["x", 3, null, [], {}, { x: 1 }],
};
const NOT_ONE = [[], ["x"], {}, { x: 1 }];

test("a control handed a value of another shape changes nothing, and one nobody offered is only refused: each control there is, on a show and in a sport", () => {
  const show = C.pageFacts({ ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: 9, pool: 14 }, pack: { episodes: { total: 13, aired: 7, next: { number: 8 } }, cast: ["Ann", "Bo"].map((x) => ({ id: x, name: x, in: true })) } }, { line: { next: 8, total: 13, rest: 0 } });
  const games = C.BASES.filter((b) => b.spec).map((b) => [b.id, C.baseSpec(b, { from: 8, to: null }, show), show]);
  for (const league of ["football/nfl", "golf/pga"]) for (const b of SP.SPORT_BASES) if (!b.coming && b.sports.includes(league.split("/")[0])) games.push([`${league} ${b.id}`, kind(b.id, league), C.pageFacts(pageOf(league), { line: { next: 3, total: 18, rest: 0 } })]);
  const kinds = new Set(), met = new Set();
  // Each control once, in the first game that has it.
  const first = (key) => !met.has(key) && met.add(key);
  const holds = (at, k, was, put, pg) => {
    kinds.add(k.kind);
    for (const v of NOT[k.kind] ?? NOT_ONE) assert.deepEqual(put(v), was, `${at} = ${JSON.stringify(v)}`);
    if (!NOT[k.kind]) for (const v of ["x", -1, NaN, true]) assert.doesNotThrow(() => C.check(put(v), pg), `${at} = ${String(v)}`);
  };
  for (const [name, spec, pg] of games) {
    for (const c of C.ROWS.flatMap((row) => C.CHANGES.filter((x) => x.row === row.id))) {
      const on = c.on?.(spec, pg) ? spec : C.canPut(spec, c.id, pg) ? C.applyChange(spec, c.id, pg) : null;
      if (on) for (const k of C.controlsFor(on, c.id, pg)) if (first(`${c.id}.${k.id}`)) holds(`${name}: ${c.id}.${k.id}`, k, on, (v) => C.setControl(on, c.id, k.id, v, pg), pg);
    }
    for (const [i, q] of (spec.ask ?? []).entries()) for (const k of C.questionControls(q, pg)) if (first(`${q.answer} ${k.id}`)) holds(`${name}: ${q.id}.${k.id}`, k, spec, (v) => C.setQuestion(spec, i, k.id, v, pg), pg);
  }
  for (const k of Object.keys(NOT)) assert.ok(kinds.has(k), `no control of the kind "${k}" was met`);
  assert.ok(met.size > 130, `${met.size} controls`);
});

// ---------- found on real new games ----------

test("a team nobody shares, left alone, says anybody walks in, and putting that back is a game that works", () => {
  const page = { ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: 2, pool: 14 }, pack: { episodes: { total: 13, aired: 7, next: { number: 8 } } } };
  const pg = factsFor(C, page, { part: "episode", parts: "episodes", total: 13, next: 8, end: "finale" }, { sport: null, on: "", pace: "live" });
  const spec = C.setControl(C.baseSpec(C.baseById("fantasy"), { from: 8, to: null }, pg), "draft", "own", "exclusive", pg);
  const { extras: { join, ...extras } = {}, ...rest } = spec;
  void join;
  const alone = { ...rest, extras };
  const reads = (s) => C.controlsFor(s, "join", pg)[0].value;
  assert.equal(reads(alone), "open");
  const asks = C.setControl(alone, "join", "join", "ask", pg);
  assert.equal(reads(asks), "ask");
  const back = C.setControl(asks, "join", "join", "open", pg);
  assert.equal(back.extras?.join, undefined, "it's left to the engine, which lets them in till it's drafted");
  assert.deepEqual([reads(back), C.check(back, pg).problems], ["open", []]);
  // Where two of you can have the same one it's all season, and it's written down.
  const shared = C.setControl(C.setControl(asks, "draft", "own", "shared", pg), "join", "join", "open", pg);
  assert.deepEqual([shared.extras.join, C.check(shared, pg).problems], ["open", []]);
});

test("what a sport's players do is what scores: lasting is a show's to choose", () => {
  let n = 0;
  for (const league of ["football/nfl", "basketball/nba", "soccer/eng.1", "golf/pga"]) for (const { id } of SP.SPORT_BASES.filter((b) => !b.coming && b.sports.includes(league.split("/")[0]))) {
    let spec = null;
    try { spec = kind(id, league); } catch { /* not this sport's */ }
    if (!spec || Array.isArray(spec.stages)) continue;
    const pg = facts(spec, league);
    for (const part of Object.keys(OPENS)) for (const rarer of [false, true]) assert.deepEqual(leversOf(C, part, spec, pg, rarer).filter((x) => x.change === "what").map((x) => x.c.id), [], `${id}, ${league}: ${part}`);
    n++;
  }
  assert.ok(n > 30, String(n));
});

test("once a kind's been started, its questions offer nothing that isn't a game that works: no switch it can't have, no question beside the show's calls or a bracket", () => {
  const { settings } = S.defaultState();
  const kept = (spec, showFormat) => S.gameOf(S.migrateLeagueState({ settings: { ...Spec.withSpec(settings, spec), showFormat }, players: [], castaways: [], episodes: [] }));
  const page = { ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: 4, pool: 14 }, pack: { episodes: { total: 13, aired: 7, next: { number: 8 } } } };
  const pg = factsFor(C, page, { part: "episode", parts: "episodes", total: 13, next: 8, end: "finale" }, { sport: null, on: "", pace: "live" });
  const games = C.BASES.flatMap((b) => { const s = b.spec && C.baseSpec(b, { from: 8, to: null }, pg); return s && !Array.isArray(s.stages) ? [[b.id, kept(s, "survivor"), pg]] : []; });
  for (const league of ["football/nfl", "golf/pga"]) for (const { id } of SP.SPORT_BASES.filter((b) => !b.coming && b.sports.includes(league.split("/")[0]))) try { const s = kind(id, league); if (s && !Array.isArray(s.stages)) games.push([id, kept(s, "sports"), facts(s, league)]); } catch { /* not this sport's */ }
  const alone = [];
  for (const [id, s, at] of games.filter(([, s]) => (s.ask ?? []).length)) {
    for (const [i, q] of s.ask.entries()) for (const c of C.questionControls(q, at).filter((x) => x.kind === "switch")) {
      const flipped = C.check(C.setQuestion(s, i, c.id, !(c.value ?? c.def), at), at).ok;
      assert.equal(!!C.reachOfQuestion(s, i, c.id, at), flipped, `${id}: ${q.answer}, ${c.id}`);
    }
    const more = C.questionKindsFor(at).some((k) => { const r = C.addQuestion(s, k.id, at); return r.added && C.check(r.spec, at).ok; });
    if (s.ask.length < 12) assert.equal(asksMore(s), more, `${id}: one more`);
    if (!more) alone.push(id);
  }
  assert.deepEqual([...new Set(alone)].sort(), ["calls", "films-hat", "host", "see", "sp-bracket", "winners"]);
});

test("where a sport's season ends for a game on it is the same on the page that starts one and on its settings", () => {
  const header = { episodeCount: 22 };
  const words = { episode: "Week", episodes: "Weeks" };
  const at = (ends) => lineAt(header, words, { next: 3, total: 22, sport: true, ends });
  assert.deepEqual(at({ reg: { through: 18, fantasy: 17 }, fantasy: 17 }), { part: "week", parts: "weeks", total: 22, next: 3, end: null, regular: 18, rest: 1 });
  assert.deepEqual(at({ reg: null, fantasy: 21 }), { part: "week", parts: "weeks", total: 22, next: 3, end: null, rest: 1 }, "no playoffs known: one won by stats still stops a week early");
  assert.deepEqual(at({ reg: null, fantasy: null }), { part: "week", parts: "weeks", total: 22, next: 3, end: null });
});
