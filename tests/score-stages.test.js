// Score it by stage's rules (docs/PLAN-watch-along-split.md W4): the stages from a show's own rulebook, and the spoiler rules the
// main session asked to be proved by checks, not only shots (.session-loop/notes.md, 2026-12-04 3:40 PM): no stage shows a time,
// a tick or a cover count until you've seen it; only marks up to your moment count and a later mark stays hidden (the double
// vote-out at two votes); one result per reveal in the order they happened, a double at one vote both at once; nobody out said as
// such; a vote-out answered once a vote (no split between the first and the second). The rules: src/lib/game/score-stages.ts
// (the screens') and src/lib/game/live-results.ts stageKnown (the server's stage read). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const L = jiti("../src/lib/game/live-results.ts");
const S = jiti("../src/lib/game/score-stages.ts");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
const { entryShapes } = require("../src/lib/game/formats/rulebook-entry.js");
const SURVIVOR = BUILT_IN_BLOCKS.survivor;
const library = (id) => require(`../src/lib/game/formats/library/${id}.rulebook.json`).blocks;

const MIN = 60_000;
const shapes = entryShapes(SURVIVOR.blocks);
const src = (o = {}) => ({ shapes, groups: [{ name: "Savu" }, { name: "Toka" }], phases: ["tribes"], ...o });

test("the stages come from the show's own rulebook, named as a person says them; a vote that sends someone home is Vote out", () => {
  const stages = S.stagesOf(src());
  assert.deepEqual(stages.map((s) => s.name), ["Reward", "Immunity", "Vote out"], "fire-making is the finale's, so not a stage tonight");
  assert.deepEqual(stages.map((s) => s.outcome?.key), ["rewardChallenge", "immunityChallengeGroup", "tribalCouncil"], "with tribes, Immunity is a tribe's win");
  assert.equal(S.stagesOf(src({ groups: [] }))[1].outcome.key, "immunityChallenge", "merged: each person's");
  assert.deepEqual(stages[0].extras.map((e) => e.key), ["chosenForReward"]);
  assert.deepEqual(stages[1].extras.map((e) => e.key), ["satOut"], "the tribe's win and each person's are one question, not an extra");
  // Big Brother names its own vote: it keeps it.
  const bb = S.stagesOf({ shapes: entryShapes(library("big-brother")), groups: [] });
  assert.ok(bb.some((s) => s.name === "Eviction Vote"));
  assert.ok(bb.some((s) => s.name === "Head of Household"));
  // Other moments: every kind every time, the ways out last.
  const other = S.otherMoments(src(), stages, new Set(["medicallyEvacuated", "quit"]));
  assert.deepEqual(other.slice(-2).map((e) => e.key), ["medicallyEvacuated", "quit"]);
  assert.ok(other.some((e) => e.key === "chosenForReward") && other.some((e) => e.key === "advantagesGot"));
});

test("a stage shows a time only once you've seen it, and next never skips a stage for a covered result", () => {
  const stages = S.stagesOf(src());
  const seen = (segment, at, o = {}) => ({ id: `${segment}${at}`, at, covered: false, mine: false, verdict: "open", result: { entry: o.entry ?? segment, segment, kind: "event", people: [], slot: null, ...o.result } });
  const covered = { id: "c", at: 31 * MIN, covered: true, mine: false, verdict: "open" };
  const results = [seen("rewardChallenge", 18 * MIN), covered];
  assert.deepEqual(S.stageMark(stages[0], results), { at: 18 * MIN });
  assert.equal(S.stageMark(stages[1], results), null, "someone marked Immunity, but you haven't seen it: no tick, no time");
  assert.equal(S.nextStage(stages, results).name, "Immunity", "a cover names nothing, so it never moves next on");
  assert.equal(S.stageMark(stages[1], [{ ...seen("immunityChallenge", 31 * MIN), verdict: "contradicts" }]), null, "never one proved wrong");
  // The slider's marks are only what you've seen, up to where you started.
  assert.deepEqual(S.landmarks(stages, [...results, seen("immunityChallenge", 31 * MIN)], 41 * MIN).map((m) => m.name), ["Reward", "Immunity"]);
  assert.deepEqual(S.landmarks(stages, results, 10 * MIN), []);
});

// ---- stageKnown: what the stage's sheet shows ----

const tap = (userId, at, confirmedAt = at) => ({ userId, at, mode: "stream", confirmedAt });
const tribal = SURVIVOR.blocks.segments ? entryShapes(SURVIVOR.blocks).segments.find((s) => s.id === "tribalCouncil").entries[0] : null;
const VOTE = L.outcomeOf(tribal, SURVIVOR.aliases, SURVIVOR.blocks.waysOut);
const out = (id, people, vote, taps) => ({ id, entry: "tribalCouncil", kind: "elimination", moment: "", method: VOTE.method, people, segment: "tribalCouncil", slot: L.outSlot("tribalCouncil", vote), units: null, taps });
const viewer = (at, o = {}) => ({ userId: "me", at, together: null, revealed: new Set(), hidden: new Set(), ...o });
const known = (results, v, research = null, ctx = {}) => L.stageKnown({ outcome: VOTE, results, viewer: v, research, answered: new Set(), ctx, researchId: (k) => `rs:${k}` });

test("the vote's outcome: who went home, in the season's words", () => {
  assert.deepEqual(VOTE, { entry: "tribalCouncil", kind: "elimination", moment: null, method: "Voted Out", byVote: true, per: 1 });
});

test("only marks up to your moment count: Joanna's second vote-out, marked at 47:00, stays hidden at 41:40", () => {
  const kristin = out("k", ["Kristin"], 1, [tap("joanna", 41 * MIN)]);
  const jelly = out("j", ["Jelly"], 2, [tap("joanna", 47 * MIN)]);
  const at = (ms, o) => known([kristin, jelly], viewer(ms, o));
  assert.equal(at(41 * MIN).next, null, "Joanna's mark reaches you 30 s on, as every mark does");
  const first = at(41 * MIN + 40_000);
  assert.equal(first.vote, 1);
  assert.equal(first.next.id, "k");
  assert.equal(first.next.covered, true);
  assert.equal(first.next.result, undefined, "covered: nothing about it, not how many");
  // Held: it shows; That's it makes it yours, and the next vote has nothing known yet at 41:40.
  assert.deepEqual(at(41 * MIN + 40_000, { revealed: new Set(["k"]) }).next.result.people, ["Kristin"]);
  kristin.taps.push(tap("me", 41 * MIN + 40_000));
  const after = at(41 * MIN + 40_000);
  assert.equal(after.vote, 2);
  assert.equal(after.next, null, "Jelly's at 47:00 is ahead of you: hidden");
  // Research has both: Jelly's is still hidden, since Joanna's later mark times it.
  const research = [{ kind: "elimination", castawayName: "Kristin", method: "Voted Out" }, { kind: "elimination", castawayName: "Jelly", method: "Voted Out" }];
  assert.equal(known([kristin, jelly], viewer(41 * MIN + 40_000), research).next, null, "research's result a later mark gives waits for that mark");
  const later = known([kristin, jelly], viewer(47 * MIN + 31_000), research);
  assert.equal(later.vote, 2);
  assert.equal(later.next.id, "j");
  assert.equal(later.next.covered, true);
});

test("one result per reveal, in research's order, when nobody has timed them; a double at one vote is one result with both", () => {
  const research = [{ kind: "elimination", castawayName: "Kristin", method: "Voted Out" }, { kind: "elimination", castawayName: "Jelly", method: "Voted Out" }];
  const first = known([], viewer(41 * MIN), research);
  assert.equal(first.next.research, true);
  assert.equal(first.next.covered, true);
  assert.equal(first.next.result, undefined);
  assert.deepEqual(known([], viewer(41 * MIN, { revealed: new Set([first.next.id]) }), research).next.result.people, ["Kristin"], "only the first");
  // Marked (That's it): research's next is the second vote's.
  const mine = out("m", ["Kristin"], 1, [tap("me", 41 * MIN)]);
  const second = known([mine], viewer(41 * MIN + 5000), research);
  assert.equal(second.vote, 2);
  assert.notEqual(second.next.id, first.next.id);
  // Not quite, both at once: one result with two people answers the first vote and gives both of research's.
  const both = out("b", ["Jelly", "Kristin"], 1, [tap("me", 41 * MIN)]);
  assert.equal(known([both], viewer(42 * MIN), research).next, null);
  // Someone on the couch scored the double: one cover, both tags once held.
  const theirs = out("d", ["Jelly", "Kristin"], 1, [tap("joanna", 40 * MIN)]);
  const seen = known([theirs], viewer(41 * MIN, { revealed: new Set(["d"]) }));
  assert.deepEqual(seen.next.result.people, ["Jelly", "Kristin"]);
  // Never more votes from research than it has people out.
  assert.equal(known([out("n", [], 1, [tap("me", 41 * MIN)])], viewer(42 * MIN), [research[0]]).next, null, "you said nobody at the one vote research has");
});

test("nobody out: research's night with no exit, and the couch's Nobody went home, said as such", () => {
  const night = known([], viewer(41 * MIN, { revealed: new Set(["rs:stage:elimination:Voted Out:"]) }), [], { noExit: true });
  assert.equal(night.next.research, true);
  assert.deepEqual(night.next.result.people, [], "nobody");
  const nobody = out("n", [], 1, [tap("joanna", 40 * MIN)]);
  assert.equal(known([nobody], viewer(41 * MIN), [], { noExit: true }).next.id, "n", "the couch's, not research's again");
  // Judged: right on a night research says nobody left; wrong once research has someone voted out.
  assert.equal(L.verdictOf(nobody, [], new Set(), { noExit: true }), "agrees");
  assert.equal(L.verdictOf(nobody, [{ kind: "elimination", castawayName: "Kristin", method: "Voted Out" }], new Set()), "contradicts");
  assert.equal(L.verdictOf(nobody, [{ kind: "event", castawayName: "Kristin", eventType: "idolFound" }], new Set()), "open", "research without the vote yet says nothing");
  // In the draft: a Nobody confirmed later than Kristin's answer is the one that counts at that vote, and scores nothing.
  const kristin = out("k", ["Kristin"], 1, [tap("joanna", 40 * MIN, 1)]);
  const said = out("x", [], 1, [tap("me", 41 * MIN, 2)]);
  assert.deepEqual([...L.counting([kristin, said])], ["x"]);
  assert.deepEqual(L.factsOf(said, 6, false), []);
});

test("a stage with one answer is done once you've answered it; a hidden one is never offered", () => {
  const reward = L.outcomeOf(entryShapes(SURVIVOR.blocks).segments[0].entries[0], SURVIVOR.aliases, SURVIVOR.blocks.waysOut);
  assert.deepEqual(reward, { entry: "rewardChallenge", kind: "event", moment: "rewardWin", method: null, byVote: false, per: 0 });
  const savu = { id: "s", entry: "rewardChallenge", kind: "event", moment: "rewardWin", method: null, people: ["A", "B"], group: "Savu", segment: "rewardChallenge", slot: "rewardChallenge:rewardChallengeWon", units: null, taps: [tap("joanna", 18 * MIN)] };
  const k = (results, v) => L.stageKnown({ outcome: reward, results, viewer: v, research: null, answered: new Set(), researchId: (x) => x });
  assert.equal(k([savu], viewer(19 * MIN)).next.id, "s");
  assert.equal(k([savu], viewer(19 * MIN, { hidden: new Set(["s"]) })).next, null);
  savu.taps.push(tap("me", 19 * MIN));
  assert.deepEqual(k([savu], viewer(19 * MIN)), { vote: 2, done: true, next: null }, "answered: done, and another would be the 2nd tonight");
});

// ---- Two of one stage in an episode, and a mistake fixed (BACKLOG 569: the finale's two immunity challenges) ----

const IMM = { entry: "immunityChallenge", kind: "event", moment: "individualImmunity", method: null, byVote: false, per: 1 };
const won = (id, people, nth, taps) => ({ id, entry: "immunityChallenge", kind: "event", moment: "individualImmunity", method: null, people, segment: "immunityChallenge", slot: L.momentSlot("immunityChallenge", "immunityChallengeWon", nth), units: null, taps });
const imm = (results, v, research = null) => L.stageKnown({ outcome: IMM, results, viewer: v, research, answered: new Set(["individualImmunity"]), researchId: (x) => `rs:${x}`, timeOf: () => null });

test("a one-answer moment holds one answer each time it happens tonight, as the vote does: Immunity 1 and Immunity 2", () => {
  const sv = (body) => L.liveRecord(shapes, SURVIVOR.aliases, SURVIVOR.blocks.waysOut, body);
  const first = sv({ entry: "immunityChallenge", moment: "immunityChallengeWon" }).record;
  assert.equal(first.slot, "immunityChallenge:immunityChallengeWon", "the first keeps the slot it always had");
  assert.equal(sv({ entry: "immunityChallenge", moment: "immunityChallengeWon", nth: 2 }).record.slot, "immunityChallenge:immunityChallengeWon:2");
  assert.equal(sv({ entry: "immunityChallenge", moment: "immunityChallengeWon", nth: 0 }).error[0], 400);
  assert.equal(sv({ entry: "advantagesGot", moment: "advantagesGot", nth: 2 }).record.slot, null, "a moment whose answers add up has no slot, whatever nth says");
  assert.equal(L.nthOfSlot("immunityChallenge:immunityChallengeWon:2"), 2);
  assert.equal(L.nthOfSlot("immunityChallenge:immunityChallengeWon"), 1);
  assert.equal(L.nthOfSlot("tribalCouncil:out:3"), 3);
  const a = won("a", ["Kristin"], 1, [tap("joanna", 20 * MIN, 1)]);
  const b = won("b", ["Jelly"], 2, [tap("joanna", 40 * MIN, 2)]);
  assert.equal(L.splits([a, b]).size, 0, "two immunities, two answers: no split");
  assert.equal(L.counting([a, b]).size, 2, "both count");
  // A fix is the same time tonight: a split, and the most recently confirmed counts (community scoring's rule).
  const fix = won("f", ["Ori"], 1, [tap("me", 21 * MIN, 3)]);
  assert.deepEqual([...L.splits([a, fix]).values()], [["a", "f"]]);
  assert.deepEqual([...L.counting([a, fix])], ["f"]);
});

test("the stage read: answered once, done with the 2nd next; someone's 2nd reaches you as the 2nd; research's two one at a time", () => {
  const mine = won("m", ["Kristin"], 1, [tap("me", 20 * MIN)]);
  assert.deepEqual(imm([mine], viewer(30 * MIN)), { vote: 2, done: true, next: null });
  const theirs = won("t", ["Jelly"], 2, [tap("joanna", 40 * MIN)]);
  assert.deepEqual(imm([mine, theirs], viewer(30 * MIN)), { vote: 2, done: true, next: null }, "Joanna's 2nd at 40:00 is ahead of you");
  const at41 = imm([mine, theirs], viewer(41 * MIN));
  assert.equal(at41.vote, 2);
  assert.equal(at41.next.id, "t");
  assert.equal(at41.next.covered, true);
  // Research has the night's two winners: the first, then (once you've said it) the second; never a third.
  const research = [{ kind: "event", castawayName: "Kristin", eventType: "individualImmunity" }, { kind: "event", castawayName: "Jelly", eventType: "individualImmunity" }];
  const r1 = imm([], viewer(30 * MIN, { revealed: new Set(["rs:stage:event:individualImmunity:Kristin"]) }), research);
  assert.deepEqual(r1.next.result.people, ["Kristin"], "one winner a time, in research's order");
  assert.equal(r1.next.result.slot, "immunityChallenge:individualImmunity");
  const r2 = imm([mine], viewer(30 * MIN, { revealed: new Set(["rs:stage:event:individualImmunity:Jelly"]) }), research);
  assert.equal(r2.vote, 2);
  assert.deepEqual(r2.next.result.people, ["Jelly"]);
  assert.equal(r2.next.result.slot, "immunityChallenge:individualImmunity:2", "That's it saves it as the 2nd");
  const both = won("j", ["Jelly"], 2, [tap("me", 41 * MIN)]);
  assert.deepEqual(imm([mine, both], viewer(42 * MIN), research), { vote: 3, done: true, next: null }, "never more than research has");
});

test("add or fix: once a stage has one tonight, both are offered; Another leads only where the show's finales have had two", () => {
  const stages = S.stagesOf(src({ groups: [], phases: ["merged"] }));
  const immunity = stages.find((s) => s.name === "Immunity");
  assert.equal(S.addOrFix(immunity, []), null, "nothing seen: the first, no question");
  const riley = { id: "r", at: 20 * MIN, by: ["riley"], names: ["Riley"], covered: false, mine: false, counts: true, verdict: "open", result: { entry: "immunityChallenge", kind: "event", moment: "individualImmunity", people: ["Cristian"], segment: immunity.id, slot: "immunityChallenge:immunityChallengeWon" } };
  const got = S.addOrFix(immunity, [riley]);
  assert.equal(got.next, 2);
  assert.equal(got.whose, "Riley", "Replace Riley's Cristian");
  assert.equal(got.another, "Another immunity");
  assert.equal(got.tonight, "2nd tonight");
  assert.equal(got.lead, null, "equal choices when nothing says which");
  assert.equal(S.addOrFix(immunity, [riley], ["immunityChallenge"]).lead, "add", "a finale this show has had two of: Another leads");
  assert.equal(S.addOrFix(immunity, [{ ...riley, covered: true }]), null, "a covered one is never said to be there");
  assert.equal(S.addOrFix(immunity, [{ ...riley, mine: true }]).whose, null, "yours: Replace Cristian");
  const vote = stages.find((s) => s.name === "Vote out");
  const out = { ...riley, result: { entry: "tribalCouncil", kind: "elimination", moment: "", method: "Voted Out", people: ["Kristin"], segment: vote.id, slot: "tribalCouncil:out" } };
  assert.equal(S.addOrFix(vote, [out]).another, "Another vote");
  assert.equal(S.ordinal(3), "3rd");
  assert.equal(S.ordinal(11), "11th");
});

test("who went home is one answer a vote: the second vote's isn't a split with the first's, and two can go at one", () => {
  const sv = (body) => L.liveRecord(shapes, SURVIVOR.aliases, SURVIVOR.blocks.waysOut, body);
  assert.equal(sv({ entry: "tribalCouncil", out: true }).record.slot, "tribalCouncil:out", "the first vote keeps the slot it always had");
  assert.equal(sv({ entry: "tribalCouncil", out: true, vote: 2 }).record.slot, "tribalCouncil:out:2");
  assert.equal(sv({ entry: "tribalCouncil", out: true }).record.wants, "out");
  assert.deepEqual(sv({ entry: "tribalCouncil", out: true, vote: 0 }).error[0], 400);
  assert.equal(sv({ entry: "fireMaking", out: true }).record.wants, "one", "a face-off sends one home");
  assert.equal(L.voteOfSlot("tribalCouncil:out:2"), 2);
  assert.equal(L.voteOfSlot("tribalCouncil:out"), 1);
  assert.equal(L.voteOfSlot("rewardChallenge:rewardChallengeWon"), null);
  const a = out("a", ["Kristin"], 1, [tap("joanna", 41 * MIN, 1)]);
  const b = out("b", ["Jelly"], 2, [tap("joanna", 47 * MIN, 2)]);
  assert.equal(L.splits([a, b]).size, 0, "two votes, two answers");
  assert.equal(L.counting([a, b]).size, 2, "both count in the draft");
  assert.equal(L.sameResult({ ...a, slot: "tribalCouncil:out" }, { ...a, slot: "tribalCouncil:out:2" }), false, "Kristin at the second vote isn't Kristin at the first");
});

// ---- Covered until you say (W5) ----

test("the chat is held from the earliest covered result that has reached you, whoever timed it; a revealed one holds nothing", () => {
  const r = (at, covered) => ({ at, covered });
  assert.equal(S.heldFrom([r(31 * MIN, true), r(18 * MIN, false)], 31 * MIN + 40_000), 31 * MIN);
  assert.equal(S.heldFrom([r(31 * MIN, true), r(35 * MIN, true)], 40 * MIN), 31 * MIN, "the earliest holds everything after it");
  assert.equal(S.heldFrom([r(31 * MIN, true)], 30 * MIN), null, "one past your moment hasn't reached you: nothing held for it");
  assert.equal(S.heldFrom([r(31 * MIN, false)], 40 * MIN), null);
});

test("Heads up: only when a covered result is far earlier than its part usually comes on this show", () => {
  assert.equal(S.usualOf([31 * MIN]), null, "one earlier episode isn't a usual time");
  assert.equal(S.usualOf([30 * MIN, 32 * MIN, 31 * MIN]), 31 * MIN);
  assert.equal(S.usualOf([30 * MIN, 32 * MIN]), 31 * MIN);
  assert.equal(S.headsUp(2 * MIN, 31 * MIN), true, "Immunity at 2:00 when it usually ends around 31:00");
  assert.equal(S.headsUp(29 * MIN, 31 * MIN), false, "near the usual time: no heads up");
  assert.equal(S.headsUp(MIN, 4 * MIN), false, "under 5 minutes apart is never far");
  assert.equal(S.headsUp(2 * MIN, null), false, "nothing to go on");
});

// ---- Marks for everyone behind, across couches (W6) ----
// A mark from outside your couch times research's result for you: only its time crosses (a tap's person is blank by then: the
// server's markResults never reads who), and only once research's results are in (before, a couch's draft is its own).

const THEIRS = (id, people, vote, ...ats) => out(id, people, vote, ats.map((at) => tap("", at)));
const VOTED = (name) => ({ kind: "elimination", castawayName: name, method: "Voted Out" });
const IMMUNITY = L.outcomeOf(entryShapes(SURVIVOR.blocks).segments.find((s) => s.id === "immunityChallenge").entries[0], SURVIVOR.aliases, SURVIVOR.blocks.waysOut);

test("a mark's time across couches is the middle of them, the later of two: one stray mark, early or late, never moves it", () => {
  assert.equal(L.markedAt([]), null);
  assert.equal(L.markedAt([31 * MIN]), 31 * MIN);
  assert.equal(L.markedAt([33 * MIN, 31 * MIN]), 33 * MIN, "two wait for both, as two agreeing taps do (B1)");
  assert.equal(L.markedAt([2 * MIN, 31 * MIN, 33 * MIN]), 31 * MIN, "a stray early mark can't bring it forward");
  assert.equal(L.markedAt([31 * MIN, 33 * MIN, 59 * MIN]), 33 * MIN, "nor a stray late one hold it back");
});

test("only a time crosses: a mark times research's result where research agrees, never where it's contradicted or taken back", () => {
  const research = [VOTED("Kristin")];
  const time = (marks) => L.markTimes(marks, research, new Set())(research[0]);
  assert.equal(time([THEIRS("a", ["Kristin"], 1, 41 * MIN, 41 * MIN + 20_000)]), 41 * MIN + 20_000, "a mark's moment is its latest tap (B1)");
  assert.equal(time([THEIRS("w", ["Ana", "Kristin"], 1, 30 * MIN)]), null, "research proves the double wrong: its time doesn't cross either");
  const gone = THEIRS("g", ["Kristin"], 1, 30 * MIN);
  gone.taps[0].takenBack = true;
  assert.equal(time([gone]), null, "taken back: no mark");
  assert.equal(time([THEIRS("j", ["Jelly"], 1, 30 * MIN)]), null, "a mark of someone else times nothing of Kristin's");
  assert.equal(time([THEIRS("a", ["Kristin"], 1, 41 * MIN), THEIRS("b", ["Kristin"], 1, 43 * MIN), THEIRS("c", ["Kristin"], 1, 5 * MIN)]), 41 * MIN, "three couches: the middle");
});

test("research's results someone outside the couch marked: one a mark, at the mark, reaching you 30 s on, covered and naming nothing", () => {
  const placeOf = L.placesOf(entryShapes(SURVIVOR.blocks), SURVIVOR.aliases, SURVIVOR.blocks.waysOut);
  const END = 60 * MIN;
  const research = [VOTED("Jelly"), VOTED("Kristin"), { kind: "elimination", castawayName: "Eva", method: "Quit" }];
  const marks = [THEIRS("k", ["Kristin"], 1, 27 * MIN + 41_000), THEIRS("j", ["Jelly"], 2, 41 * MIN)];
  const timeOf = L.markTimes(marks, research, new Set());
  const items = L.researchItems(research, [], placeOf, END, new Set(), {}, timeOf);
  assert.deepEqual(items.map((i) => [i.people, i.at, i.reaches, !!i.marked]), [
    [["Kristin"], 27 * MIN + 41_000, 28 * MIN + 11_000, true],
    [["Jelly"], 41 * MIN, 41 * MIN + 30_000, true],
    [["Eva"], END, END, false],
  ], "two votes, two results, in the order they were marked; nobody marked Eva's quit: the episode's end, as before");
  assert.equal(items[0].key, L.stageKey(VOTE, ["Kristin"]), "keyed as the stage read's: seeing it in one is seeing it in the other");
  // Two at one vote, marked as one: one result with both.
  const double = L.researchItems(research.slice(0, 2), [], placeOf, END, new Set(), {}, L.markTimes([THEIRS("d", ["Jelly", "Kristin"], 1, 27 * MIN)], research, new Set()));
  assert.deepEqual(double.map((i) => i.people), [["Jelly", "Kristin"]]);
  // As they reach you: covered, naming nothing, "marked" (by someone), never before the mark has reached you.
  const withIds = items.map((i) => ({ ...i, id: `rs_${i.key}` }));
  const v = (at, o = {}) => ({ at, revealed: new Set(), hidden: new Set(), ...o });
  assert.deepEqual(L.researchReaching(withIds, v(28 * MIN + 10_999)), [], "Kristin's mark hasn't reached you yet");
  const first = L.researchReaching(withIds, v(28 * MIN + 11_000));
  assert.deepEqual(first.map((s) => [s.at, s.covered, s.marked, s.by.length, s.result]), [[27 * MIN + 41_000, true, true, 0, undefined]], "one result, covered: not who, not what, not how many");
  assert.equal(L.researchReaching(withIds, v(40 * MIN)).length, 1, "Jelly's, marked at 41:00, stays hidden at 40:00");
  // Your couch's own mark of it wins, even a later one: it's the couch's (with its names), and later is never a spoiler.
  const ours = out("o", ["Kristin"], 1, [tap("joanna", 45 * MIN)]);
  assert.deepEqual(L.researchItems(research, [ours], placeOf, END, new Set(), {}, timeOf).map((i) => i.people), [["Jelly"], ["Eva"]]);
});

test("one you'd opened stays open when later marks split or join it (BACKLOG 355); one you hadn't stays covered", () => {
  const placeOf = L.placesOf(entryShapes(SURVIVOR.blocks), SURVIVOR.aliases, SURVIVOR.blocks.waysOut);
  const END = 60 * MIN;
  const research = [VOTED("Danny"), VOTED("Kristin"), { kind: "elimination", castawayName: "Eva", method: "Quit" }];
  const idOf = (k) => `rs_${k}`;
  const ids = (marks) => L.researchItems(research, [], placeOf, END, new Set(), {}, L.markTimes(marks, research, new Set())).map((i) => ({ ...i, id: idOf(i.key) }));
  const opened = (revealed, items) => {
    const was = L.researchMarked(new Set(revealed), research, idOf);
    return items.filter((i) => was(i.id, i.kind, i.kind === "event" ? i.moment : i.method, i.people)).map((i) => i.people.join(","));
  };
  // Untimed at the episode's end: "Voted Out: Danny, Kristin", opened. Then another couch marks Danny at 27:41.
  const before = ids([]).filter((i) => i.method === "Voted Out");
  assert.deepEqual(before.map((i) => i.people), [["Danny", "Kristin"]]);
  const after = ids([THEIRS("d", ["Danny"], 1, 27 * MIN + 41_000)]);
  assert.deepEqual(after.map((i) => i.people), [["Danny"], ["Eva"], ["Kristin"]], "Danny's is a result of its own now");
  assert.deepEqual(opened([before[0].id], after), ["Danny", "Kristin"], "both still open: you'd seen them; Eva's quit, never opened, stays covered");
  // Marks first give two people one time, then later ones split them.
  const joined = ids([THEIRS("d", ["Danny", "Kristin"], 1, 27 * MIN)]);
  assert.deepEqual(joined[0].people, ["Danny", "Kristin"]);
  const split = ids([THEIRS("d", ["Danny", "Kristin"], 1, 27 * MIN), THEIRS("k", ["Kristin"], 2, 41 * MIN), THEIRS("k2", ["Kristin"], 2, 41 * MIN)]);
  assert.deepEqual(split.map((i) => i.people), [["Danny"], ["Kristin"], ["Eva"]], "Kristin's at 41:00, Eva's quit untimed at the end");
  assert.deepEqual(opened([joined[0].id], split), ["Danny", "Kristin"]);
  // Opened one alone: only that person's stays open when they join.
  assert.deepEqual(opened([split[0].id], joined), [], "Danny, Kristin names Kristin, whom you hadn't opened: covered");
  assert.deepEqual(opened([split[0].id, split[1].id], joined), ["Danny,Kristin"], "both opened apart: open together");
  // Hidden works the same way, and nothing marked marks nothing.
  assert.deepEqual(opened([], after), []);
  // The stage read: Danny's own, once marked, is open there too.
  const k = (revealed, marks) => L.stageKnown({ outcome: VOTE, results: [], viewer: viewer(END, { revealed: new Set(revealed) }), research: research.slice(0, 2), answered: new Set(), researchId: idOf, timeOf: L.markTimes(marks, research, new Set()) });
  assert.equal(k([], [THEIRS("d", ["Danny"], 1, 27 * MIN + 41_000)]).next.covered, true);
  const stage = k([before[0].id], [THEIRS("d", ["Danny"], 1, 27 * MIN + 41_000)]).next;
  assert.deepEqual([stage.covered, stage.result.people], [false, ["Danny"]], "opened in the poll, open on the stage");
});

test("Score it by stage with marks from other couches: a later one stays hidden, one per reveal in the marks' order, a double at one vote both", () => {
  const research = [VOTED("Jelly"), VOTED("Kristin")]; // research's order has Jelly first; the marks say Kristin went first
  const marks = [THEIRS("k", ["Kristin"], 1, 27 * MIN + 41_000), THEIRS("j", ["Jelly"], 2, 41 * MIN)];
  const timeOf = L.markTimes(marks, research, new Set());
  const k = (results, v, t = timeOf, r = research) => L.stageKnown({ outcome: VOTE, results, viewer: v, research: r, answered: new Set(), researchId: (x) => `rs:${x}`, timeOf: t });
  assert.equal(k([], viewer(28 * MIN)).next, null, "27:41's mark reaches you at 28:11, as anyone's does; nothing before");
  const first = k([], viewer(28 * MIN + 20_000));
  assert.deepEqual([first.vote, first.next.research, first.next.covered, first.next.marked, first.next.at, first.next.result], [1, true, true, true, 27 * MIN + 41_000, undefined]);
  assert.equal(first.next.id, `rs:${L.stageKey(VOTE, ["Kristin"])}`, "Kristin first, as the marks have it");
  assert.deepEqual(k([], viewer(28 * MIN + 20_000, { revealed: new Set([first.next.id]) })).next.result.people, ["Kristin"], "only the first");
  // That's it: yours at 28:20. The second vote's mark is at 41:00, ahead of you: hidden.
  const mine = out("m", ["Kristin"], 1, [tap("me", 28 * MIN + 20_000)]);
  const second = k([mine], viewer(30 * MIN));
  assert.deepEqual([second.vote, second.next], [2, null], "the double vote-out at two votes: the later mark stays hidden");
  assert.equal(k([mine], viewer(41 * MIN + 30_000)).next.id, `rs:${L.stageKey(VOTE, ["Jelly"])}`);
  // Two at one vote, marked as one: one cover, both once held.
  const both = L.markTimes([THEIRS("d", ["Jelly", "Kristin"], 1, 27 * MIN)], research, new Set());
  const d = k([], viewer(28 * MIN), both);
  assert.equal(d.next.result, undefined, "covered: never how many");
  assert.deepEqual(k([], viewer(28 * MIN, { revealed: new Set([d.next.id]) }), both).next.result.people, ["Jelly", "Kristin"]);
  // Nobody timed one: research's order, yours to time at any moment, as before.
  const order = [VOTED("Kristin"), VOTED("Jelly")];
  const u = k([], viewer(30 * MIN), L.markTimes([THEIRS("j", ["Jelly"], 2, 41 * MIN)], order, new Set()), order);
  assert.deepEqual([u.next.id, u.next.at, !!u.next.marked], [`rs:${L.stageKey(VOTE, ["Kristin"])}`, null, false]);
  // A stage of one answer: Immunity someone marked at 31:05 shows from 31:35, marked.
  const savu = [{ kind: "event", castawayName: "Savu", eventType: "individualImmunity" }];
  const answered = new Set(["individualImmunity"]);
  const theirs = { id: "i", entry: "immunityChallenge", kind: "event", moment: "individualImmunity", method: null, people: ["Savu"], segment: "immunityChallenge", slot: "x", units: null, taps: [tap("", 31 * MIN + 5000)] };
  const im = (at) => L.stageKnown({ outcome: IMMUNITY, results: [], viewer: viewer(at), research: savu, answered, researchId: (x) => x, timeOf: L.markTimes([theirs], savu, answered) });
  assert.equal(im(31 * MIN + 30_000).next, null);
  assert.deepEqual([im(31 * MIN + 35_000).next.at, im(31 * MIN + 35_000).next.marked], [31 * MIN + 5000, true]);
});

test("a result another couch timed moves nothing while covered: no stage tick, next stays, the chat holds from its moment", () => {
  const stages = S.stagesOf(src({ groups: [] }));
  const covered = { id: "rs_x", at: 31 * MIN + 5000, covered: true, mine: false, verdict: "agrees", research: true, marked: true, counts: true };
  assert.equal(S.stageMark(stages[1], [covered]), null, "no ✓, no time");
  assert.equal(S.nextStage(stages, [covered]).name, "Reward", "next doesn't move on for it");
  assert.equal(S.heldFrom([covered], 31 * MIN + 35_000), 31 * MIN + 5000, "everything after it is held, whoever's mark timed it");
  // Held: it says itself like any other, at the mark's time.
  const held = { ...covered, covered: false, result: { entry: "immunityChallenge", kind: "event", moment: "individualImmunity", method: null, people: ["Savu"], segment: "immunityChallenge", units: null, slot: null } };
  assert.deepEqual(S.stageMark(stages[1], [held]), { at: 31 * MIN + 5000 });
});
