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
  assert.deepEqual(VOTE, { entry: "tribalCouncil", kind: "elimination", moment: null, method: "Voted Out", byVote: true });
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
  assert.deepEqual(reward, { entry: "rewardChallenge", kind: "event", moment: "rewardWin", method: null, byVote: false });
  const savu = { id: "s", entry: "rewardChallenge", kind: "event", moment: "rewardWin", method: null, people: ["A", "B"], group: "Savu", segment: "rewardChallenge", slot: "rewardChallenge:rewardChallengeWon", units: null, taps: [tap("joanna", 18 * MIN)] };
  const k = (results, v) => L.stageKnown({ outcome: reward, results, viewer: v, research: null, answered: new Set(), researchId: (x) => x });
  assert.equal(k([savu], viewer(19 * MIN)).next.id, "s");
  assert.equal(k([savu], viewer(19 * MIN, { hidden: new Set(["s"]) })).next, null);
  savu.taps.push(tap("me", 19 * MIN));
  assert.deepEqual(k([savu], viewer(19 * MIN)), { vote: 1, done: true, next: null });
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
