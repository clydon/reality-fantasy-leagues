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

test("a friend's word comes at your own moment, and settles nothing of yours till it's yours too", () => {
  const viewer = (at, o = {}) => ({ userId: "ann", at, revealed: new Set(), hidden: new Set(), told: true, ...o });
  const dina = result("t", { entry: "reward", moment: "rewardWon", people: ["Dina Example"], segment: "reward", slot: "reward:won", taps: [tap("bo", 10 * MIN, 2)] });
  assert.deepEqual(L.reaching([dina], viewer(10 * MIN + 29_000), null, new Set()), [], "not before it could have been on yours");
  const [told] = L.reaching([dina], viewer(11 * MIN), null, new Set());
  assert.deepEqual([told.covered, told.counts, told.result, told.told.people, told.by], [true, false, undefined, ["Dina Example"], ["bo"]]);
  // Me too: your own tap on it, at the moment they said.
  const [both] = L.reaching([{ ...dina, taps: [...dina.taps, tap("ann", 10 * MIN, 3)] }], viewer(11 * MIN), null, new Set());
  assert.deepEqual([both.covered, both.counts, both.told, both.result.people, both.mine], [false, true, undefined, ["Dina Example"], true]);
  // Somebody else's other answer, put in after yours, takes nothing of yours away.
  const savu = { ...dina, id: "m", people: ["Savu Example"], taps: [tap("ann", 9 * MIN, 1)] };
  const seen = L.reaching([savu, dina], viewer(11 * MIN), null, new Set());
  assert.deepEqual(seen.map((s) => [s.id, s.counts, s.split, !!s.told]), [["m", true, undefined, false], ["t", false, undefined, true]]);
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
  assert.equal(L.verdictOf(eric, wrong, answered, { early: true }), "open", "early results can't overrule a draft (2026-12-02)");
  assert.equal(L.verdictOf(eric, right, answered, { early: true }), "agrees", "but they can agree");
  assert.equal(L.verdictOf(broke, wrong, answered), "open", "a moment research doesn't answer stays the couch's");
  // Early results without the immunity winner (the user, 2026-12-02): research says nothing about it yet, so it stays the couch's.
  const early = [{ kind: "event", castawayName: "Jelly Example", eventType: "tribalCouncilAttended" }];
  assert.equal(L.verdictOf(eric, early, answered), "open", "research in, but nothing on who won immunity: open, counting");
  assert.deepEqual(L.reaching([eric], later, early, answered).map((s) => [s.id, s.verdict, s.counts]), [["e", "open", true]], "and a later viewer gets it");
  const out = result("o", { kind: "elimination", entry: "tribalCouncil", moment: "", method: "Voted Out", people: ["Eric Example"], slot: "out", taps: [tap("bo", 25 * MIN, 1)] });
  assert.equal(L.verdictOf(out, early, answered), "open", "nobody's exit in research yet: open");
  assert.equal(L.verdictOf(out, early, answered, { noExit: true }), "contradicts", "research says nobody left: wrong");
  assert.equal(L.verdictOf(out, [...early, { kind: "elimination", castawayName: "Jelly Example", method: "Voted Out" }], answered), "contradicts", "research has someone else leaving: wrong");
  const votesFor = result("v", { entry: "tribalCouncil", moment: "survivedVotes", people: ["Bo"], votes: 2, slot: "tribalCouncil:votes:Bo", taps: [tap("bo", 24 * MIN, 1)] });
  assert.equal(L.verdictOf(votesFor, early, new Set(["survivedVotes"])), "open", "no votes in research yet: open");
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
  // A finale's two immunity challenges (BACKLOG 569): one answer each time, so both winners count, and one person winning both
  // counts twice; a fix at the same time tonight is still a split, the most recently confirmed counting.
  const imm = (id, who, nth, at, by = "ann") => result(id, { slot: nth > 1 ? `immunity:won:${nth}` : "immunity:won", people: [who], taps: [tap(by, at, at)] });
  const two = L.draftStandings(s, 1, [imm("i1", "Cast A", 1, 20 * MIN), imm("i2", "Cast D", 2, 40 * MIN)]).rows;
  assert.equal(total(two, "p1"), total(before, "p1") + per, "the 1st immunity's winner");
  assert.equal(total(two, "p2"), total(before, "p2") + per, "and the 2nd's: both count");
  const both = L.draftStandings(s, 1, [imm("i1", "Cast A", 1, 20 * MIN), imm("i2", "Cast A", 2, 40 * MIN)]).rows;
  assert.equal(total(both, "p1"), total(before, "p1") + 2 * per, "one person winning both: twice");
  const fixed = L.draftStandings(s, 1, [imm("i1", "Cast A", 1, 20 * MIN), imm("i3", "Cast D", 1, 21 * MIN, "bo")]).rows;
  assert.equal(total(fixed, "p1"), total(before, "p1"), "replaced: the first no longer counts");
  assert.equal(total(fixed, "p2"), total(before, "p2") + per);
  // Once the episode has research's results, the draft is research's own.
  const done = league();
  StateLogic.addElimination(done, "ep1", "e", "Voted out", null);
  assert.equal(StateLogic.episodeHasResults(done.episodes[0]), true);
  assert.deepEqual(L.draftStandings(done, 1, [won]), { draft: false, rows: StateLogic.computeScores(done) });
});

// ---- Slice 2: the rest of Score it's entries, and research's results nobody scored ----

const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
const { entryShapes } = require("../src/lib/game/formats/rulebook-entry.js");
const SURVIVOR = BUILT_IN_BLOCKS.survivor;
const library = (id) => require(`../src/lib/game/formats/library/${id}.rulebook.json`).blocks;
const fields = (got, keys) => (got.record ? Object.fromEntries(keys.map((k) => [k, got.record[k]])) : got);
const KEYS = ["kind", "moment", "method", "onMoment", "slot", "slotByPerson", "wants"];

test("each of Score it's entries records as a result, from the show's own rulebook: a group, votes vote by vote, who then whom, a team's member, an amount, who went home", () => {
  const sv = (body) => fields(L.liveRecord(entryShapes(SURVIVOR.blocks), SURVIVOR.aliases, SURVIVOR.blocks.waysOut, body), KEYS);
  assert.deepEqual(sv({ entry: "rewardChallenge" }), { kind: "event", moment: "rewardWin", method: null, onMoment: null, slot: "rewardChallenge:rewardChallengeWon", slotByPerson: false, wants: "groupOrOne" }, "a tribe, or one person once the tribes are gone");
  assert.deepEqual(sv({ entry: "immunityChallengeGroup" }).wants, "group");
  assert.deepEqual(sv({ entry: "tribalCouncil" }), { kind: "event", moment: "survivedVotes", method: null, onMoment: null, slot: "tribalCouncil:votes", slotByPerson: true, wants: "votes" }, "a vote read: one person's count");
  assert.deepEqual(sv({ entry: "tribalCouncil", out: true }), { kind: "elimination", moment: "", method: "Voted Out", onMoment: null, slot: "tribalCouncil:out", slotByPerson: false, wants: "out" }, "one, two at one vote, or nobody (W4)");
  assert.deepEqual(sv({ entry: "fireMaking", out: true }).method, "Lost Fire-Making", "a face-off whose loser goes home");
  assert.deepEqual(sv({ entry: "quit" }).method, "Quit");
  assert.deepEqual(sv({ entry: "rewardChallenge", out: true }), { error: [400, "Nobody goes home from that"] });
  assert.deepEqual(sv({ entry: "nothingLikeIt" }), { error: [400, "That isn't something this show scores"] });
  // Big Brother's Diamond Power of Veto: who played it, then on whom.
  const bb = library("big-brother");
  assert.deepEqual(fields(L.liveRecord(entryShapes(bb), null, bb.waysOut, { entry: "diamondPowerOfVetoSavedSomeone" }), ["moment", "onMoment", "slot", "wants"]), {
    moment: "diamondPowerOfVetoSavedSomeone", onMoment: "diamondPowerOfVetoSavedByOther", slot: null, wants: "whom",
  });
  // The Amazing Race, with a Roadblock one member of each team does.
  const ar = structuredClone(library("the-amazing-race"));
  ar.segments.find((s) => s.id === "roadblock").oneMember = true;
  assert.deepEqual(fields(L.liveRecord(entryShapes(ar), null, ar.waysOut, { entry: "roadblockMember" }), ["moment", "slot", "slotByPerson", "wants"]), { moment: "roadblockMember", slot: "roadblockMember:member", slotByPerson: true, wants: "member" });
  // Below Deck's tip share: a number for one person, one answer each.
  const bd = library("below-deck");
  assert.deepEqual(fields(L.liveRecord(entryShapes(bd), null, bd.waysOut || [], { entry: "individualTipShare" }), ["slot", "slotByPerson", "wants"]), { slot: "individualTipShare:individualTipShare", slotByPerson: true, wants: "amount" });
});

test("the same result and research's word on it: a group's win, a count of votes, who then whom, a team's member", () => {
  const lagi = (id, people, o = {}) => result(id, { entry: "immunityChallengeGroup", moment: "tribeImmunity", group: "Lagi", people, slot: "g:won", taps: [tap("ann", 1, 1)], ...o });
  assert.equal(L.sameResult(lagi("a", ["A", "B"]), lagi("b", ["A", "B", "C"])), true, "a group's win is the group named, whoever its members were taken to be");
  assert.equal(L.sameResult(lagi("a", ["A"]), lagi("b", ["A"], { group: "Vula" })), false);
  const votes = (id, name, n) => result(id, { entry: "tribalCouncil", moment: "survivedVotes", people: [name], votes: n, slot: `tribalCouncil:votes:${name}`, taps: [tap("ann", 1, 1)] });
  assert.equal(L.sameResult(votes("a", "Savu", 2), votes("b", "Savu", 2)), true);
  assert.equal(L.sameResult(votes("a", "Savu", 2), votes("b", "Savu", 3)), false, "another count is another answer");
  const answered = new Set(["tribeImmunity", "survivedVotes", "saved", "savedBy"]);
  const facts = [
    { kind: "event", castawayName: "A", eventType: "tribeImmunity" },
    { kind: "event", castawayName: "D", eventType: "tribeImmunity" },
    { kind: "event", castawayName: "Savu", eventType: "survivedVotes" },
    { kind: "elimination", castawayName: "Eva", method: "Voted Out" },
    { kind: "event", castawayName: "Lee", eventType: "saved" },
    { kind: "event", castawayName: "Kim", eventType: "savedBy" },
  ];
  // D swapped onto Lagi tonight: research's groups say so, and the group's win agrees.
  const groupOf = new Map([["A", "Lagi"], ["D", "Lagi"], ["B", "Vula"]]);
  assert.equal(L.verdictOf(lagi("a", ["A", "B"]), facts, answered, { groupOf }), "agrees");
  assert.equal(L.verdictOf(lagi("v", ["B"], { group: "Vula" }), facts, answered, { groupOf }), "contradicts");
  assert.equal(L.verdictOf(votes("s", "Savu", 3), facts, answered), "agrees", "Savu got votes and stayed");
  assert.equal(L.verdictOf(votes("e", "Eva", 4), facts, answered), "agrees", "Eva got votes and went home");
  assert.equal(L.verdictOf(votes("b", "Bo", 1), facts, answered), "contradicts", "research has no votes for Bo");
  const played = (on) => result("p", { entry: "dpov", moment: "saved", onMoment: "savedBy", people: ["Lee"], on, taps: [tap("ann", 1, 1)] });
  assert.equal(L.verdictOf(played(["Kim"]), facts, answered), "agrees");
  assert.equal(L.verdictOf(played(["Ann"]), facts, answered), "contradicts");
  assert.equal(L.verdictOf(result("m", { entry: "roadblockMember", moment: "roadblockMember", people: ["Team A"], member: "Joe", taps: [tap("ann", 1, 1)] }), facts, answered), "open", "a team's member is a question's answer, not a result");
});

test("the draft from votes: whoever got votes and stayed got votes; whoever went home didn't; who then whom scores both", () => {
  const s = league();
  const total = (rows, pid) => rows.find((r) => r.playerId === pid).total;
  const per = StateLogic.ActiveRosterLogic.pointsFor(s, "survivedVotes");
  assert.ok(per > 0, "the league scores getting votes and staying");
  const v = (id, name, n) => result(id, { entry: "tribalCouncil", moment: "survivedVotes", people: [name], votes: n, slot: `tribalCouncil:votes:${name}`, taps: [tap("ann", 30 * MIN, 1)] });
  const out = result("o", { entry: "tribalCouncil", kind: "elimination", moment: "", method: "Voted Out", people: ["Cast D"], slot: "tribalCouncil:out", taps: [tap("ann", 31 * MIN, 2)] });
  const onlyOut = L.draftStandings(s, 1, [out]).rows;
  const { rows } = L.draftStandings(s, 1, [v("a", "Cast A", 2), v("d", "Cast D", 3), out]);
  assert.equal(total(rows, "p1"), total(onlyOut, "p1") + per, "Cast A got votes and stayed");
  assert.equal(total(rows, "p2"), total(onlyOut, "p2"), "Cast D went home: no 'got votes and stayed'");
  assert.deepEqual(L.factsOf(result("m", { moment: "roadblockMember", people: ["Team A"], member: "Joe" }), 1, false), [], "a team's member scores nothing");
  assert.deepEqual(L.factsOf(result("p", { moment: "saved", onMoment: "savedBy", people: ["Lee"], on: ["Kim"] }), 1, false).map((f) => [f.castaway_name, f.event_type]), [["Lee", "saved"], ["Kim", "savedBy"]]);
});

test("research's results nobody scored: one a moment, at the end of its segment's time (30 s on), else the episode's end; covered until opened", () => {
  const placeOf = L.placesOf(entryShapes(SURVIVOR.blocks), SURVIVOR.aliases, SURVIVOR.blocks.waysOut);
  const END = 60 * MIN;
  const facts = [
    { kind: "event", castawayName: "Savu", eventType: "individualImmunity" },
    { kind: "event", castawayName: "Bo", eventType: "zeroVotesSafe" },
    { kind: "event", castawayName: "Ann", eventType: "zeroVotesSafe" },
    { kind: "event", castawayName: "Cy", eventType: "survivedVotes" },
    { kind: "elimination", castawayName: "Eva", method: "Voted Out" },
    { kind: "elimination", castawayName: "Fay", method: "Quit" },
    { kind: "event", castawayName: "Gus", eventType: "notOneScoreItAsks" },
  ];
  assert.deepEqual(placeOf(facts[0]), { entry: "immunityChallenge", segment: "immunityChallenge" });
  assert.deepEqual(placeOf(facts[4]), { entry: "tribalCouncil", segment: "tribalCouncil" });
  assert.deepEqual(placeOf(facts[5]), { entry: "quit", segment: null });
  assert.equal(placeOf(facts[6]), undefined);
  // The couch scored Savu's immunity (20:00) and Cy's votes (40:00): research's agree, so those aren't items.
  const savu = result("s", { entry: "immunityChallenge", moment: "individualImmunity", people: ["Savu"], segment: "immunityChallenge", slot: "i:won", taps: [tap("ann", 20 * MIN, 1)] });
  const cy = result("c", { entry: "tribalCouncil", moment: "survivedVotes", people: ["Cy"], votes: 2, segment: "tribalCouncil", slot: "t:votes:Cy", taps: [tap("bo", 40 * MIN, 2)] });
  const answered = new Set(["individualImmunity", "zeroVotesSafe", "survivedVotes"]);
  const items = L.researchItems(facts, [savu, cy], placeOf, END, answered);
  assert.deepEqual(items.map((i) => [i.key, i.people, i.segment, i.at]), [
    ["elimination:Voted Out", ["Eva"], "tribalCouncil", 40 * MIN + 30_000],
    ["event:zeroVotesSafe", ["Ann", "Bo"], "tribalCouncil", 40 * MIN + 30_000],
    ["elimination:Quit", ["Fay"], null, END],
  ]);
  // A couch result research proved wrong gives nothing: its facts come as research's.
  const wrong = result("w", { entry: "immunityChallenge", moment: "individualImmunity", people: ["Bo"], segment: "immunityChallenge", slot: "i:won", taps: [tap("ann", 20 * MIN, 1)] });
  assert.deepEqual(L.researchItems(facts, [wrong], placeOf, END, answered)[0].key, "event:individualImmunity");
  // As they reach a viewer: at their time, covered until opened, never once hidden.
  const withIds = items.map((i) => ({ ...i, id: `rs_${i.key}` }));
  const viewer = (at, o = {}) => ({ at, revealed: new Set(), hidden: new Set(), ...o });
  assert.deepEqual(L.researchReaching(withIds, viewer(40 * MIN + 29_999)), []);
  const seen = L.researchReaching(withIds, viewer(40 * MIN + 30_000, { revealed: new Set(["rs_event:zeroVotesSafe"]) }));
  assert.deepEqual(seen.map((s) => [s.id, s.covered, s.research, s.verdict, s.counts]), [["rs_elimination:Voted Out", true, true, "agrees", true], ["rs_event:zeroVotesSafe", false, true, "agrees", true]]);
  assert.equal(seen[0].result, undefined, "covered: nothing of what it is");
  assert.deepEqual(seen[1].result.people, ["Ann", "Bo"]);
  assert.deepEqual(L.researchReaching(withIds, viewer(END, { hidden: new Set(["rs_elimination:Quit"]) })).map((s) => s.id), ["rs_elimination:Voted Out", "rs_event:zeroVotesSafe"]);
});
