// Show calls' rules (src/lib/game/show-calls.ts; docs/PLAN-show-calls.md step 1; the design: docs/design-round/night-game-journey.md):
// what's offered at a point from the rulebook, the stage and what's been scored (never a fixed list); which occurrence a call means
// (a Traitors murder asked after the opening one is the next); open on each person's own clock; decided the moment it's scored, the
// earlier occurrence never settling it, corrected by research; carry-over only for someone leaving; the night's tally. No database.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const C = jiti("../src/lib/game/show-calls.ts");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
const SAMPLES = require("./fixtures/rulebook-samples.js");

const blocksOf = (b) => (b && b.blocks) || b;
const SURVIVOR = blocksOf(BUILT_IN_BLOCKS.survivor);
const TRAITORS = blocksOf(BUILT_IN_BLOCKS.traitors);
const MIN = 60_000;
const ids = (offers) => offers.map((o) => o.id);
const offers = (blocks, more = {}) => C.callOffers({ blocks, episode: 6, groups: [], scored: [], ...more });

test("what's offered follows the stage: tribes before the merge, people after, fire-making only in the finale", () => {
  const pre = offers(SURVIVOR, { groups: ["Dina", "Toka", "Savu"] });
  const immunity = pre.find((o) => o.id === "wins:immunityChallenge");
  assert.equal(immunity.answers, "groups");
  assert.deepEqual(immunity.options, ["Dina", "Toka", "Savu"]);
  assert.deepEqual(immunity.moments, ["immunityChallengeGroupWon"]);
  assert.ok(!ids(pre).includes("wins:fireMaking"), "fire-making is the finale's");
  const merged = offers(SURVIVOR, { groups: ["Merged"] });
  const after = merged.find((o) => o.id === "wins:immunityChallenge");
  assert.equal(after.answers, "people");
  assert.deepEqual(after.moments, ["immunityChallengeWon"]);
  const finale = offers(SURVIVOR, { episode: 13, lastEpisode: 13, groups: ["Merged"] });
  assert.ok(ids(finale).includes("wins:fireMaking"));
  assert.equal(offers(SURVIVOR).find((o) => o.id === "leaves:tribalCouncil").question, "Who's voted out?");
  assert.equal(ids(pre).at(-1), "own", "your own question always last");
});

test("your point: a winner already scored isn't offered again; someone leaving is offered as the next one", () => {
  const scored = [{ segment: "rewardChallenge", kind: "event", moment: "rewardChallengeGroupWon" }];
  const now = offers(SURVIVOR, { groups: ["Dina", "Toka", "Savu"], scored });
  assert.ok(!ids(now).includes("wins:rewardChallenge"));
  assert.equal(now[0].id, "wins:immunityChallenge", "the next segment leads For now");
  // The Traitors: the episode opened with a murder, scored at your point.
  const t = offers(TRAITORS, { scored: [{ segment: null, kind: "elimination", moment: "", method: "murdered" }] });
  const murder = t.find((o) => o.id === "leaves:murder");
  assert.equal(murder.question, "Who's murdered next?");
  assert.equal(murder.next, true);
  assert.equal(t.find((o) => o.id === "leaves:roundTable").question, "Who's banished?", "both ways out say banished");
  assert.ok(!ids(t).some((id) => id.startsWith("wins:")), "a mission records no winner");
  assert.ok(!ids(t).includes("anyone:wonAsTraitor"), "a season's-end moment isn't an any-time question");
});

test("every kind of show: only what its rulebook has, your own question where there's nothing to call", () => {
  assert.deepEqual(ids(offers(blocksOf(SAMPLES.snl))), ["own"]);
  assert.deepEqual(ids(offers(blocksOf(SAMPLES.formula1))), ["wins:qualifying", "wins:sprint", "wins:race", "own"]);
  assert.equal(offers(blocksOf(SAMPLES.formula1)).find((o) => o.id === "wins:race").question, "Who wins the race?");
  assert.ok(ids(offers(blocksOf(SAMPLES.dancing))).includes("leaves:viewersVoting"));
});

test("the anchor: the occurrence after the maker's point, its place in the episode for research", () => {
  const scored = [{ segment: null, kind: "elimination", moment: "", method: "murdered" }];
  const ask = offers(TRAITORS, { scored }).find((o) => o.id === "leaves:murder");
  const a = C.anchorOf(ask, scored, 31 * MIN + 10_000);
  assert.deepEqual(a, { segment: "murder", moments: [], ways: ["murdered"], nth: 2, afterMs: 31 * MIN + 10_000 });
  assert.equal(C.anchorOf(ask, [], 5 * MIN).nth, 1);
});

test("open on each person's own clock: not yet, open for its span, closed; before starting without the live view", () => {
  const call = { madeAtMs: 22 * MIN, spanMs: 2 * MIN };
  assert.equal(C.openFor(call, { atMs: 21 * MIN, started: true }), "notYet");
  assert.equal(C.openFor(call, { atMs: 23 * MIN, started: true }), "open");
  assert.equal(C.openFor(call, { atMs: 24 * MIN, started: true }), "closed");
  assert.equal(C.openFor(call, { atMs: null, started: false }), "open", "answer before you start");
  assert.equal(C.openFor(call, { atMs: null, started: true }), "closed");
  assert.equal(C.openFor({ ...call, ended: true }, { atMs: 23 * MIN, started: true }), "closed");
  assert.equal(C.closesAtMs(call), 24 * MIN);
});

// A community result as live-results.ts reads it, with one tap at `at` confirmed at `conf`.
const result = (id, o) => ({ id, entry: "x", kind: "event", moment: "", method: null, people: [], segment: null, slot: null, taps: [{ userId: "u", at: o.at, mode: "stream", confirmedAt: o.conf ?? o.at }], ...o });

test("decided the moment it's scored; an earlier occurrence never settles it; research corrects it", () => {
  const scored = [{ segment: null, kind: "elimination", moment: "", method: "murdered" }];
  const ask = offers(TRAITORS, { scored }).find((o) => o.id === "leaves:murder");
  const call = { id: "c1", ask, anchor: C.anchorOf(ask, scored, 31 * MIN), madeAtMs: 31 * MIN, spanMs: 2 * MIN };
  const opening = result("r0", { kind: "elimination", method: "murdered", people: ["Abby Lee"], slot: "murder", at: 2 * MIN });
  assert.equal(C.decisionOf(call, [opening]).answer, null, "the opening murder isn't this call's");
  const next = result("r1", { kind: "elimination", method: "murdered", people: ["Kim"], slot: "murder2", at: 58 * MIN });
  const d = C.decisionOf(call, [opening, next]);
  assert.deepEqual([d.answer, d.source, d.atMs], ["Kim", "score", 58 * MIN]);
  // Research says Shane: it changes, saying what it was.
  const fixed = C.decisionOf(call, [opening, next], { answer: "Shane" });
  assert.deepEqual([fixed.answer, fixed.source, fixed.corrected], ["Shane", "research", { was: "Kim" }]);
  assert.equal(C.decisionOf(call, [opening, next], { answer: "Kim" }).corrected, null, "research agreeing says nothing more");
  assert.equal(C.decisionOf(call, [opening, next], { unsure: true }).answer, "Kim", "research that can't tell changes nothing");
  // Early (before the final run), research only confirms (2026-12-02): it never overrules the couch or says it wasn't shown.
  assert.deepEqual([C.decisionOf(call, [opening, next], { answer: "Shane" }, [], true).answer, C.decisionOf(call, [opening, next], { answer: "Shane" }, [], true).corrected], ["Kim", null]);
  assert.deepEqual([C.decisionOf(call, [opening], { answer: "Shane" }, [], true).answer, C.decisionOf(call, [opening], { answer: "Shane" }, [], true).source], ["Shane", "research"], "early, it decides what nobody scored");
  assert.equal(C.decisionOf(call, [opening], { notShown: true }, [], true).notShown, false, "early, 'not shown' waits for the final run");
  // Nobody scored it and research says it wasn't shown: undecided, ready to carry.
  const shown = C.decisionOf(call, [opening], { notShown: true });
  assert.deepEqual([shown.answer, shown.notShown], [null, true]);
  assert.equal(C.carries(call), true);
});

test("scored from the call itself counts first; two answers standing: the most recently confirmed (Which is right?)", () => {
  const ask = offers(SURVIVOR, { groups: ["Dina", "Toka", "Savu"] }).find((o) => o.id === "wins:rewardChallenge");
  const call = { id: "c2", ask, anchor: C.anchorOf(ask, [], 22 * MIN), madeAtMs: 22 * MIN, spanMs: 2 * MIN };
  const won = (id, group, at, conf, more = {}) => result(id, { moment: ask.moments[0], segment: "rewardChallenge", group, slot: "rewardChallenge", at, conf, ...more });
  const a = won("a", "Savu", 29 * MIN, 1);
  const b = won("b", "Toka", 29 * MIN + 30_000, 2);
  const d = C.decisionOf(call, [a, b]);
  assert.deepEqual([d.answer, d.split], ["Toka", true]);
  const linked = won("c", "Savu", 30 * MIN, 0, { callId: "c2" });
  assert.equal(C.decisionOf(call, [a, b, linked]).answer, "Savu", "the call's own shortcut is the answer for it");
  assert.equal(C.carries(call), false, "a winner can't carry");
  // An anyone call: any matching result is Yes.
  const idol = offers(SURVIVOR).find((o) => o.id === "anyone:advantagesPlayed");
  const icall = { id: "c3", ask: idol, anchor: C.anchorOf(idol, [], 10 * MIN), madeAtMs: 10 * MIN, spanMs: MIN };
  assert.equal(C.decisionOf(icall, [result("i", { moment: "advantagesPlayed", people: ["Ann"], at: 40 * MIN })]).answer, "Yes");
  assert.equal(C.decisionOf(icall, [], { answer: "No" }).answer, "No");
});

test("your own question: what the couch said, the most recent confirmed; the tally counts right calls", () => {
  const own = offers(SURVIVOR).find((o) => o.id === "own");
  const call = { id: "c4", ask: { ...own, question: "Does Jeff say dig deep?" }, anchor: C.anchorOf(own, [], 0), madeAtMs: 0, spanMs: MIN };
  const d = C.decisionOf(call, [], null, [{ userId: "riley", answer: "Yes", confirmedAt: 1, atMs: 50 * MIN }, { userId: "you", answer: "No", confirmedAt: 2, atMs: 51 * MIN }]);
  assert.deepEqual([d.answer, d.source, d.split], ["No", "couch", true]);
  const t = C.tally(
    [{ id: "c4", decision: d }, { id: "c5", decision: { answer: "Savu" } }],
    [{ callId: "c4", userId: "riley", answer: "Yes" }, { callId: "c4", userId: "you", answer: "No" }, { callId: "c5", userId: "you", answer: "Savu" }, { callId: "c5", userId: "riley", answer: "Savu", takenBack: true }]
  );
  assert.deepEqual(t, [{ userId: "you", points: 2 }, { userId: "riley", points: 0 }]);
});

test("the season's own ids: a call's moments and ways out are the ones its results are scored under", () => {
  const aliases = { events: { immunityChallengeGroupWon: "tribeImmunity" }, exits: { votedOut: "Voted Out" } };
  const o = offers(SURVIVOR, { groups: ["Dina", "Toka"], aliases });
  assert.deepEqual(o.find((x) => x.id === "wins:immunityChallenge").moments, ["tribeImmunity"]);
  assert.deepEqual(o.find((x) => x.id === "leaves:tribalCouncil").ways, ["Voted Out"]);
  const scored = [{ segment: null, kind: "elimination", moment: "", method: "Voted Out" }];
  assert.equal(offers(SURVIVOR, { groups: ["Dina", "Toka"], aliases, scored }).find((x) => x.id === "leaves:tribalCouncil").question, "Who's voted out next?");
});

test("an over/under on a vote: only where the cast votes; the couch says, research checks it", () => {
  const o = offers(SURVIVOR, { groups: ["Dina", "Toka"] }).find((x) => x.id === "ou:tribalCouncil");
  assert.equal(o.question, "Votes against whoever's voted out: over or under 2.5?");
  assert.deepEqual(o.options, ["Under 2.5", "Over 2.5"]);
  assert.ok(!offers(blocksOf(SAMPLES.formula1)).some((x) => x.form === "ou"), "no vote, no over/under");
  const call = { id: "c9", ask: o, anchor: C.anchorOf(o, [], 30 * MIN), madeAtMs: 30 * MIN, spanMs: 2 * MIN };
  const said = C.decisionOf(call, [], null, [{ userId: "a", answer: "Over 2.5", confirmedAt: 1, atMs: 45 * MIN }]);
  assert.deepEqual([said.answer, said.source], ["Over 2.5", "couch"]);
  assert.deepEqual(C.decisionOf(call, [], { answer: "Under 2.5" }, [{ userId: "a", answer: "Over 2.5", confirmedAt: 1, atMs: 45 * MIN }]).corrected, { was: "Over 2.5" });
  assert.equal(C.carries(call), false);
});

test("a team's name with a colour in it draws that colour; its buttons drop the word every team shares", () => {
  const { colourInName } = require("../src/lib/game/group-colour.js");
  assert.equal(colourInName("Blue Team"), "#4a86d8");
  assert.equal(colourInName("Team Gray"), colourInName("Grey"));
  assert.equal(colourInName("The Reds"), colourInName("red"));
  assert.equal(colourInName("Blue Gold"), colourInName("blue"));
  assert.equal(colourInName("Shredders"), null);
  assert.equal(colourInName("Kele"), null);
  assert.deepEqual([...C.shortGroupNames(["Blue Team", "Gray Team", "Orange Team"]).values()], ["Blue", "Gray", "Orange"]);
  assert.deepEqual([...C.shortGroupNames(["Team Blue", "Team Red"]).values()], ["Blue", "Red"]);
  // Nothing shared, a name left empty, or one name alone: unchanged.
  assert.deepEqual([...C.shortGroupNames(["Kele", "Vatu"]).values()], ["Kele", "Vatu"]);
  assert.deepEqual([...C.shortGroupNames(["Team", "Team Blue"]).values()], ["Team", "Team Blue"]);
  assert.deepEqual([...C.shortGroupNames(["Blue Team"]).values()], ["Blue Team"]);
});

test("a group made with a colour in its name takes that colour; any other the palette's next", () => {
  const StateLogic = require("../src/lib/game/state-logic.js");
  const state = { tribes: [], castaways: [] };
  const blue = StateLogic.applyCastImport(state, { tribes: [{ name: "Blue Team" }, { name: "Kele" }], castaways: [] });
  assert.deepEqual(blue.tribes, ["Blue Team", "Kele"]);
  assert.equal(state.tribes[0].color, "#4a86d8");
  assert.equal(state.tribes[1].color, "#d9704a");
});
