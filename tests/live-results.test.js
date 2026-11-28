// Community scoring's rules (src/lib/game/live-results.ts; docs/PLAN-community-scoring.md): no doubling and the latest moment
// (B1), a moment counted each time, a split and the most recent confirmed answer (B1b with approach B), what reaches each person
// and when (their clock, 30 s, together, covered, hidden), research's results judging a draft one (the user, 2026-11-28: a
// contradicted one never reaches a later viewer), and the draft standings as the engine's own scoring of a copy. Run with
// `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const L = jiti("../src/lib/game/live-results.ts");
const StateLogic = require("../src/lib/game/state-logic.js");

const MIN = 60_000;
const tap = (userId, at, confirmedAt, more = {}) => ({ userId, at, mode: "stream", confirmedAt, ...more });
const result = (id, o) => ({ id, entry: "immunity", kind: "event", moment: "individualImmunity", method: null, people: [], segment: "immunity", slot: null, units: null, taps: [], ...o });

test("no doubling: the same result added twice is one, at the later moment; a moment counted each time agrees only within its window", () => {
  const savu = result("r1", { people: ["Savu Example"], taps: [tap("ann", 21 * MIN + 10_000, 1)] });
  const again = { kind: "event", moment: "individualImmunity", method: null, people: ["Savu Example"], segment: "immunity", at: 21 * MIN + 30_000 };
  assert.equal(L.agreesWith([savu], again), savu);
  savu.taps.push(tap("bo", again.at, 2));
  assert.equal(L.momentOf(savu), 21 * MIN + 30_000, "the later of the two: it never shows before it happened");
  assert.equal(L.agreesWith([savu], { ...again, people: ["Jelly Example"] }), null, "someone else is another result");
  // Cried, twice: 30 s apart is one happening; 5 minutes apart, another.
  const cried = result("c1", { entry: "cried", moment: "cried", slot: null, units: 1, people: ["Jelly Example"], taps: [tap("ann", 10 * MIN, 1)] });
  const add = (at) => ({ kind: "event", moment: "cried", method: null, people: ["Jelly Example"], segment: "immunity", at });
  assert.equal(L.agreesWith([cried], add(10 * MIN + 30_000), true), cried);
  assert.equal(L.agreesWith([cried], add(15 * MIN), true), null);
  // Taken back by everyone who added it: gone.
  assert.equal(L.standing(result("x", { taps: [tap("ann", 0, 1, { takenBack: true })] })), false);
});

test("two answers in one slot: both shown as a split, and the most recently confirmed counts, even against a majority (B1b)", () => {
  const eric = result("e", { slot: "immunity:won", people: ["Eric Example"], taps: [tap("ann", 20 * MIN, 100), tap("bo", 20 * MIN, 200)] });
  const jelly = result("j", { slot: "immunity:won", people: ["Jelly Example"], taps: [tap("cy", 20 * MIN, 300)] });
  assert.deepEqual([...L.counting([eric, jelly])], ["j"], "two said Eric, the third confirmed Jelly: Jelly");
  assert.deepEqual([...L.splits([eric, jelly])], [["immunity:won", ["e", "j"]]]);
  eric.taps.push(tap("ann", 20 * MIN, 400));
  assert.deepEqual([...L.counting([eric, jelly])], ["e"], "Ann taps Eric's side again: Eric");
  // An entry whose answers add up (got votes) has no slot: every one counts, no split.
  const a = result("a", { entry: "votes", people: ["Ann Example"], taps: [tap("ann", 0, 1)] });
  const b = result("b", { entry: "votes", people: ["Bo Example"], taps: [tap("bo", 0, 2)] });
  assert.deepEqual([...L.counting([a, b])].sort(), ["a", "b"]);
});

test("what reaches each person: their own at once, the couch's 30 s after its moment (together, at once), covered until opened, never once hidden", () => {
  const mine = result("m", { people: ["Savu Example"], taps: [tap("ann", 21 * MIN, 1)] });
  const theirs = result("t", { entry: "reward", moment: "rewardWon", people: ["Dina Example"], segment: "reward", taps: [tap("bo", 10 * MIN, 2)] });
  const viewer = (at, o = {}) => ({ userId: "ann", at, revealed: new Set(), hidden: new Set(), ...o });
  const ids = (seen) => seen.map((s) => s.id);
  assert.deepEqual(ids(L.reaching([mine, theirs], viewer(10 * MIN + 29_000), null, new Set())), [], "the couch's waits 30 s");
  assert.deepEqual(ids(L.reaching([mine, theirs], viewer(10 * MIN + 30_000), null, new Set())), ["t"]);
  assert.deepEqual(ids(L.reaching([mine, theirs], viewer(10 * MIN, { together: { people: new Set(["bo"]), since: 0 } }), null, new Set())), ["t"], "watching together: at once");
  assert.deepEqual(ids(L.reaching([mine, theirs], viewer(10 * MIN, { together: { people: new Set(["cy"]), since: 0 } }), null, new Set())), [], "someone not in your session still waits 30 s");
  assert.deepEqual(ids(L.reaching([mine, theirs], viewer(10 * MIN, { together: { people: new Set(["bo"]), since: 5 } }), null, new Set())), [], "scored before the session began: 30 s");
  const seen = L.reaching([mine, theirs], viewer(21 * MIN), null, new Set());
  assert.deepEqual(ids(seen), ["t", "m"], "yours at its moment, in episode order");
  // A friend's arrives covered: its time and who, nothing else (not even the moment).
  assert.deepEqual(seen[0], { id: "t", at: 10 * MIN, by: ["bo"], covered: true, mine: false, verdict: "open", counts: true });
  assert.deepEqual(seen[1].result.people, ["Savu Example"], "your own is never covered");
  const opened = L.reaching([theirs], viewer(21 * MIN, { revealed: new Set(["t"]) }), null, new Set())[0];
  assert.deepEqual([opened.covered, opened.result.moment], [false, "rewardWon"]);
  assert.deepEqual(L.reaching([theirs], viewer(21 * MIN, { hidden: new Set(["t"]) }), null, new Set()), [], "Hide it for me");
});

test("yours stays yours: someone agreeing ahead of your clock never takes it away, nor shows early", () => {
  const savu = result("s", { people: ["Savu Example"], taps: [tap("ann", 5 * MIN, 1), tap("bo", 5 * MIN + 20_000, 2)] });
  const viewer = (at) => ({ userId: "ann", at, revealed: new Set(), hidden: new Set() });
  const at = (v) => L.reaching([savu], v, null, new Set()).map((s) => [s.at, s.by]);
  assert.deepEqual(at(viewer(5 * MIN - 1)), [], "before your own tap: nothing (you went back)");
  assert.deepEqual(at(viewer(5 * MIN + 5_000)), [[5 * MIN, ["ann"]]], "yours at your moment; Bo's agreeing is still ahead of you");
  assert.deepEqual(at(viewer(5 * MIN + 50_000)), [[5 * MIN + 20_000, ["ann", "bo"]]], "Bo's has reached you: at the later moment, both");
  // Someone else's waits for its latest tap (B1), whoever tapped first.
  const cy = { userId: "cy", at: 5 * MIN + 30_000, revealed: new Set(), hidden: new Set() };
  assert.deepEqual(L.reaching([savu], cy, null, new Set()), [], "Cy, 5:30: Bo's tap at 5:20 hasn't reached her");
  assert.deepEqual(L.reaching([savu], { ...cy, at: 5 * MIN + 50_000 }, null, new Set()).map((s) => s.at), [5 * MIN + 20_000]);
  // One Cy had opened when Ann's alone was in: Bo agreeing later never takes it away from her.
  const opened = { ...cy, at: 5 * MIN + 40_000, revealed: new Set(["s"]) };
  assert.deepEqual(L.reaching([savu], opened, null, new Set(["s"])).map((s) => [s.at, s.by]), [[5 * MIN, ["ann"]]]);
});

test("a split only among what's reached you: an answer still ahead of your clock is no side yet; one you hid is none", () => {
  const eric = result("e", { slot: "immunity:won", people: ["Eric Example"], taps: [tap("bo", 20 * MIN, 100)] });
  const jelly = result("j", { slot: "immunity:won", people: ["Jelly Example"], taps: [tap("cy", 20 * MIN + 40_000, 300)] });
  const viewer = (at, o = {}) => ({ userId: "ann", at, revealed: new Set(), hidden: new Set(), ...o });
  const sides = (seen) => seen.map((s) => [s.id, s.counts, s.split]);
  assert.deepEqual(sides(L.reaching([eric, jelly], viewer(20 * MIN + 61_000), null, new Set())), [["e", true, undefined]], "Jelly's reaches you 9 s from now: Eric's alone, counting");
  assert.deepEqual(sides(L.reaching([eric, jelly], viewer(20 * MIN + 70_000), null, new Set())), [["e", false, ["j"]], ["j", true, ["e"]]], "now both, and Jelly's (confirmed later) counts");
  assert.deepEqual(sides(L.reaching([eric, jelly], viewer(20 * MIN + 70_000, { hidden: new Set(["j"]) }), null, new Set())), [["e", true, undefined]], "Hide Jelly's for me: Eric's counts for you");
});

test("research's results judge a draft one: agreeing reaches later viewers as research's; contradicted never reaches anyone who hadn't seen it", () => {
  const eric = result("e", { slot: "immunity:won", people: ["Eric Example"], taps: [tap("bo", 20 * MIN, 1)] });
  const broke = result("k", { entry: "broke", moment: "brokeCharacter", people: [], slot: null, taps: [tap("bo", 5 * MIN, 1)] });
  const answered = new Set(["individualImmunity"]);
  const later = { userId: "ann", at: 30 * MIN, revealed: new Set(), hidden: new Set() };
  const right = [{ kind: "event", castawayName: "Eric Example", eventType: "individualImmunity" }];
  const wrong = [{ kind: "event", castawayName: "Jelly Example", eventType: "individualImmunity" }];
  assert.equal(L.verdictOf(eric, null, answered), "open", "research not in yet");
  assert.equal(L.verdictOf(eric, right, answered), "agrees");
  assert.equal(L.verdictOf(eric, wrong, answered), "contradicts");
  assert.equal(L.verdictOf(broke, wrong, answered), "open", "a moment research doesn't answer stays the couch's");
  assert.deepEqual(L.reaching([eric], later, right, answered).map((s) => [s.id, s.verdict]), [["e", "agrees"]]);
  assert.deepEqual(L.reaching([eric], later, wrong, answered), [], "a later viewer never gets a draft research proved wrong");
  const sawIt = L.reaching([eric], later, wrong, answered, new Set(["e"]))[0];
  assert.deepEqual([sawIt.verdict, sawIt.counts], ["contradicts", false], "someone who saw it live keeps it, marked, and it stops counting");
  // A split research settled: the side it proved wrong, though confirmed last, never counts; the other side does.
  const jelly = result("j", { slot: "immunity:won", people: ["Jelly Example"], taps: [tap("cy", 20 * MIN, 0)] });
  const settled = L.reaching([eric, jelly], later, wrong, answered, new Set(["e", "j"]));
  assert.deepEqual(settled.map((s) => [s.id, s.verdict, s.counts]), [["e", "contradicts", false], ["j", "agrees", true]]);
});

// A Survivor league of two, each owning castaways and starting two of them (an active roster).
function league() {
  return StateLogic.migrateLeagueState({
    settings: { leagueTypeId: "active-roster", activeSlots: 2, benchSlots: 1, showFormat: "survivor", startEpisode: 1 },
    players: [{ id: "p1", name: "Ann", color: "#111" }, { id: "p2", name: "Bo", color: "#222" }],
    castaways: ["a", "b", "c", "d", "e"].map((id) => ({ id, name: `Cast ${id.toUpperCase()}`, ownerIds: ["a", "b", "c"].includes(id) ? ["p1"] : ["p2"], status: "active" })),
    episodes: [{ id: "ep1", number: 1, events: [], lineups: { p1: ["a", "b"], p2: ["d", "e"] }, scoringEvents: [] }],
  });
}

test("the draft standings: the engine's own scoring of a copy with the counting results, never the league itself; research's once it's in", () => {
  const s = league();
  const total = (rows, pid) => rows.find((r) => r.playerId === pid).total;
  const before = StateLogic.computeScores(s);
  const per = StateLogic.ActiveRosterLogic.pointsFor(s, "individualImmunity");
  const won = result("w", { slot: "immunity:won", people: ["Cast A"], taps: [tap("ann", 20 * MIN, 1)] });
  const wrongSide = result("x", { slot: "immunity:won", people: ["Cast D"], taps: [tap("bo", 20 * MIN, 0)] });
  const { draft, rows } = L.draftStandings(s, 1, [won, wrongSide]);
  assert.equal(draft, true);
  assert.equal(total(rows, "p1"), total(before, "p1") + per, "Cast A's immunity counts for Ann");
  assert.equal(total(rows, "p2"), total(before, "p2"), "the side that doesn't count adds nothing");
  assert.deepEqual(StateLogic.computeScores(s), before, "the league itself never moves");
  // A moment counted each time: two happenings are a count of 2, as research would report it.
  const cried = (id, at) => result(id, { entry: "cried", moment: "individualImmunity", slot: null, units: 1, people: ["Cast B"], taps: [tap("ann", at, at)] });
  const twice = L.draftStandings(s, 1, [cried("c1", 5 * MIN), cried("c2", 15 * MIN)]).rows;
  assert.equal(total(twice, "p1"), total(before, "p1") + 2 * per);
  // Once the episode has research's results, the draft is research's own.
  const done = league();
  StateLogic.addElimination(done, "ep1", "e", "Voted out", null);
  assert.equal(StateLogic.episodeHasResults(done.episodes[0]), true);
  assert.deepEqual(L.draftStandings(done, 1, [won]), { draft: false, rows: StateLogic.computeScores(done) });
});
