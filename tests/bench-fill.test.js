// Settings Round 3b (BACKLOG 165; docs/design-round/settings-r3b-spec.md, "A16"): an empty starting slot fills from the bench by
// itself, where the game says so (settings.benchFill: the first episode it does it in). Off, a starter who went home leaves the slot
// empty (the old rule, unchanged). On, the first on the bench in draft order starts in a carried lineup, only for the slots a starter
// left, never in an episode before it was turned on (no week already played moves), never over a lineup set by hand. filledFor names
// who the bench filled. The switch and its Undo are proven by scripts/dev-test/check-settings-r3b.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const StateLogic = require("../src/lib/game/state-logic.js");
const { withWeeks } = require("./helpers/keeps-weeks.js");

/** Ann holds a, b, c, d (drafted d before c); two start; she set [a, b] for Episode 1; b went home in Episode 1. */
function makeState(benchFill) {
  return StateLogic.migrateLeagueState({
    settings: { leagueTypeId: "active-roster", activeSlots: 2, benchSlots: 2, showFormat: "survivor", startEpisode: 1, ...(benchFill ? { benchFill } : {}) },
    players: [{ id: "p1", name: "Ann", color: "#111" }],
    castaways: ["a", "b", "c", "d"].map((id) => ({ id, name: id.toUpperCase(), ownerIds: ["p1"], status: id === "b" ? "eliminated" : "active", ...(id === "b" ? { exitEpisodeId: "ep1" } : {}) })),
    draftLog: ["a", "b", "d", "c"].map((castawayId, i) => ({ n: i + 1, playerId: "p1", castawayId })),
    episodes: [1, 2, 3].map((n) => ({ id: `ep${n}`, number: n, events: [], lineups: n === 1 ? { p1: ["a", "b"] } : {}, scoringEvents: [] })),
  });
}
const lineup = (s, ep) => StateLogic.activeRosterLineupFor(s, ep, "p1");

test("off: a starter who went home leaves the slot empty", () => {
  const s = makeState();
  assert.deepEqual(lineup(s, "ep1"), ["a", "b"], "b played the episode they went home in");
  assert.deepEqual(lineup(s, "ep2"), ["a"]);
  assert.deepEqual(StateLogic.ActiveRosterLogic.filledFor(s, "ep2", "p1"), []);
});

test("on: the first on the bench in draft order fills the slot, and filledFor says who", () => {
  const s = makeState(1);
  assert.deepEqual(lineup(s, "ep2"), ["a", "d"], "d was drafted before c");
  assert.deepEqual(StateLogic.ActiveRosterLogic.filledFor(s, "ep2", "p1"), ["d"]);
  assert.deepEqual(lineup(s, "ep1"), ["a", "b"], "nothing to fill where nobody had gone");
});

test("turned on from Episode 3: Episode 2 stays as it was played; a lineup set by hand is never filled", () => {
  const s = makeState(3);
  assert.deepEqual(lineup(s, "ep2"), ["a"]);
  assert.deepEqual(lineup(s, "ep3"), ["a", "d"]);
  const set = makeState(1);
  set.episodes[1].lineups.p1 = ["a"];
  assert.deepEqual(lineup(set, "ep2"), ["a"], "she chose one starter: that stands");
  assert.deepEqual(StateLogic.ActiveRosterLogic.filledFor(set, "ep2", "p1"), []);
});

// Release 1 (the user, 2026-12-20: a show's lineup is always full, no setting; docs/RELEASE-1.md). New show games take benchFill from
// their start (start-game.ts applyPace) and older ones from their next episode still to play (migration 0487, proven on a production
// backup by scripts/dev-test/check-bench-fill.js). These are the rule's cases as the couch meets them.
const totalOf = (s) => StateLogic.computeScores(s).find((r) => r.playerId === "p1").total;

test("always full: an empty slot beside a bench player who scored is filled, and their points count", () => {
  const off = makeState();
  const on = makeState(1);
  for (const s of [off, on]) StateLogic.addScoringEvent(s, "ep2", "individualImmunity", "d");
  assert.deepEqual(lineup(on, "ep2"), ["a", "d"]);
  assert.ok(totalOf(on) > totalOf(off), "d's immunity in Episode 2 counts once d fills the slot");
});

test("always full: a week already played doesn't move (benchFill is the next episode still to play)", () => {
  const off = makeState();
  StateLogic.addScoringEvent(off, "ep2", "individualImmunity", "d");
  const before = totalOf(off);
  // Episode 2 has results, so the migration gives it Episode 3: Episode 2 is scored as it was played.
  const on = JSON.parse(JSON.stringify(off));
  on.settings.benchFill = 3;
  assert.equal(totalOf(on), before);
  assert.deepEqual(lineup(on, "ep2"), ["a"]);
  assert.deepEqual(lineup(on, "ep3"), ["a", "d"], "from Episode 3 the slot fills");
});

test("always full: an empty bench leaves the slot empty", () => {
  const s = makeState(1);
  // c and d went home in Episode 1 too: nobody is left on the bench.
  for (const id of ["c", "d"]) Object.assign(StateLogic.getCastaway(s, id), { status: "eliminated", exitEpisodeId: "ep1" });
  assert.deepEqual(lineup(s, "ep2"), ["a"]);
  assert.deepEqual(StateLogic.ActiveRosterLogic.filledFor(s, "ep2", "p1"), []);
});

test("always full: the waiver fallback refills the team, then the bench fill puts the replacement in the lineup", () => {
  const W = StateLogic.WaiverLogic;
  const HOUR = 3600e3;
  const T0 = Date.parse("2026-10-15T14:00:00Z"); // Episode 3's results go in
  const EP4 = Date.parse("2026-10-21T00:00:00Z"); // Episode 4 airs: its lineups lock, and the week closes
  const teams = { p1: ["a", "b", "c"], p2: ["e", "f", "g"] };
  const free = ["r1", "r2"];
  const league = (autoFill, week = true) => {
    const s = StateLogic.migrateLeagueState({
      settings: { leagueTypeId: "active-roster", activeSlots: 2, benchSlots: 1, showFormat: "survivor", startEpisode: 1, replenishEnabled: true, replenishOrderBy: "rolling", benchFill: 1, autoFill },
      players: Object.keys(teams).map((id) => ({ id, name: id, color: "#000", active: true })),
      draftOrder: ["p2", "p1"],
      draftLog: Object.entries(teams).flatMap(([playerId, ids]) => ids.map((castawayId) => ({ playerId, castawayId }))).map((e, i) => ({ n: i + 1, ...e })),
      castaways: [...Object.entries(teams).flatMap(([p, ids]) => ids.map((id) => ({ id, name: id, status: "active", ownerIds: [p] }))), ...free.map((id) => ({ id, name: id, status: "active", ownerIds: [] }))],
      episodes: Array.from({ length: 6 }, (_, i) => ({ id: `ep${i + 1}`, number: i + 1, events: [], scoringEvents: [], lineups: i === 2 ? { p1: ["a", "b"] } : {}, ...(i === 3 ? { airsAt: new Date(EP4).toISOString() } : {}) })),
    });
    // Episode 3: a starter and the bench go home, so p1 is short of a lineup and owed a replacement.
    StateLogic.addElimination(s, "ep3", "b", "Voted Out");
    StateLogic.addElimination(s, "ep3", "c", "Voted Out");
    if (week)
      withWeeks(() => {
        W.open(s, T0);
        W.process(s, {}, { now: EP4 - 24 * HOUR }); // nobody claimed
        W.close(s, EP4); // airtime: the fallback, before Episode 4 is scored
      });
    else StateLogic.AsYouGoLogic.fill(s, EP4 + 1); // a show's game: nobody picked by the time it airs
    return s;
  };
  const s = league(true);
  const came = [...StateLogic.ActiveRosterLogic.heldFor(s, "p1", 4)].filter((id) => free.includes(id));
  assert.equal(came.length, 1, "No claim? the best free one comes in");
  assert.deepEqual(lineup(s, "ep4"), ["a", came[0]], "and the empty slot plays them");
  assert.deepEqual(lineup(league(false), "ep4"), ["a"], "with the fallback off and nobody on the bench, the slot stays empty");
  const show = league(true, false);
  assert.equal(show.midSeason.log.length, 1, "a show's, by the same rule: only when short");
  assert.deepEqual(lineup(show, "ep4"), ["a", show.midSeason.log[0].addedCastawayId], "and they start, there being nobody else to");
});
