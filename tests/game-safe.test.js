// What can change in a game that's on, of the catalogue's own, and what never moves (src/lib/server/game-safe.ts; docs/design-round/game-board-shape.md, "While it's on"): only what's still to come
// is open, a tap on anything that's been is refused, and whatever's changed, everybody's points and place in what's been played are what they were, or it isn't made. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const Spec = require("../src/lib/game/game-spec/index.js");
const C = require("../src/lib/game/start-gallery/index.js");
const { playedOf, putSafe, quiet, safeKey, safeOpen, SAFE, changesOn, unmoved } = jiti("../src/lib/server/game-safe.ts");
const { isOpen } = jiti("../src/lib/game/game-taps.ts");
const { pageCtx } = jiti("../src/lib/game/capability-rows.ts");

const PEOPLE = ["ann", "bo", "cy", "di"];
const WEEK = 7 * 864e5;
/** A game of a kind, thirteen episodes, five of them played: a team of five each, whoever of theirs is first scoring. */
function on(id, { played = 5, change } = {}) {
  const page = { ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: PEOPLE.length, pool: 20 }, pack: { episodes: { total: 13, aired: played, next: { number: played + 1 } } } };
  const pg = C.pageFacts(page, { show: "Survivor", line: { next: played + 1, total: 13, rest: 0 } });
  let spec = C.baseSpec(C.baseById(id), { from: 1, to: null }, pg);
  if (change) spec = change(spec, pg);
  const each = spec.get?.each ?? 0;
  const s = S.migrateLeagueState({
    settings: { ...Spec.withSpec({}, spec), showFormat: "survivor" },
    players: PEOPLE.map((p) => ({ id: p, name: p, color: "#111" })),
    castaways: Array.from({ length: 20 }, (_, i) => ({ id: `c${i}`, name: `Cast ${i}`, ownerIds: PEOPLE.filter((_, k) => i >= k * 5 && i < k * 5 + each), status: "active" })),
    draftLog: PEOPLE.flatMap((p, k) => Array.from({ length: each }, (_, i) => ({ n: k * each + i + 1, playerId: p, castawayId: `c${k * 5 + i}` }))),
    episodes: Array.from({ length: played + 1 }, (_, i) => ({ id: `ep${i + 1}`, number: i + 1, events: [], lineups: Object.fromEntries(PEOPLE.map((p, k) => [p, [0, 1, 2].map((x) => `c${k * 5 + x}`)])), scoringEvents: [], airsAt: new Date(Date.now() + (i - played + 0.5) * WEEK).toISOString() })),
  });
  s.draftPicksMade = PEOPLE.length * each;
  s.draftForceStarted = true;
  for (let n = 1; n <= played; n++) {
    S.addElimination(s, `ep${n}`, `c${20 - n}`, "Voted Out");
    const ep = s.episodes[n - 1];
    ep.scoringEvents.push({ id: `e${n}`, type: "individualImmunity", castawayId: `c${(n * 5) % 20}` }, { id: `f${n}`, type: "rewardWin", castawayId: `c${(n * 5 + 6) % 20}` });
    ep.resultsStage = "final";
  }
  return { s, pg, ctx: page.ctx, now: () => ({ s, spec: S.gameOf(s), pg, gone: played, answered: new Set() }) };
}
const tap = (g, t) => putSafe(g.s, t, safeOpen(g.now()), g.pg, g.ctx, g.now().gone + 1);
const refused = (g, t, why = /can’t be put to that now/) => assert.throws(() => tap(g, t), (e) => e.status === 409 && why.test(e.message), JSON.stringify(t));

test("everybody's points and places, episode by episode", async () => {
  const g = on("fantasy");
  const was = await playedOf("L", g.s);
  assert.equal(was.length, 5);
  const [, rows] = JSON.parse(was.at(-1));
  assert.equal(rows.length, 4);
  assert.ok(rows.some((r) => r[2] > 0), "somebody has scored");
});

test("a captain can be put in any time, and counts from the next one on; once one's been played with it, it's what they scored by", async () => {
  const g = on("fantasy", { change: (s) => Spec.withCaptain(s, 0) });
  const stood = { played: await playedOf("L", g.s) };
  assert.equal(safeOpen(g.now()).captain, true);
  assert.ok(tap(g, { put: "captain" }));
  await unmoved("L", g.s, stood);
  assert.equal(S.gameOf(g.s).score.captain.from, 6, "everybody has one, chosen or not: so from the next one on");
  const A = S.ActiveRosterLogic;
  assert.deepEqual([A.captainFor(g.s, "ep5", "bo"), A.captainFor(g.s, "ep6", "bo")], [null, "c5"]);
  assert.ok(tap(g, { set: ["captain", "times", 3] }));
  await unmoved("L", g.s, stood);
  assert.ok(tap(g, { take: ["captain"] }));
  assert.equal(S.gameOf(g.s).score.captain, undefined);
  assert.ok(tap(g, { put: "captain" }));
  // It's played with, once.
  g.s.episodes[5].scoringEvents.push({ id: "e6", type: "individualImmunity", castawayId: "c5" });
  g.s.episodes[5].resultsStage = "final";
  const after = () => ({ ...g.now(), gone: 6 });
  const then = { played: await playedOf("L", g.s) };
  assert.equal(isOpen(safeOpen(after()), "captain.times"), false);
  assert.equal(safeOpen(after()).captain, undefined);
  const { captain, ...score } = S.gameOf(g.s).score;
  void captain;
  // And taken out anyway, or counted from the start, the guard has it: points from an episode that's been would move.
  for (const captain of [undefined, { times: 2 }]) {
  S.setGame(g.s, { ...S.gameOf(g.s), score: { ...score, ...(captain ? { captain } : {}) } }, { ctx: g.ctx });
  await assert.rejects(unmoved("L", g.s, then), (e) => e.status === 409 && /already played for/.test(e.message));
  }
});

test("only an episode still to come can count double, on or off; and by how much, only while all of it is", async () => {
  const g = on("fantasy");
  const stood = { played: await playedOf("L", g.s) };
  const parts = safeOpen(g.now())["times.on"].parts;
  assert.deepEqual(parts.filter((x) => typeof x !== "object"), [6, 7, 8, 9, 10, 11, 12, "finale"]);
  assert.ok(tap(g, { set: ["times", "on", [8, "finale"]] }));
  await unmoved("L", g.s, stood);
  assert.deepEqual([safeOpen(g.now())["times.x"], safeOpen(g.now()).times], [true, true], "how much, and out again");
  refused(g, { set: ["times", "on", [3, 8, "finale"]] });
  // The finale's aired, and nobody's put in what happened yet: it's been.
  const late = on("fantasy", { played: 12 });
  assert.ok(safeOpen(late.now())["times.on"].parts.includes("finale") && safeOpen(late.now()).times, "one to go");
  const aired = { ...late.now(), gone: 13 };
  assert.deepEqual([safeOpen(aired).times, safeOpen(aired)["times.on"]], [undefined, undefined], "aired, and no results");
  // One that's been: made anyway, the guard bites.
  S.setGame(g.s, { ...S.gameOf(g.s), score: { ...S.gameOf(g.s).score, times: [{ times: 2, episode: 3 }] } }, { ctx: g.ctx });
  await assert.rejects(unmoved("L", g.s, stood), (e) => e.status === 409 && /already played for/.test(e.message));
  assert.deepEqual([safeOpen(g.now())["times.x"], safeOpen(g.now()).times], [undefined, undefined], "one of them has been");
  refused(g, { set: ["times", "on", []] });
});

test("a final's size and when it begins, while it hasn't", async () => {
  const g = on("h2h");
  const stood = { played: await playedOf("L", g.s) };
  const open = safeOpen(g.now());
  assert.deepEqual(open["matchups.playoffs"], { only: [0, 2] }, "four of them: the top two, or none");
  assert.ok(open["matchups.from"].only.every((n) => n > 6));
  assert.ok(tap(g, { set: ["matchups", "from", 11] }));
  assert.equal(S.endEpisode(g.s), 11, "it's over once they are");
  await unmoved("L", g.s, stood);
  assert.ok(tap(g, { set: ["matchups", "playoffs", 0] }));
  await unmoved("L", g.s, stood);
  const late = on("h2h", { played: 12 });
  assert.equal(safeOpen(late.now())["matchups.playoffs"], undefined, "it's the final next");
});

test("the most a bet can be; and one more question, from the next episode", async () => {
  const bank = on("bank");
  const o = bank.now();
  assert.equal(safeOpen({ ...o, answered: new Set(["who"]) })["bank.most"], true);
  assert.ok(tap(bank, { set: ["bank", "most", 200] }));
  assert.equal(S.gameOf(bank.s).score.bank.most, 200);
  const sheet = on("sheet");
  assert.equal(safeOpen(sheet.now()).another, true);
  const n = S.gameOf(sheet.s).ask.length;
  assert.ok(tap(sheet, { another: "count" }));
  assert.equal(S.gameOf(sheet.s).ask.length, n + 1);
  assert.equal(S.gameOf(sheet.s).ask[n].since, 6, "asked from the next on");
  assert.equal(safeOpen(on("lives").now()).another, undefined);
  // Beside a card too, whose own lines are nobody's to change; never beside the show's calls.
  const props = safeOpen(on("props").now());
  assert.deepEqual([props.another, props.ask], [true, { only: ["boot"] }]);
  assert.equal(safeOpen(on("calls").now()).another, undefined);
  // Drafted, and its first still to come: it's asked from the start, and one that's asked once before that can be too.
  const early = on("sheet", { played: 0 });
  const put0 = (t0) => putSafe(early.s, t0, safeOpen(early.now()), early.pg, early.ctx, 1);
  assert.ok(put0({ another: "count" }) && put0({ another: "winner" }));
  assert.deepEqual(S.gameOf(early.s).ask.slice(-2).map((q) => q.since), [undefined, undefined]);
  // The one that's just been put in is still to be made; those somebody has answered are as they are.
  const ids = S.gameOf(sheet.s).ask.map((q) => q.id);
  const some = () => ({ ...sheet.now(), answered: new Set(ids.slice(0, n)) });
  assert.deepEqual(safeOpen(some()).ask, { only: [ids[n]] });
  const put = (t) => putSafe(sheet.s, t, safeOpen(some()), sheet.pg, sheet.ctx, 6);
  assert.ok(put({ ask: [n, "points", 5] }));
  assert.equal(S.gameOf(sheet.s).ask[n].points, 5);
  assert.throws(() => put({ ask: [0, "points", 5] }), (e) => e.status === 409);
  assert.throws(() => put({ drop: 0 }), (e) => e.status === 409);
  assert.ok(put({ drop: n }));
  assert.deepEqual(S.gameOf(sheet.s).ask.map((q) => q.id), ids.slice(0, n));
});

test("whose it is, and when: only whoever runs it, only while it's on, never one everybody's at their own episode of", () => {
  const { s } = on("fantasy");
  const at = { you: "runs", stage: false, started: true, over: false };
  assert.deepEqual([changesOn(s, at), changesOn(s, { ...at, you: "helps" }), changesOn(s, { ...at, started: false }), changesOn(s, { ...at, over: true }), changesOn(s, { ...at, stage: true })], [true, false, false, false, false]);
  s.settings.lockedDown = true;
  assert.equal(changesOn(s, at), false);
  assert.ok(quiet({ run: ["lock", "locked"] }) && quiet({ set: ["join", "join", "ask"] }) && !quiet({ set: ["size", "n", 2] }));
  assert.deepEqual([safeKey({ put: "captain" }), safeKey({ take: ["captain"] }), safeKey({ another: "count" }), safeKey({ drop: 1 }, { ask: [{ id: "a" }, { id: "b" }] })], [["captain", true], ["captain", false], ["another", true], ["ask", "b"]]);
  assert.ok(Object.keys(SAFE).length > 7);
});
