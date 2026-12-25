// Dev-only: what a save answers (src/lib/server/api-route.ts `saved`): only that it's saved, never the game, whose results the person saving may not
// have watched. Until December 2026 fourteen moves answered with the whole of it, for the older design (docs/RELEASE-OLD-DESIGN-OUT.md, line 6).
// On new-fixture.js's couch, as riley, straight to the routes as a page calls them:
//   a lineup, a pick, the pick taken back, a claim, a game renamed (alex): each 200 { ok: true } and nothing else, and kept in the database
//   the same from a page of the older design still open (its address as the referer): kept, and told to reload
//   the same with the old `?quiet`, which a page of this design open since before still sends: { ok: true }
//   the moves with nothing to do here (squares, a team, a captain, group slots, keepers, injured reserve, a free agent): refused with a sentence
//
//   BASE=http://127.0.0.1:3142 node scripts/dev-test/check-saved.js [--keep]
//
// Any build will do, a release tried here too (scripts/server/try-release.sh). Brings the fixture up and takes it down (--keep leaves it); zt rows
// only; a local database only. Prints PASS/FAIL, exits 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { api, BASE } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
let failed = 0;
const check = (ok, what, more = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || !more ? "" : `  (${more})`}`);
};
const brief = (r) => `${r.status} ${JSON.stringify(r.body).slice(0, 140)}`;

(async () => {
  const pool = new Pool({ connectionString: DB });
  try {
    const fx = await fixture.up(pool);
    const as = (who, headers = {}) => api({ user: `zt_nd_${who}`, pass: fixture.PASSWORD, headers });
    const old = { referer: `${BASE}/lineup` };
    const now = { riley: await as("riley"), alex: await as("alex") }, before = { riley: await as("riley", old), alex: await as("alex", old) };
    const riley = now.riley;
    const L = fx.leagues;
    const views = (await riley.call("GET", `/api/seasons/${fx.seasonId}/games?couch=${fx.couchId}`)).body.games;
    const game = (id) => views.find((g) => g.leagueId === id);
    const state = async (id) => (await pool.query("SELECT state FROM leagues WHERE id = $1", [id])).rows[0].state;
    const row = async (id) => (await pool.query("SELECT name FROM leagues WHERE id = $1", [id])).rows[0];
    const lg = game(L.lineup), pg = game(L.pool);
    const lineupAt = `/api/leagues/${L.lineup}/episodes/${encodeURIComponent(lg.lineup.epId)}/lineups/${encodeURIComponent(lg.playerId)}`;
    const pickAt = `/api/leagues/${L.pool}/episodes/${encodeURIComponent(pg.pick.epId)}/picks`;
    const lineupNow = async () => ((await state(L.lineup)).episodes.find((e) => e.id === lg.lineup.epId).lineups?.[lg.playerId] ?? []).join();
    const pickNow = async () => JSON.stringify((await state(L.pool)).episodes.find((e) => e.id === pg.pick.epId).picks?.filter?.((p) => p.playerId === pg.playerId) ?? (await state(L.pool)).episodes.find((e) => e.id === pg.pick.epId).picks?.[pg.playerId] ?? null);
    const one = lg.lineup.roster.slice(0, 1), two = lg.lineup.roster.slice(1, 2), faces = pg.pick.available;

    /** A save three ways, `want` read from the database after each. */
    const ways = [
      ["", now, "", (r) => r.status === 200 && JSON.stringify(r.body) === '{"ok":true}', "says only that it's saved"],
      [", ?quiet as before", now, "?quiet", (r) => r.status === 200 && JSON.stringify(r.body) === '{"ok":true}', "the same"],
      [", from an old page", before, "", (r) => r.status === 409 && /^Saved\. .*Reload the page/.test(r.body?.error ?? "") && Object.keys(r.body).length === 1, "says it's saved, and to reload"],
    ];
    let k = 0;
    for (const [how, people, q, right, words] of ways) {
      const ids = k % 2 ? two : one, face = faces[k % faces.length];
      k++;
      let r = await people.riley.call("PUT", lineupAt + q, { castawayIds: ids });
      check(right(r), `a lineup${how}: ${words}`, brief(r));
      check((await lineupNow()) === ids.join(), `  and it's kept`, await lineupNow());
      r = await people.riley.call("PUT", pickAt + q, { playerId: pg.playerId, castawayId: face });
      check(right(r), `a pick${how}: ${words}`, brief(r));
      check((await pickNow()).includes(face), "  and it's kept", await pickNow());
      r = await people.riley.call("DELETE", `${pickAt}/${encodeURIComponent(pg.playerId)}${q}`);
      check(right(r), `the pick taken back${how}: ${words}`, brief(r));
      check(!(await pickNow()).includes(face), "  and it's gone", await pickNow());
      r = await people.alex.call("PATCH", `/api/leagues/${L.pool}${q}`, { name: `ZT Pool ${k}` });
      check(right(r), `a game renamed${how}: ${words}`, brief(r));
      check((await row(L.pool)).name === `ZT Pool ${k}`, "  and it's kept");
    }

    // The rest have nothing to do in these games: whatever they say, it isn't the game.
    const at = (g, rest) => `/api/leagues/${g}${rest}`;
    const others = [
      ["a claim", "PUT", at(L.outlast, "/waivers/claims"), { pairs: [] }],
      ["a free agent", "POST", at(L.outlast, "/waivers/free-agency"), { addId: "x", dropId: "y" }],
      ["squares", "PUT", at(L.pool, "/squares"), { playerId: pg.playerId, cells: [1] }],
      ["a team", "POST", at(L.lineup, "/team"), { castawayIds: one }],
      ["a captain", "PUT", `${lineupAt.replace("/lineups/", "/captain/")}`, { captainId: one[0] }],
      ["a group slot", "PUT", `${lineupAt.replace("/lineups/", "/group-slots/")}`, { slot: 0, groupId: null }],
      ["keepers", "PUT", at(L.outlast, "/keepers"), { castawayIds: [] }],
      ["injured reserve", "POST", at(L.outlast, "/ir"), { action: "place", castawayId: "x" }],
      ["a side", "PUT", at(L.outlast, `/player-teams/${encodeURIComponent(game(L.outlast).playerId)}`), { team: "t1" }],
      ["a late start", "POST", at(L.lineup, "/late-join"), { startEpisode: 2, castawayIds: one }],
    ];
    for (const [what, method, url, body] of others) {
      const r = await riley.call(method, url, body);
      const keys = Object.keys(r.body ?? {});
      check(r.status < 500 && keys.length >= 1 && keys.every((x) => x === "ok" || x === "error"), `${what}: ${r.status === 200 ? "saved" : "refused"}, and nothing of the game`, brief(r));
    }
  } finally {
    if (!process.argv.includes("--keep")) await fixture.down(pool).catch((e) => console.log(`[down] ${e.message}`));
    await pool.end();
  }
  console.log(failed ? `${failed} failed` : `every check passes at ${BASE}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
