// A game that's been started and that nobody has moved in yet (src/lib/server/game-fresh.ts; docs/design-round/game-board-shape.md, piece B): it can still be made into any other, by the taps Start
// a game takes. What the server makes of a tap on the game as it's stored is what the phone drew; what it was before, put back, is the game as it was; it's said in plain words; and it's any
// other game's no more once somebody has moved. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const Spec = require("../src/lib/game/game-spec/index.js");
const C = require("../src/lib/game/start-gallery/index.js");
const { tapsOf } = require("../scripts/dev-test/board-taps");
const { freshDiff, putFresh, tapsSaid, untouched, usualFor } = jiti("../src/lib/server/game-fresh.ts");
const { tapped } = jiti("../src/lib/game/game-taps.ts");
const { advancedOf } = jiti("../src/lib/game/game-levers.ts");
const { cellsOf } = jiti("../src/lib/game/game-board.ts");
const { pageCtx } = jiti("../src/lib/game/capability-rows.ts");

const PEOPLE = ["ann", "bo", "cy", "di", "ed"];
const page = { ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: PEOPLE.length, pool: 14 }, pack: { episodes: { total: 13, aired: 7, next: { number: 8 } } } };
const pg = C.pageFacts(page, { show: "Survivor", line: { next: 8, total: 13, rest: 0 } });
const se = { part: "episode", parts: "episodes", total: 13, next: 8, end: "finale" };
const facts = { sport: null, phases: { merged: "the merge" }, group: "Tribe", points: { things: [], all: 0, name: null } };
const words = { part: "episode", parts: "episodes", end: "finale", group: "tribe", slot: "pair", phases: facts.phases };

/** A game of a kind as it's stored, with nobody having done anything in it. */
function started(id, bots = []) {
  const spec = C.baseSpec(C.baseById(id), { from: 8, to: null }, pg);
  const s = S.migrateLeagueState({
    settings: { ...Spec.withSpec({}, spec), showFormat: "survivor" },
    players: [...PEOPLE, ...bots].map((p) => ({ id: p, name: p, color: "#111", ...(bots.includes(p) ? { automated: true } : {}) })),
    castaways: Array.from({ length: 14 }, (_, i) => ({ id: `c${i}`, name: `Cast ${i}`, ownerIds: [], status: "active" })),
    episodes: [{ id: "ep8", number: 8, events: [], lineups: {}, scoringEvents: [], airsAt: new Date(Date.now() + 3 * 86_400_000).toISOString() }],
  });
  return s;
}
const nobody = { query: async () => ({ rows: [{ moved: false }] }) };
const KINDS = ["fantasy", "h2h", "outlast", "auction", "cap", "lives", "picks", "sheet", "bank", "guillotine", "objectives", "traitors"];

test("a tap on it is made here as the phone drew it, and what it changed, put back, is the game as it was", () => {
  let n = 0;
  for (const id of KINDS) {
    const at = started(id);
    const spec = S.gameOf(at);
    const times = new Map();
    const often = (k) => { const t = times.get(k) ?? 0; times.set(k, t + 1); return t < 1; };
    for (const [name, t] of tapsOf({ spec }, { pg, se, facts }, often)) {
      const s = structuredClone(at);
      const before = structuredClone(s.settings);
      const drawn = tapped(C, { spec: structuredClone(spec), run: { pace: "live", lock: null, hidden: null }, offered: [] }, t, pg).spec;
      let made;
      try { made = putFresh(s, t, pg, page.ctx); } catch (e) { assert.fail(`${id}, ${name}: ${e.message}`); }
      n++;
      // (The show gives some things more where a team can be anybody's, so its numbers go with whose they are: the phone has those with the answer. And which
      // of the first kinds it's nearest to is worked out as it's kept.)
      const plain = (g) => { const { preset, ...x } = JSON.parse(JSON.stringify(Spec.fullSpec(g))); void preset; if (/^draft\.(own|order)/.test(name)) delete x.score.points; return x; };
      assert.deepEqual(plain(S.gameOf(s)), plain(drawn), `${id}, ${name}: what's stored isn't what was drawn`);
      const diff = freshDiff(before, s.settings);
      assert.equal(!!diff, made, `${id}, ${name}: ${made ? "changed, and nothing says so" : "said to have changed nothing"}`);
      if (!diff) continue;
      for (const [k, v] of Object.entries(diff.before)) if (v === undefined || v === null) delete s.settings[k]; else s.settings[k] = v;
      assert.deepEqual(JSON.parse(JSON.stringify(Spec.fullSpec(S.gameOf(s)))), JSON.parse(JSON.stringify(Spec.fullSpec(S.gameOf(at)))), `${id}, ${name}: put back, it isn't as it was`);
      const said = tapsSaid([t], S.gameOf(at), pg, words);
      assert.ok(said.length < 90 && !/undefined|null|\{|\[object/.test(said), `${id}, ${name}: "${said}"`);
    }
  }
  assert.ok(n > 300, `${n} taps`);
});

test("any kind made into any other is that one, with nothing left of what it was", () => {
  const { settings } = S.defaultState();
  const read = (s) => JSON.parse(JSON.stringify(Spec.gameOf(s)));
  const kinds = C.BASES.flatMap((b) => { const s = b.spec && C.baseSpec(b, { from: 8, to: null }, pg); return s ? [[b.id, s]] : []; });
  const alone = new Map(kinds.map(([id, s]) => [id, read(Spec.withSpec(settings, s))]));
  const off = [];
  for (const [was, a] of kinds) {
    const on = Spec.withSpec(settings, a);
    for (const [id, b] of kinds) try { assert.deepEqual(read(Spec.withSpec(on, b)), alone.get(id)); } catch (e) { off.push(`${was} into ${id}: ${e.message.split("\n").filter((l) => /^[+-] /.test(l)).slice(0, 4).join(" ")}`); }
  }
  assert.ok(kinds.length > 40, String(kinds.length));
  assert.deepEqual(off.slice(0, 12), [], `${off.length} of ${kinds.length ** 2}`);
});

test("one after another, as a sheet sends them: each on what the last one made", () => {
  const s = started("fantasy");
  const does = (t) => assert.ok(putFresh(s, t, pg, page.ctx), JSON.stringify(t));
  does({ set: ["size", "each", 6] });
  does({ set: ["size", "n", 4] });
  does({ take: ["captain"] });
  does({ put: "captain" });
  does({ put: "matchups" });
  does({ set: ["times", "on", [10, "finale"]] });
  const g = S.gameOf(s);
  assert.deepEqual([g.get.each, g.count.start, g.score.captain.times, g.rank.by, g.score.times.length], [6, 4, 2, "matchups", 2]);
  assert.match(tapsSaid([{ set: ["size", "each", 6] }, { put: "captain" }, { put: "matchups" }, { set: ["times", "on", [10, "finale"]] }], g, pg, words), /^On your team: 6, Captain, how you win: Head to head, Counts double: Episode 10, the finale$/);
});

test("nothing that isn't one of ours, nothing that isn't a game, and no bot left with a game it can't play", () => {
  const s = started("fantasy", ["bot1"]);
  const was = JSON.stringify(s.settings);
  // What its page could never have shown: a control nobody has, a sport's on a show, a question it hasn't got, how it's run (which is the page's own to set).
  for (const tap of [{ set: ["nothing", "like", "this"] }, { set: "size" }, { set: ["lock", "closes", "weekly"] }, { ask: [44, "points", 3] }, { drop: 44 }, { run: ["frozen", true] }, { asked: [] }]) assert.throws(() => putFresh(s, tap, pg, page.ctx), (e) => e.status === 409, JSON.stringify(tap));
  assert.throws(() => putFresh(s, { set: ["size", "each", 99] }, pg, page.ctx), /./);
  assert.throws(() => putFresh(s, { take: 4 }, pg, page.ctx), (e) => e.status === 400);
  assert.equal(JSON.stringify(s.settings), was);
});

test("once anybody has moved in it, it's what it is", async () => {
  const s = started("fantasy", ["bot1"]);
  assert.equal(await untouched(nobody, "x", s), true);
  assert.equal(await untouched({ query: async () => ({ rows: [{ moved: true }] }) }, "x", s), false, "something of theirs in the database");
  const after = async (f, why) => { const c = structuredClone(s); f(c); assert.equal(await untouched(nobody, "x", c), false, why); };
  await after((c) => (c.draftPicksMade = 1), "somebody drafted");
  await after((c) => (c.blindDraft = { lockedPlayerIds: ["ann"], revealedAt: null }), "somebody's picks are in");
  await after((c) => c.episodes[0].picks.push({ playerId: "bo", castawayId: "c1" }), "somebody picked");
  await after((c) => (c.episodes[0].lineups.cy = ["c1"]), "somebody set who plays");
  await after((c) => (c.squares = { picks: { di: { cells: [1], from: null } } }), "somebody took a square");
  // A bot's own aren't: it does them again.
  const c = structuredClone(s);
  c.blindDraft = { lockedPlayerIds: ["bot1"], revealedAt: null };
  assert.equal(await untouched(nobody, "x", c), true);
});

test("what Advanced says has been changed goes by the kind it came as", () => {
  for (const id of KINDS) {
    const spec = S.gameOf(started(id));
    const usual = usualFor(spec, pg, {});
    const rows = (s) => advancedOf(C, { spec: s, run: { pace: "live", lock: null, hidden: null }, open: { "*": true }, pg, cells: cellsOf(s, se, facts), words, usual }).flatMap((g) => g.rows).filter((r) => r.changed).map((r) => r.key);
    assert.deepEqual(rows(spec), [], id);
  }
  const h2h = S.gameOf(started("h2h"));
  const usual = usualFor(h2h, pg, {});
  const s = C.setControl(h2h, "times", "on", [10], pg);
  assert.deepEqual(advancedOf(C, { spec: s, run: { pace: "live", lock: null, hidden: null }, open: { "*": true }, pg, cells: cellsOf(s, se, facts), words, usual }).flatMap((g) => g.rows).filter((r) => r.changed).map((r) => r.key), ["times.on"]);
});
