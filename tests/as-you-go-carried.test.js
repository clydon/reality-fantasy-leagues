// A game in the middle of its season as it went over to replacing as you go (StateLogic.AsYouGoLogic, 2026-12-26), opened for the first time: what it had running under the old rules, a
// waiver week, its claims, places left empty from before, is handed over so nobody loses what they'd asked for, and nobody finds somebody on their team they never picked
// (src/lib/server/waivers.js lastWeek; AsYouGoLogic.keepSince). Real pages of the same: scripts/dev-test/before-world.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const { syncWaivers, saveClaim, readAsks, openWindow } = require("../src/lib/server/waivers.js");
const WP = require("../src/lib/server/waiver-pushes.js");
const { runWaivers } = require("../db/waivers.js");
const { HOUR, T0, airs, league, single, play, own, lineup, picked, paced, WIN } = require("./helpers/as-you-go-world");
const A = S.AsYouGoLogic, W = S.WaiverLogic;

/** The league, and the claims beside it. */
function fakePool(state) {
  const claims = new Map();
  const pool = {
    state, claims,
    async connect() { return { query: pool.query, release() {} }; },
    async query(sql, params = []) {
      if (/^(BEGIN|COMMIT|ROLLBACK)/.test(sql) || sql.includes("FROM show_seasons") || sql.includes("push_subscriptions") || sql.includes("notification")) return { rows: [] };
      if (sql.includes("SELECT id FROM leagues")) return { rows: [{ id: "L1" }] };
      if (sql.includes("SELECT name, state FROM leagues")) return { rows: [{ name: "Couch Crew", state: structuredClone(pool.state) }] };
      if (sql.includes("SELECT name FROM leagues")) return { rows: [{ name: "Couch Crew" }] };
      if (sql.startsWith("UPDATE leagues")) return (pool.state = JSON.parse(params[0])), { rows: [] };
      if (/^SELECT .*FROM waiver_claims/s.test(sql)) return { rows: [...claims].filter(([k]) => k.startsWith(`${params[1]}|`) && (!params[2] || k.endsWith(`|${params[2]}`))).map(([k, pairs]) => ({ player_id: k.split("|")[1], pairs })) };
      if (sql.includes("INSERT INTO waiver_claims")) return claims.set(`${params[1]}|${params[2]}`, JSON.parse(params[3])), { rows: [] };
      if (sql.startsWith("DELETE FROM waiver_claims")) {
        const gone = sql.includes("LIKE 'go:%'") ? (k) => k.startsWith("go:") && !k.startsWith(`${params[1]}|`) : params.length > 2 ? (k) => k === `${params[1]}|${params[2]}` : (k) => k.startsWith(`${params[1]}|`);
        [...claims.keys()].filter(gone).forEach((k) => claims.delete(k));
        return { rows: [] };
      }
      if (sql.includes("FROM league_memberships")) return { rows: params[1].map((p) => ({ user_id: `u-${p}`, player_id: p })) };
      throw new Error("unexpected query: " + sql);
    },
  };
  return pool;
}
/** `fn` under the rules before: a show's game had weeks. */
async function before(fn) {
  const kind = A.kind;
  A.kind = () => false;
  try {
    return await fn();
  } finally {
    A.kind = kind;
  }
}
/** Its week opened with Episode 3's results, and who asked for whom in it: { ann: [[out, in], ...] }. */
async function open(s, claims = {}, at = T0) {
  const pool = fakePool(s);
  await before(async () => {
    await syncWaivers(pool, "L1", s, at);
    for (const [who, pairs] of Object.entries(claims)) assert.equal((await saveClaim(pool, "L1", s, who, { pairs: pairs.map(([dropId, addId]) => ({ dropId, addId })) }, `u-${who}`)).error, undefined);
  });
  assert.equal(W.current(s).phase, "open");
  return pool;
}
const asked = (s, who, after = 3) => (A.window(s, who, null, T0 + HOUR) ? A.open(s, who, after).lossIds : null);

test("what somebody had claimed is their pick, said to them once and theirs to change; whoever hadn't claimed is asked", async () => {
  const s = league({ through: 3, out: { 3: ["c0"] } });
  const pool = await open(s, { ann: [["c0", "c11"], ["c0", "c12"]] });
  const was = WP.settledSoFar(s);
  await syncWaivers(pool, "L1", s, T0 + HOUR);
  assert.equal(W.periods(s).length, 0, "no week, and none to come");
  assert.equal(pool.claims.size, 0);
  assert.deepEqual(A.made(s, "ann", 3).map((tx) => [tx.droppedCastawayId, tx.addedCastawayId, tx.via, tx.periodId]), [["c0", "c11", "pick", undefined]]);
  assert.deepEqual(WP.justSettled(was, s).map((x) => [x.playerId, WP.settledMessage(s, x).title]), [["ann", "c11’s in for c0"]]);
  assert.deepEqual(lineup(s, 4, "ann"), ["c11", "c1", "c2"], "in the place they came in for");
  assert.deepEqual(asked(s, "bo"), ["c0"]);
  picked(A.take(s, "ann", 3, "c0", "c12"));
  assert.ok(own(s, "ann").includes("c12"));
  // Once: the next write says and moves nothing.
  const now = WP.settledSoFar(s);
  await syncWaivers(pool, "L1", s, T0 + 2 * HOUR);
  assert.deepEqual(WP.justSettled(now, s), []);
});

test("a place left empty from before is asked about, never filled behind anybody; whoever still hasn't picked as the next one starts gets the best one free", async () => {
  // c5 (Bo's alone) went in Episode 2, and nobody picked for them: this game left a place empty.
  const s = league({ through: 2, out: { 2: ["c5"] }, settings: { autoFill: false } });
  const pool = fakePool(s);
  await before(async () => {
    await syncWaivers(pool, "L1", s, airs(2) + 12 * HOUR);
    await syncWaivers(pool, "L1", s, airs(3) + HOUR);
  });
  play(s, 3, ["c0"]);
  await before(() => syncWaivers(pool, "L1", s, T0));
  assert.deepEqual(W.periods(s).map((p) => [p.episode, p.phase]), [[2, "closed"], [3, "open"]]);
  await syncWaivers(pool, "L1", s, T0 + HOUR);
  assert.deepEqual(s.midSeason.log, [], "nobody's in for anybody yet");
  assert.deepEqual([s.midSeason.turns.since, asked(s, "bo"), asked(s, "ann")], [3, ["c5", "c0"], ["c0"]]);
  await syncWaivers(pool, "L1", s, airs(4) + HOUR);
  assert.deepEqual(s.midSeason.log.map((tx) => [tx.playerId, tx.droppedCastawayId, tx.via, tx.episode]).sort(), [["ann", "c0", "auto", 3], ["bo", "c0", "auto", 3], ["bo", "c5", "auto", 3]]);
});

test("claims that had already been taken: that week's over, and it fills nobody who hasn't picked", async () => {
  const s = league({ through: 3, out: { 3: ["c0"] } });
  const pool = await open(s, { ann: [["c0", "c11"]] });
  await before(() => syncWaivers(pool, "L1", s, airs(4) - 20 * HOUR));
  assert.equal(W.current(s).phase, "processed");
  await syncWaivers(pool, "L1", s, airs(4) - 19 * HOUR);
  assert.deepEqual([W.current(s), own(s, "ann").includes("c11"), asked(s, "bo")], [null, true, ["c0"]]);
  assert.equal(s.midSeason.log.length, 1);
});

test("a window opened by hand in a game that replaces nobody: what was asked for in it still happens", async () => {
  const s = league({ through: 3, out: { 3: ["c0"] }, settings: { replaceRule: "never" } });
  const pool = fakePool(s);
  await before(async () => {
    assert.equal((await openWindow(pool, "L1", s, 1, T0, { replace: true })).error, undefined);
    assert.equal((await saveClaim(pool, "L1", s, "ann", { pairs: [{ dropId: "c0", addId: "c11" }, { dropId: "c1", addId: "c12" }] }, "u-ann")).error, undefined);
  });
  await syncWaivers(pool, "L1", s, T0 + HOUR);
  assert.deepEqual([W.current(s), own(s, "ann")], [null, ["c11", "c12", "c2", "c3", "c4"]]);
});

test("one of a kind, live: a claim waits its turn, with who they'd have instead, and it's whoever's behind who goes first, asked or not", async () => {
  const s = single({ through: 3, out: { 3: ["c0", "c3", "c6"] }, points: { 1: [["c4", WIN]], 2: [["c7", WIN], ["c7", WIN], ["c12", WIN]] } });
  const pool = await open(s, { bo: [["c3", "c9"]], cy: [["c6", "c9"], ["c6", "c10"]] });
  await syncWaivers(pool, "L1", s, T0 + HOUR);
  assert.deepEqual(s.midSeason.log, [], "Ann, who's behind, hasn't picked");
  assert.deepEqual(await readAsks(pool, "L1", 3), { bo: [{ dropId: "c3", adds: ["c9"] }], cy: [{ dropId: "c6", adds: ["c9", "c10"] }] });
  assert.deepEqual([asked(s, "ann"), A.waitsFor(s, "bo", 3, T0 + HOUR)[0].first], [["c0"], ["ann"]]);
  const was = WP.settledSoFar(s);
  picked(A.take(s, "ann", 3, "c0", "c12"));
  await syncWaivers(pool, "L1", s, T0 + 2 * HOUR);
  assert.deepEqual(WP.justSettled(was, s).map((x) => WP.settledMessage(s, x)), [{ title: "c9’s in for c3", beat: null }, { title: "c10’s in for c6", beat: "bo picked c9 first" }]);
});

test("at your own pace, one of a kind: a claim made ahead of the others is taken at the episode its own person is on", async () => {
  // Everybody's reached 5, where c0 (Ann's) went; Bo, on 7, lost c3 there too, and the week only ever ran at 5.
  const s = paced({ out: { 5: ["c0", "c3"], 6: ["c12"] }, points: {}, marks: { ann: 5, bo: 7, cy: 5 }, one: true });
  const pool = fakePool(s), now = Date.now();
  await before(async () => {
    await syncWaivers(pool, "L1", s, now);
    for (const [who, pairs] of Object.entries({ bo: [["c3", "c12"], ["c3", "c9"]] })) assert.equal((await saveClaim(pool, "L1", s, who, { pairs: pairs.map(([dropId, addId]) => ({ dropId, addId })) }, `u-${who}`)).error, undefined);
  });
  assert.deepEqual([W.current(s).episode, W.current(s).phase], [5, "open"]);
  await syncWaivers(pool, "L1", s, now + HOUR);
  // (c12 has gone by the episode Bo's on, so it's who they'd put after.)
  assert.deepEqual(A.made(s, "bo", 7).map((tx) => [tx.droppedCastawayId, tx.addedCastawayId, tx.via]), [["c3", "c9", "pick"]]);
  assert.deepEqual([W.current(s), A.open(s, "ann", 5).lossIds], [null, ["c0"]]);
});

test("turned on in the middle of a season: everybody with a place empty is asked, and it starts again if it's turned off and on", async () => {
  const s = league({ through: 3, out: { 1: ["c5"], 2: ["c0"] }, settings: { replaceRule: "never" } });
  const pool = fakePool(s);
  await syncWaivers(pool, "L1", s, T0);
  assert.equal(s.midSeason.turns, undefined);
  S.updateSettings(s, "replaceRule", "always");
  await syncWaivers(pool, "L1", s, T0 + HOUR);
  assert.deepEqual([s.midSeason.log, s.midSeason.turns.since, asked(s, "bo")], [[], 3, ["c5", "c0"]]);
  S.updateSettings(s, "replaceRule", "never");
  await syncWaivers(pool, "L1", s, T0 + 2 * HOUR);
  play(s, 4, ["c1"]);
  S.updateSettings(s, "replaceRule", "always");
  await syncWaivers(pool, "L1", s, airs(4) + 12 * HOUR);
  assert.deepEqual([s.midSeason.log, s.midSeason.turns.since], [[], 4]);
  await syncWaivers(pool, "L1", s, airs(5) + HOUR);
  assert.equal(s.midSeason.log.every((tx) => tx.via === "auto" && tx.episode === 4), true);
  assert.equal(s.midSeason.log.length, 5, "Ann's two and Bo's three");
});

test("a lineup that's always full has no gap left in it from the way the next episode used to be made; one somebody set is theirs", async () => {
  const s = league({ through: 3, out: { 2: ["c8"], 3: ["c0"] } });
  // As it was kept: last week's, less whoever went, for everybody (Cy's a week older: two of three since Episode 3).
  const at = (n) => s.episodes[n - 1];
  at(3).lineups = { ann: ["c0", "c1", "c2"], bo: ["c0", "c1", "c5"], cy: ["c9", "c10"] };
  at(4).lineups = { ann: ["c1", "c2"], bo: ["c5"], cy: ["c9", "c10"] };
  const pool = await open(s, { ann: [["c0", "c11"]] });
  await syncWaivers(pool, "L1", s, T0 + HOUR);
  assert.deepEqual(lineup(s, 4, "ann"), ["c11", "c1", "c2"], "who came in has the place");
  assert.equal(lineup(s, 4, "cy").length, 3, "an older gap is filled from the bench");
  assert.deepEqual(lineup(s, 4, "bo"), ["c5"], "never one that's anybody's own");
});

test("a lineup that had been short is full again once somebody's come in", () => {
  // Ann's down to two still in by Episode 3, and her lineup for it is those two.
  const s = league({ through: 2, out: { 1: ["c2"], 2: ["c3", "c4"] }, settings: { replaceRule: "never" } });
  s.episodes[2].lineups.ann = ["c0", "c1"];
  play(s, 3);
  S.updateSettings(s, "replaceRule", "always");
  assert.equal(lineup(s, 4, "ann").length, 2);
  picked(A.take(s, "ann", 3, "c2", "c11"));
  assert.deepEqual(lineup(s, 4, "ann"), ["c0", "c1", "c11"]);
});

test("the hourly job hands it over too, whoever it finds first, and tells them once", async () => {
  const s = league({ through: 3, out: { 3: ["c0"] } });
  const pool = await open(s, { ann: [["c0", "c11"]] });
  const lines = [], go = (now) => runWaivers(pool, { now, log: (l) => lines.push(l) });
  assert.equal((await go(T0 + HOUR)).announced, 1);
  assert.ok(own(pool.state, "ann").includes("c11"));
  assert.equal(pool.state.midSeason.turns.since, 3);
  assert.ok(lines.some((l) => /u-ann .*c11’s in for c0/.test(l)), lines.join("\n"));
  assert.equal((await go(T0 + 2 * HOUR)).announced, 0);
});
