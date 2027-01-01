/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// How far everybody in h2h-world.js's league has watched, moved the way the app keeps it: their mark on the season, their seat's, and the seat's own place in a
// game at its own pace (lateJoin), which is what opens an episode's lineup to them. Used by h2h-world.js, h2h-page.js and h2h-sent.js; nothing to run.
const StateLogic = require("../../src/lib/game/state-logic.js");

/** A seat that has watched through Episode `n`, in the league's state. */
function seat(state, id, n) {
  const p = state.players.find((x) => x.id === id);
  p.lateJoin = { ...(p.lateJoin ?? {}), startEpisode: 1, seenThrough: n, catchingUp: n < StateLogic.SpoilerLogic.latestWithResults(state) };
  return state;
}

/** `q(sql, params)` gives rows; `w` is .ui-atlas/h2h-lab/world.json. */
async function marksOf(q, w) {
  const members = await q("SELECT m.user_id AS id, m.player_id AS seat, m.results_seen_through AS mark, f.seen_through AS seen FROM league_memberships m JOIN show_follows f ON f.user_id = m.user_id AND f.season_id = $2 WHERE m.league_id = $1", [w.league, w.seasonId]);
  const seats = (id) => {
    const mine = members.find((m) => m.id === id).seat;
    // (The bots are wherever Jo is: they have no evening of their own.)
    return (s) => [mine, ...(id === w.user ? s.players.filter((p) => p.automated).map((p) => p.id) : [])];
  };
  const set = async (id, n) => {
    await q("UPDATE show_follows SET seen_through = $3, finished_at = NULL WHERE user_id = $1 AND season_id = $2", [id, w.seasonId, n]);
    await q("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = $2", [id, w.league, n]);
    const [{ state }] = await q("SELECT state FROM leagues WHERE id = $1", [w.league]);
    for (const s of seats(id)(state)) seat(state, s, n);
    await q("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [w.league, state]);
  };
  return { members, set, back: async () => { for (const m of members) await set(m.id, m.seen); } };
}
module.exports = { marksOf, seat };
