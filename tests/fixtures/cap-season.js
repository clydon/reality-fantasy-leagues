// Seasons for "Three people for $100. Change one each episode." (tests/paid-cap.test.js its engine, tests/cap-read.test.js its page): a kept one with everybody renamed, made-up
// ones with as many home a night as you like, the game on either, and an episode going out.
/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const S = require("../../src/lib/game/state-logic.js");
const G = require("../../src/lib/game/game-spec/index.js");
const KEPT = require("../../src/new/dev/money-lab/season.json");

const BOTS = ["kim", "dev", "lou", "bea", "gus"];
const CTX = { moments: [], results: true, winner: true, roles: [], grouped: true, jury: true, phases: [{ id: "premerge" }, { id: "merged" }] };
const ZERO = Object.fromEntries(S.formatOf({ settings: { showFormat: "survivor" } }).events.map((e) => [e.id, 0]));
const SPEC = ({ each = 3, changes = 1, from = 2, to = null } = {}) => ({
  preset: "weekly-lineup",
  get: { by: "draft", each, order: "blind", own: "shared", budget: { total: 100, holds: "paid" } },
  count: { best: each },
  span: { from, to },
  ...(changes === 1 ? {} : { extras: { waivers: { ...G.paidWaivers(), windows: { schedule: "everyEpisode", every: 3, swaps: changes } } } }),
});
/** What makes up anybody's points in an episode: as few moments as come to them. */
const WORTH = [["idolFound", 8], ["rewardWin", 4], ["tribeImmunity", 2], ["individualImmunity", 1], ["satOut", -4], ["votedAgainstMajority", -2], ["lostVote", -1]];
const dice = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** The kept season with its castaways renamed, so who did what is nobody's: ids in the cast's order, as the page has them (people level on points stay in it). */
const SEASON = { episodes: KEPT.episodes, cast: KEPT.cast.map((c, i) => ({ id: `c${String(i).padStart(2, "0")}`, name: `C${i}`, photo: null, out: c.out, points: c.points, why: [] })) };
/** A season nobody's seen: `n` people, `episodes`, and how many go home after each, never down to fewer than `left`. */
function madeUp(seed, { n = 16, episodes = 11, left = 3, home = (r) => (r() < 0.25 ? 2 : r() < 0.1 ? 3 : r() < 0.15 ? 0 : 1) } = {}) {
  const r = dice(seed);
  const good = Array.from({ length: n }, () => r() * 3);
  const cast = good.map((_, i) => ({ id: `c${String(i).padStart(2, "0")}`, name: `C${i}`, photo: null, out: null, points: [], why: [] }));
  for (let e = 1; e <= episodes; e++) {
    cast.forEach((c, i) => c.points.push(c.out !== null ? 0 : Math.round(good[i] + (r() - 0.4) * 5)));
    const isIn = cast.filter((c) => c.out === null);
    const go = e === episodes ? isIn.length - 1 : Math.min(home(r), isIn.length - left);
    for (let k = 0; k < go; k++) isIn.splice(Math.floor(r() * isIn.length), 1)[0].out = e;
  }
  return { episodes, cast };
}
/** The game on that season, with none of it played yet. */
function league(season, spec, { people = ["you"], bots = BOTS } = {}) {
  assert.deepEqual(G.specProblems(spec, CTX), []);
  return S.migrateLeagueState({
    settings: { ...G.settingsOf(spec), showFormat: "survivor", eventPoints: { ...ZERO, ...Object.fromEntries(WORTH) } },
    players: [...people, ...bots].map((id) => ({ id, name: id, color: "#000", active: true, ...(bots.includes(id) ? { automated: true } : {}) })),
    draftOrder: [...people, ...bots],
    tribes: [],
    castaways: season.cast.map((c) => ({ id: c.id, name: c.name, status: "active", tribeId: null, ownerIds: [], placementOrder: null, exitMethod: null, exitEpisodeId: null })),
    episodes: Array.from({ length: season.episodes }, (_, i) => ({ id: `ep${i + 1}`, number: i + 1, events: [], scoringEvents: [], bets: [], picks: [], lineups: {} })),
  });
}
/** Episode `n` has been on: everybody's points in it, and who went home. */
function air(s, season, n) {
  const ep = s.episodes.find((e) => e.number === n);
  for (const c of season.cast) {
    let left = c.points[n - 1];
    for (const [type, worth] of WORTH) while (left * worth > 0 && Math.abs(left) >= Math.abs(worth)) {
      ep.scoringEvents.push({ id: `${ep.id}-${c.id}-${ep.scoringEvents.length}`, type, castawayId: c.id });
      left -= worth;
    }
    assert.ok(!left);
  }
  // (Somebody has to win it, or the game's never over: whoever's last of the ones who got there, which says nothing of who did.)
  const went = season.cast.filter((c) => c.out === n), last = n === season.episodes ? season.cast.find((c) => c.out === null) ?? went.at(-1) : null;
  went.filter((c) => c !== last).forEach((c) => S.EpisodeLogic.addElimination(s, ep.id, c.id, "Voted out"));
  if (last) S.EpisodeLogic.addElimination(s, ep.id, last.id, "Sole Survivor");
  if (!ep.scoringEvents.length && !season.cast.some((c) => c.out === n)) ep.noExit = true;
}

module.exports = { BOTS, CTX, SPEC, SEASON, dice, madeUp, league, air };
