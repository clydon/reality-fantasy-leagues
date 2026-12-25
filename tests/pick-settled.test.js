// One-of-a-kind teams, live: a pick that's waiting on a friend who goes first (src/lib/server/waivers.js), kept where only its own person can read it, settled by
// whoever's look comes first or the hourly job (db/waivers.js), and told once, to them alone (waiver-pushes.js sendSettled). On a made-up league and just enough
// of a database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const { syncWaivers, readAsks, writeAsks } = require("../src/lib/server/waivers.js");
const WP = require("../src/lib/server/waiver-pushes.js");
const { runWaivers } = require("../db/waivers.js");
const { HOUR, T0, airs, single, own, picked, WIN } = require("./helpers/as-you-go-world");
const A = S.AsYouGoLogic;

/** The league, its private picks, and who's on it. No season in the catalog, so nothing's said of the show and no times are stamped. */
function fakePool(state) {
  const claims = new Map();
  const pool = {
    state,
    claims,
    sent: [],
    async connect() {
      return { query: pool.query, release() {} };
    },
    async query(sql, params = []) {
      if (/^(BEGIN|COMMIT|ROLLBACK)/.test(sql)) return { rows: [] };
      if (sql.includes("FROM show_seasons")) return { rows: [] };
      if (sql.includes("SELECT id FROM leagues")) return { rows: [{ id: "L1" }] };
      if (sql.includes("SELECT name, state FROM leagues")) return { rows: [{ name: "Couch Crew", state: pool.state }] };
      if (sql.includes("SELECT name FROM leagues")) return { rows: [{ name: "Couch Crew" }] };
      if (sql.startsWith("UPDATE leagues")) {
        pool.state = JSON.parse(params[0]);
        return { rows: [] };
      }
      if (sql.startsWith("SELECT player_id, pairs")) return { rows: [...claims.entries()].filter(([k]) => k.startsWith(`${params[1]}|`) && (!params[2] || k.endsWith(`|${params[2]}`))).map(([k, pairs]) => ({ player_id: k.split("|")[1], pairs })) };
      if (sql.includes("INSERT INTO waiver_claims")) return claims.set(`${params[1]}|${params[2]}`, JSON.parse(params[3])), { rows: [] };
      if (sql.startsWith("DELETE FROM waiver_claims") && sql.includes("LIKE 'go:%'")) return [...claims.keys()].filter((k) => k.startsWith("go:") && !k.startsWith(`${params[1]}|`)).forEach((k) => claims.delete(k)), { rows: [] };
      if (sql.startsWith("DELETE FROM waiver_claims")) return claims.delete(`${params[1]}|${params[2]}`), { rows: [] };
      if (sql.includes("FROM league_memberships")) return { rows: params[1].map((p) => ({ user_id: `u-${p}`, player_id: p })) };
      if (sql.includes("push_subscriptions") || sql.includes("notification")) return { rows: [] };
      throw new Error("unexpected query: " + sql);
    },
  };
  return pool;
}
/** Bo and Cy have both picked c9, waiting on Ann, who goes first. */
async function waiting({ airing = false } = {}) {
  const s = single({ through: 3, out: { 3: ["c0", "c3", "c6"] }, points: { 1: [["c4", WIN]], 2: [["c7", WIN], ["c7", WIN], ["c12", WIN]] }, airing });
  const pool = fakePool(s);
  await syncWaivers(pool, "L1", s, T0);
  const asks = await readAsks(pool, "L1", 3);
  for (const who of ["bo", "cy"]) {
    const drop = who === "bo" ? "c3" : "c6";
    asks[who] = [{ dropId: drop, adds: who === "bo" ? ["c9"] : ["c9", "c10"] }];
    await writeAsks(pool, "L1", s, 3, asks, who, `u-${who}`);
  }
  return { s, pool };
}

test("what somebody's picked is kept apart from the league: it says that they have, never who", async () => {
  const { s, pool } = await waiting();
  assert.deepEqual(s.midSeason.queue.in, { bo: { out: ["c3"], swaps: 0 }, cy: { out: ["c6"], swaps: 0 } });
  assert.equal(JSON.stringify(s.midSeason).includes('"c9"'), false);
  assert.deepEqual(await readAsks(pool, "L1", 3, "cy"), { cy: [{ dropId: "c6", adds: ["c9", "c10"] }] });
  // Taken back: the row goes with it.
  const asks = await readAsks(pool, "L1", 3);
  asks.cy = [];
  await writeAsks(pool, "L1", s, 3, asks, "cy", "u-cy");
  assert.deepEqual([...pool.claims.keys()], ["go:3|bo"]);
  assert.deepEqual(Object.keys(s.midSeason.queue.in), ["bo"]);
});

test("the friend who goes first picks: everybody behind is settled in the same write, and nothing's left waiting", async () => {
  const { s, pool } = await waiting();
  const before = WP.settledSoFar(s);
  picked(A.take(s, "ann", 3, "c0", "c12"));
  await syncWaivers(pool, "L1", s, T0 + HOUR);
  assert.deepEqual([own(s, "bo").includes("c9"), own(s, "cy").includes("c10")], [true, true]);
  assert.deepEqual([pool.claims.size, s.midSeason.queue.in], [0, {}]);
  const settled = WP.justSettled(before, s);
  assert.deepEqual(settled.map((x) => x.playerId), ["bo", "cy"], "never whoever's own tap it was");
  assert.deepEqual(settled.map((x) => WP.settledMessage(s, x)), [{ title: "c9’s in for c3", beat: null }, { title: "c10’s in for c6", beat: "bo picked c9 first" }]);
  assert.deepEqual(WP.justSettled(WP.settledSoFar(s), s), [], "once");
});

test("nobody looks: the hourly job settles it when its time comes, saves it, and tells each of them once", async () => {
  const { pool } = await waiting();
  const lines = [];
  const go = (now) => runWaivers(pool, { now, log: (l) => lines.push(l) });
  // No times to go by, so it's a day after the results came.
  assert.equal((await go(T0 + 23 * HOUR)).steps, 0);
  const r = await go(T0 + 25 * HOUR);
  assert.equal(r.announced, 2);
  assert.deepEqual(own(pool.state, "bo"), ["c4", "c5", "c9"]);
  assert.deepEqual(lines.filter((l) => l.includes(" -- ")), ["u-bo -- c9’s in for c3: Couch Crew", "u-cy -- c10’s in for c6: bo picked c9 first · Couch Crew"]);
  assert.equal((await go(T0 + 26 * HOUR)).announced, 0);
  assert.equal(A.open(pool.state, "ann", 3).count, 1, "Ann's is hers to fill still");
});

test("nobody picks at all: filled as the next one starts, in their order, and nobody's told by a push", async () => {
  const s = single({ through: 3, out: { 3: ["c0", "c3"] }, points: { 1: [["c4", WIN]], 2: [["c12", WIN]] } });
  const pool = fakePool(s);
  await syncWaivers(pool, "L1", s, T0);
  const before = WP.settledSoFar(s);
  const events = await syncWaivers(pool, "L1", s, airs(4) + HOUR);
  assert.deepEqual(events.map((e) => e.type), ["filled"]);
  assert.deepEqual(s.midSeason.log.map((x) => [x.playerId, x.via]), [["ann", "auto"], ["bo", "auto"]]);
  assert.equal(s.midSeason.log[0].addedCastawayId, "c12");
  assert.deepEqual(WP.justSettled(before, s), []);
});
