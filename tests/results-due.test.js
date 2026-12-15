// The commissioner's results to-do (action-items.js resultsDueEpisode / actionItems' "results"): an
// aired, in-play episode with nothing recorded is theirs to fill in. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const StateLogic = require("../src/lib/game/state-logic.js");
const { actionItems, resultsDueEpisode, resultsHref } = require("../src/lib/game/action-items.js");

const NOW = Date.parse("2026-10-16T14:00:00Z");

function league({ season = true } = {}) {
  const s = StateLogic.defaultState();
  Object.assign(s.settings, { leagueTypeId: "pickem", showId: "survivor", wikiSeason: season ? 49 : null });
  s.players = [{ id: "p1", name: "A", color: "#f00", active: true, disabled: false }];
  s.castaways = ["a", "b", "c"].map((id) => ({ id, name: id, tribeId: null, ownerIds: [], status: "active", exitEpisodeId: null }));
  const ep = (n, airsAt, events = []) => ({ id: `e${n}`, number: n, airsAt, events, scoringEvents: [], bets: [], picks: [], lineups: {} });
  s.episodes = [
    ep(1, "2026-10-02T00:00:00Z", [{ castawayId: "a", method: "Voted Out" }]),
    ep(2, "2026-10-09T00:00:00Z"),
    ep(3, "2026-10-16T00:00:00Z"),
    ep(4, "2026-10-23T00:00:00Z"),
  ];
  return s;
}

test("the earliest aired episode with nothing recorded is due", () => {
  assert.equal(resultsDueEpisode(league(), NOW)?.number, 2);
  const s = league();
  s.episodes[1].events = [{ castawayId: "b", method: "Voted Out" }];
  assert.equal(resultsDueEpisode(s, NOW)?.number, 3);
});

test("nothing due before it airs, with no air time, or in a catching-up league", () => {
  const s = league();
  s.episodes.forEach((ep) => ep.number > 1 && (ep.events = [{ castawayId: "b", method: "Voted Out" }]));
  s.episodes[3].events = [];
  assert.equal(resultsDueEpisode(s, NOW), null);
  const unscheduled = league();
  unscheduled.episodes.forEach((ep) => delete ep.airsAt);
  assert.equal(resultsDueEpisode(unscheduled, NOW), null);
  const catchingUp = league();
  catchingUp.settings.revealedThroughEpisode = 1;
  assert.equal(resultsDueEpisode(catchingUp, NOW), null);
});

test("only a commissioner gets it, first, pointing at research or the episode by hand", () => {
  assert.ok(!actionItems(league(), "p1", null, { now: NOW }).some((it) => it.kind === "results"));
  const [first] = actionItems(league(), "p1", null, { commissioner: true, now: NOW });
  assert.deepEqual(first, { kind: "results", text: "Fill in episode 2's results", href: "/episodes/2/research", episode: 2, who: "commish", deadline: null });
  const noSeason = league({ season: false });
  assert.equal(resultsHref(noSeason, noSeason.episodes[1]), "/episodes/2");
});

// 2026-11-23: an NFL pick'em said "Fill in episode 10's results" and its link opened a Survivor game's research page. A game graded
// by a sport's own games (StatsLogic.readsGames) gets its results from the game's final by itself: nothing for anyone to fill in.
test("a game graded by a sport's own games never asks for results", () => {
  const G = require("../src/lib/game/game-spec/index.js");
  const s = league();
  s.settings.game = G.fullSpec({
    pool: { of: "cast", where: null },
    get: { by: "none" },
    score: { by: "answers" },
    rank: { by: "total" },
    closes: "start",
    ask: [{ id: "winner", ask: "Who wins?", answer: "side", points: 1, settle: { by: "final", take: "winner" }, asked: "each", closes: "start" }],
  });
  assert.ok(StateLogic.StatsLogic.readsGames(s), "the spec reads a sport's games");
  assert.equal(resultsDueEpisode(s, NOW), null);
  assert.ok(!actionItems(s, "p1", null, { commissioner: true, now: NOW }).some((it) => it.kind === "results"));
});

// 2026-12-02: Survivor's Ep 11 said "Fill in episode 11's results" while it was on. An episode's results are a commissioner's only
// once it has ended (ep.endsAt, else an hour after it starts), and in a game research answers, once our bot has had its turn (two
// hours past the end: its quick run at the end, its first full run an hour later).
test("nothing due while it's on, nor while our bot has its turn", () => {
  const s = league();
  s.episodes.forEach((ep) => ep.number < 4 && (ep.events = [{ castawayId: "b", method: "Voted Out" }]));
  const ep4 = s.episodes[3];
  ep4.endsAt = "2026-10-23T01:30:00Z"; // a 90-minute episode
  const at = (iso) => Date.parse(iso);
  assert.equal(resultsDueEpisode(s, at("2026-10-23T00:30:00Z")), null, "on now");
  assert.equal(resultsDueEpisode(s, at("2026-10-23T01:10:00Z")), null, "past the hour, still on (it runs 90 minutes)");
  assert.equal(resultsDueEpisode(s, at("2026-10-23T02:00:00Z")), null, "ended, our bot's turn");
  assert.equal(resultsDueEpisode(s, at("2026-10-23T03:30:00Z"))?.number, 4, "ended two hours ago, nothing came: theirs");
  // No length stamped: an hour.
  delete ep4.endsAt;
  assert.equal(resultsDueEpisode(s, at("2026-10-23T02:59:00Z")), null);
  assert.equal(resultsDueEpisode(s, at("2026-10-23T03:00:00Z"))?.number, 4);
  // A game nobody researches (no season): by hand, from the episode's end.
  const hand = league({ season: false });
  hand.episodes.forEach((ep) => ep.number < 4 && (ep.events = [{ castawayId: "b", method: "Voted Out" }]));
  assert.equal(resultsDueEpisode(hand, at("2026-10-23T00:30:00Z")), null, "on now");
  assert.equal(resultsDueEpisode(hand, at("2026-10-23T01:00:00Z"))?.number, 4, "ended");
  assert.ok(StateLogic.hasAired(ep4, at("2026-10-23T00:30:00Z")) && !StateLogic.hasEnded(ep4, at("2026-10-23T00:30:00Z")));
});

// 2026-12-15: at Episode 1 of a finished season of 12, the hub said "Fill in episode 9's results". In a game at its own pace every
// episode has long ended, so one nobody has reached is no job yet, nor anything to say.
test("at its own pace, an episode is due only once somebody has reached it", () => {
  const G = StateLogic.GhostLogic;
  const s = league();
  s.players.push({ id: "p2", name: "B", color: "#0f0", active: true, disabled: false });
  s.players.push({ id: "bot", name: "Bot", color: "#00f", active: true, disabled: false, automated: true });
  s.episodes[1].events = [{ castawayId: "b", method: "Voted Out" }];
  s.episodes[3].events = [{ castawayId: "c", method: "Voted Out" }];
  const late = Date.parse("2026-12-15T18:00:00Z");
  assert.equal(resultsDueEpisode(s, late)?.number, 3, "a game the calendar runs: the hole is due at once");
  G.paceAll(s, 2);
  const at = (id, n) => (s.players.find((p) => p.id === id).lateJoin.seenThrough = n);
  assert.equal(resultsDueEpisode(s, late), null, "everyone's still before Episode 2");
  at("bot", 3);
  assert.equal(resultsDueEpisode(s, late), null, "a computer player is nobody's reach");
  at("p2", 2);
  assert.equal(resultsDueEpisode(s, late)?.number, 3, "someone's next episode is the hole: due, whoever runs it");
});
