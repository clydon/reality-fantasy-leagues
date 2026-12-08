// Backups for a lineup set without spoilers (E3, the user 2026-12-08; docs/PLAN-e2e-games.md E3): a seat behind sets the lineup open
// ahead of its locked week from the team as it has seen it, with its bench in order behind it. For each starter gone before the
// episode (gone home before it, or let go), the next backup who carries into it takes the spot; a spot is empty only when every backup
// is gone too. A read rule (ActiveRosterLogic.withBackups), so a viewer at an earlier mark sees the starters as chosen, and a lineup
// without backups reads exactly as before. backupsIn names who came in (the reveal's "so Joe started"). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");

const A = S.ActiveRosterLogic;

/** Ann holds a, b, c, d, e; three start. b went home in Episode 2, d in Episode 3. Episode 5 is still to come. */
function makeState() {
  const s = S.migrateLeagueState({
    settings: { leagueTypeId: "active-roster", activeSlots: 3, benchSlots: 2, showFormat: "survivor", startEpisode: 1 },
    players: [{ id: "p1", name: "Ann", color: "#111" }],
    castaways: ["a", "b", "c", "d", "e"].map((id) => ({ id, name: id.toUpperCase(), ownerIds: ["p1"], status: "active" })),
    draftLog: ["a", "b", "c", "d", "e"].map((castawayId, i) => ({ n: i + 1, playerId: "p1", castawayId })),
    episodes: [1, 2, 3, 4, 5].map((n) => ({ id: `ep${n}`, number: n, events: [], lineups: {}, scoringEvents: [] })),
  });
  // Exits filed as results file them (so a viewer at an earlier mark has them held back).
  S.addElimination(s, "ep2", "b", "Voted Out");
  S.addElimination(s, "ep3", "d", "Voted Out");
  return s;
}
const lineup = (s) => A.lineupFor(s, "ep5", "p1");

test("without backups a lineup set by hand reads as before: a starter gone home leaves the spot empty", () => {
  const s = makeState();
  s.episodes[4].lineups.p1 = ["a", "b", "c"];
  assert.deepEqual(lineup(s), ["a", "b", "c"], "the stored lineup, unchanged (b scores nothing: gone)");
});

test("a starter gone before the episode: the first backup still in plays instead", () => {
  const s = makeState();
  s.episodes[4].lineups.p1 = ["a", "b", "c"];
  assert.equal(A.setBackups(s, "ep5", "p1", ["d", "e"], 3), true);
  assert.deepEqual(lineup(s), ["a", "c", "e"], "b gone; d gone too, so e comes in");
  assert.deepEqual(A.backupsIn(s, "ep5", "p1"), ["e"]);
});

test("every backup gone: the spot stays empty; nobody gone: nothing changes", () => {
  const s = makeState();
  s.episodes[4].lineups.p1 = ["a", "b", "c"];
  A.setBackups(s, "ep5", "p1", ["d"], 3);
  assert.deepEqual(lineup(s), ["a", "c"], "d, the only backup, is gone too");
  const t = makeState();
  t.episodes[4].lineups.p1 = ["a", "c", "e"];
  A.setBackups(t, "ep5", "p1", ["b", "d"], 3);
  assert.deepEqual(lineup(t), ["a", "c", "e"]);
  assert.deepEqual(A.backupsIn(t, "ep5", "p1"), []);
});

test("a starter left out because they were already off the team still counts as a spot to fill (size)", () => {
  const s = makeState();
  // The route left b out (already replaced off the team), so the stored lineup is two; it was chosen as three.
  s.episodes[4].lineups.p1 = ["a", "c"];
  A.setBackups(s, "ep5", "p1", ["e"], 3);
  assert.deepEqual(lineup(s), ["a", "c", "e"]);
});

test("someone gone home IN the episode still played it: no backup for them", () => {
  const s = makeState();
  s.episodes[2].lineups.p1 = ["a", "c", "d"];
  A.setBackups(s, "ep3", "p1", ["e"], 3);
  assert.deepEqual(A.lineupFor(s, "ep3", "p1"), ["a", "c", "d"], "d went home in Episode 3 itself and played it");
});

test("a viewer at an earlier mark sees the starters as chosen (nothing given away)", () => {
  const s = makeState();
  s.episodes[4].lineups.p1 = ["a", "b", "c"];
  A.setBackups(s, "ep5", "p1", ["d", "e"], 3);
  const view = S.GhostLogic.viewFor(s, "p1", 1);
  assert.equal(view.castaways.find((c) => c.id === "b").status, "active", "b's exit is held back at Episode 1");
  const ep5 = view.episodes.find((e) => e.number === 5) ?? view.episodes.find((e) => e.id === "ep5");
  if (ep5) assert.deepEqual(A.lineupFor(view, ep5.id, "p1"), ["a", "b", "c"], "at Episode 1 everyone is still in");
});

test("taking the backups away (a lineup set any other way) reads as before", () => {
  const s = makeState();
  s.episodes[4].lineups.p1 = ["a", "b", "c"];
  A.setBackups(s, "ep5", "p1", ["e"], 3);
  A.setBackups(s, "ep5", "p1", null, 3);
  assert.deepEqual(lineup(s), ["a", "b", "c"]);
});
