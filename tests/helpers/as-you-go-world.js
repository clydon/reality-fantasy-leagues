// The world the as-you-go tests play in (as-you-go.test.js the engine's rule, as-you-go-turns.test.js whose turn it is, pick-view.test.js what's said of
// it): a Weekly Lineup on Survivor with shared teams, Ann and Bo with two people between them and Cy with none of theirs; live, or at everybody's own pace
// on the same season with its results in. Or (single) the same three with one-of-a-kind teams.
const assert = require("node:assert/strict");
const S = require("../../src/lib/game/state-logic.js");
const W = S.WaiverLogic;
const G = S.GhostLogic;

const HOUR = 3600e3;
const T0 = Date.parse("2026-10-15T14:00:00Z");
const airs = (n) => T0 + (n - 3) * 7 * 24 * HOUR - 2 * HOUR; // Episode 3 aired two hours before T0, 4 is a week later
const cast = Array.from({ length: 18 }, (_, i) => `c${i}`);
// Ann and Bo share c0 and c1; Cy has none of them. Five each, three play.
const TEAMS = { ann: ["c0", "c1", "c2", "c3", "c4"], bo: ["c0", "c1", "c5", "c6", "c7"], cy: ["c8", "c9", "c10", "c3", "c4"] };
// One of a kind: three each, so nine nobody has (c9 to c17), who go to Ann, then Bo, then Cy when they're level (the draft's order, backwards: Cy picked first).
const ONES = { cy: ["c6", "c7", "c8"], bo: ["c3", "c4", "c5"], ann: ["c0", "c1", "c2"] };

/** A Weekly Lineup on Survivor, shared teams of five, three playing. `out`: { episode: [who left] }; `points`: { episode: [[who, moment]] }; `through`: the
 *  last episode with results. */
function league({ out = {}, points = {}, through = 0, settings = {}, bot = null, airing = true, lineups = true, teams = TEAMS, size = teams === TEAMS ? 14 : 18 } = {}) {
  const s = S.migrateLeagueState({
    settings: {
      leagueTypeId: "active-roster", showFormat: "survivor", ownershipMode: "shared", startEpisode: 1, activeSlots: 3, benchSlots: 2, benchFill: 1, setupComplete: true,
      replaceRule: "always", waiverWindows: { schedule: "manual", every: 3, swaps: 0 }, autoFill: true, waiverFeel: "balanced", ...settings,
    },
    players: Object.keys(teams).map((id) => ({ id, name: id, color: "#000", active: true, ...([].concat(bot || []).includes(id) ? { automated: true } : {}) })),
    draftOrder: Object.keys(teams),
    castaways: cast.slice(0, size).map((id) => ({ id, name: id, status: "active", placementOrder: null, exitMethod: null, exitEpisodeId: null, acquiredVia: "draft", ownerIds: Object.keys(teams).filter((p) => teams[p].includes(id)) })),
    episodes: Array.from({ length: 10 }, (_, i) => ({
      id: `ep${i + 1}`, number: i + 1, events: [], scoringEvents: [], bets: [], picks: [], lineups: {}, ...(airing ? { airsAt: new Date(airs(i + 1)).toISOString() } : {}),
    })),
  });
  if (lineups) for (const id of Object.keys(teams)) s.episodes[0].lineups[id] = teams[id].slice(0, 3);
  for (let n = 1; n <= through; n++) play(s, n, out[n], points[n]);
  return s;
}
/** The same with one-of-a-kind teams of three, all three playing; whoever's behind goes first. */
function single({ settings, teams = ONES, ...rest } = {}) {
  return league({ ...rest, teams, settings: { ownershipMode: "exclusive", activeSlots: 3, benchSlots: 0, replenishOrderBy: "leastPoints", ...settings } });
}
/** An episode's results: who left, and what was scored (nobody: it says so). */
function play(s, n, out = [], points = []) {
  for (const [who, what] of points) assert.ok(S.addScoringEvent(s, `ep${n}`, what, who), what);
  for (const who of out) S.addElimination(s, `ep${n}`, who, "Voted Out");
  if (!out.length && !points.length) S.setNoExit(s, `ep${n}`, true);
}
const own = (s, who) => s.castaways.filter((c) => c.ownerIds.includes(who)).map((c) => c.id).sort();
const lineup = (s, n, who) => S.ActiveRosterLogic.lineupFor(s, s.episodes.find((e) => e.number === n).id, who);
/** A seat's points for each episode to `n`, on the league as it stands. */
const perEpisode = (s, who, n) => Array.from({ length: n }, (_, i) => S.ActiveRosterLogic.episodeScore(s, s.episodes[i], who).total);
const picked = (r) => (assert.equal(r.error, undefined, r.error), r.tx);
const WIN = "individualImmunity";
/** What a win comes to at this show's own table. */
const WON = (() => {
  const s = league({ through: 1, points: { 1: [["c0", WIN]] } });
  return W.castawayPoints(s, "c0");
})();

/** The same season with all its results in, everybody at their own pace from Episode 1, each seat at `marks`. `one`: teams one of a kind (single). */
function paced({ out, points, marks, settings, bot = null, one = false }) {
  const s = (one ? single : league)({ through: 10, out, points, settings, bot, airing: false });
  G.paceAll(s, 1);
  for (const [who, n] of Object.entries(marks)) s.players.find((p) => p.id === who).lateJoin = { startEpisode: 1, catchingUp: n < 10, seenThrough: n };
  return s;
}
const OUT = { 2: ["c13"], 5: ["c0"], 7: ["c11"], 8: ["c1"], 10: ["c2"] };
const POINTS = { 1: [["c0", WIN]], 3: [["c11", WIN]], 4: [["c12", WIN]], 6: [["c11", WIN], ["c1", WIN]], 7: [["c12", WIN]], 9: [["c12", WIN]] };

module.exports = { HOUR, T0, airs, TEAMS, ONES, league, single, play, own, lineup, perEpisode, picked, WIN, WON, paced, OUT, POINTS };
