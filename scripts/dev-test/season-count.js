// Everything a season's results could move, to compare before and after a change to one of them (check-result-fixes.js `alone` and `early`,
// check-settle-order.js): every row of the season's results whole, every flag, and every game's own state, what's in it, how far each episode is and
// every total. And an episode given answers of its own (withLooks), put back as it was after, on a world of the zt_nd couch (episodes-lab-world.js up).
//
//   const C = await require("./season-count").on(pool, W, { api, headers });
//   await C.withLooks(10, async (look) => {
//     await look("catchup", { people: C.cast, kinds: null }, "2026-12-10T12:00:00Z");
//     const was = await C.whole();
//     ... a change ...
//     C.off(was, await C.whole());        // what differs, in words
//   });
//
// A module, not a check: it runs nothing by itself. A local database and zt rows only, as the checks that use it.
const S = require("../../src/lib/game/state-logic.js");

const text = (r) => r && JSON.stringify(Object.entries(r).sort());
/** A game's state without its results' ids or their order: one put back is filed afresh, last. */
const LISTS = new Set(["scoringEvents", "events", "groups", "exiled", "roles"]);
const plain = (x, at = "") => {
  if (Array.isArray(x)) return LISTS.has(at) ? x.map((v) => { const o = plain(v); delete o.id; return o; }).sort((p, q) => (JSON.stringify(p) < JSON.stringify(q) ? -1 : 1)) : x.map((v) => plain(v));
  return x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, plain(x[k], k)])) : x;
};
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Every row that isn't what it was, but for one a fix made and its Undo left rejected (there was none). */
const moved = (a, b) => [...new Set([...a.rows.keys(), ...b.rows.keys()])].filter((id) => text(a.rows.get(id)) !== text(b.rows.get(id)) && !(!a.rows.has(id) && b.rows.get(id)?.status === "rejected"));
/** How many results differ, in each game. */
const inGames = (a, b) => Object.keys(b.results).map((g) => [...a.results[g].filter((x) => !b.results[g].includes(x)), ...b.results[g].filter((x) => !a.results[g].includes(x))].length);
const named = (x, ids) => ids.map((id) => ((r) => `Ep ${r?.episode_number} ${r?.castaway_name} ${r?.event_type || r?.kind} ${r?.status}/${r?.fact_status}`)(x.rows.get(id))).sort();
const like = (a, b) => !moved(a, b).length && a.flags === b.flags && eq(a.totals, b.totals) && eq(a.states, b.states);
const off = (a, b) => [named(b, moved(a, b)).slice(0, 8), Object.keys(b.totals).filter((k) => b.totals[k] !== a.totals[k]), Object.keys(b.states).filter((g) => a.states[g] !== b.states[g])];
/** Exactly `n` of the season's results differ, `n` in every game, and nothing else of the episode's. */
const exactly = (a, b, n) => moved(a, b).length === n && inGames(a, b).every((x) => x === n) && a.flags === b.flags && eq(a.stages, b.stages);

async function on(pool, W, { api, headers = {} }) {
  const [season] = (await pool.query("SELECT show_id, season_number FROM show_seasons WHERE id = $1", [W.seasonId])).rows;
  const cast = (await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name", [W.seasonId])).rows.map((c) => c.name);
  const rows = async () => new Map((await pool.query("SELECT id, to_jsonb(d) - 'created_at' AS r FROM season_decisions d WHERE season_id = $1", [W.seasonId])).rows.map((x) => [x.id, x.r]));
  const whole = async () => {
    const games = (await pool.query("SELECT name, state FROM leagues WHERE state->'settings'->>'showId' = $1 AND deleted_at IS NULL ORDER BY id", [W.show.slug])).rows.map((l) => ({ name: l.name, state: S.migrateLeagueState(l.state) }));
    return {
      rows: await rows(),
      flags: JSON.stringify((await pool.query("SELECT id, status, settled_at, told_at FROM fact_disputes WHERE season_id = $1 ORDER BY id", [W.seasonId])).rows),
      totals: Object.fromEntries(games.flatMap((g) => S.computeScores(g.state).map((q) => [`${g.name}|${g.state.players.find((y) => y.id === q.playerId)?.name}`, Math.round(q.total * 100) / 100]))),
      results: Object.fromEntries(games.map((g) => [g.name, g.state.episodes.flatMap((e) => ["events", "scoringEvents", "exiled", "groups"].flatMap((k) => (e[k] ?? []).map((x) => `${e.number} ${k} ${x.castawayId} ${x.type ?? x.method ?? x.tribeId ?? ""} ${x.units ?? ""}`)))])),
      stages: Object.fromEntries(games.map((g) => [g.name, g.state.episodes.map((e) => `${e.number} ${S.EpisodeLogic.resultsStage(e)}`)])),
      states: Object.fromEntries(games.map((g) => [g.name, JSON.stringify(plain(g.state))])),
    };
  };
  /** An episode's rows as they were, by hand (every game follows at the next sync), and its flags gone. */
  const reset = async (to, ep) => {
    await pool.query("DELETE FROM fact_disputes WHERE season_id = $1 AND episode_number = $2", [W.seasonId, ep]);
    for (const [id, r] of await rows()) {
      const was = to.rows.get(id);
      if (!was) await pool.query("DELETE FROM season_decisions WHERE id = $1", [id]);
      else if (text(was) !== text(r))
        await pool.query(
          `UPDATE season_decisions d SET (status, fact_status, method, units, jury_votes, applied, locked_at, locked_by, decided_at, decided_by, sources, post_merge, confidence, from_research)
             = (r.status, r.fact_status, r.method, r.units, r.jury_votes, r.applied, r.locked_at, r.locked_by, r.decided_at, r.decided_by, r.sources, r.post_merge, r.confidence, r.from_research)
             FROM jsonb_populate_record(NULL::season_decisions, $2::jsonb) AS r WHERE d.id = $1`,
          [id, JSON.stringify(was)]
        );
    }
  };
  /** Alex as the site's admin for a while: `fn(desk)`, signed in anew. */
  const asAdmin = async (fn) => {
    const was = (await pool.query('UPDATE "user" SET role = $2 WHERE id = $1 RETURNING (SELECT role FROM "user" WHERE id = $1) AS role', [W.users.alex, "admin"])).rows[0].role;
    try {
      return await fn(await api({ user: "zt_nd_alex", pass: "zt-pass-12345", headers }));
    } finally {
      await pool.query('UPDATE "user" SET role = $2 WHERE id = $1', [W.users.alex, was]);
    }
  };
  /** Every game brought along with an episode's results (the desk's Make every game match). */
  const match = (ep) => asAdmin((desk) => desk.call("POST", `/api/desk/seasons/${W.seasonId}/episodes/${ep}`, { match: true }));
  /** An episode given answers of its own, `fn(look, orig)`, and put back as it was after. `look(source, covers, at)` files one and answers its id. */
  const withLooks = async (ep, fn) => {
    const orig = await whole();
    const looks = [];
    const look = async (source, covers, at) => {
      looks.push((await pool.query("INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance, source, covers, researched_at) VALUES ($1, $2, $3, '{}', '{\"zt\": true}', $4, $5::jsonb, $6) RETURNING id", [season.show_id, season.season_number, ep, source, JSON.stringify(covers), at])).rows[0].id);
      return looks.at(-1);
    };
    try {
      await fn(look, orig);
    } finally {
      await pool.query("DELETE FROM fact_sources WHERE research_id = ANY($1::uuid[])", [looks]);
      await pool.query("DELETE FROM episode_research WHERE id = ANY($1::uuid[]) OR (show_id = $2 AND season_number = $3 AND episode_number = $4 AND source = 'hand')", [looks, season.show_id, season.season_number, ep]);
      await reset(orig, ep);
      await match(ep);
    }
  };
  // A world just made has none of the season's tribe moves in its games until something syncs them: once, before anything's counted.
  for (let ep = 1; ep <= (W.through ?? 1); ep++) if ((await match(ep)).status === 200) break;
  return { season, cast, rows, whole, reset, asAdmin, match, withLooks, eq, moved, inGames, named, like, off, exactly };
}

module.exports = { on };
