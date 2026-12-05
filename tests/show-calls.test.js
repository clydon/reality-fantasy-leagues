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
  assert.deepEqual(ids(offers(blocksOf(SAMPLES.formula1))), ["wins:qualifying", "wins:sprint", "wins:race", "who:beatTeammate", "ou:beatTeammate", "h2h:score:placesGained", "own"]);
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
  assert.ok(!offers(blocksOf(SAMPLES.formula1)).some((x) => x.form === "ou" && !x.count), "no vote, no over/under on one");
  assert.ok(!offers(blocksOf(SAMPLES.dancing)).some((x) => x.form === "ou" && !x.count), "the viewers' vote isn't the cast's: no count of votes against");
  assert.ok(!offers(TRAITORS).some((x) => x.id === "ou:murder"), "the Traitors' murder is their secret vote: not counted");
  const call = { id: "c9", ask: o, anchor: C.anchorOf(o, [], 30 * MIN), madeAtMs: 30 * MIN, spanMs: 2 * MIN };
  const said = C.decisionOf(call, [], null, [{ userId: "a", answer: "Over 2.5", confirmedAt: 1, atMs: 45 * MIN }]);
  assert.deepEqual([said.answer, said.source], ["Over 2.5", "couch"]);
  assert.deepEqual(C.decisionOf(call, [], { answer: "Under 2.5" }, [{ userId: "a", answer: "Over 2.5", confirmedAt: 1, atMs: 45 * MIN }]).corrected, { was: "Over 2.5" });
  assert.equal(C.decisionOf(call, [], { count: 2 }).answer, "Under 2.5", "research's count against this call's own line");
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

// ---------- BACKLOG 335: many more calls, every one from the rulebook ----------
const LIB = require("../src/lib/game/formats/library/index.js").LIBRARY;
const BB = blocksOf(LIB["big-brother"]);
const CHALLENGE = blocksOf(BUILT_IN_BLOCKS.challenge);
const ask = (blocks, id, more = {}) => offers(blocks, more).find((o) => o.id === id);
const callOf = (a, id, at, more = {}) => ({ id, ask: a, anchor: C.anchorOf(a, more.scored ?? [], at), madeAtMs: at, spanMs: 2 * MIN });
const END = { atMs: 43 * MIN, reached: true };

test("an over/under on anything the rulebook counts in an episode, not only votes; only where it's counted", () => {
  const idols = ask(SURVIVOR, "ou:advantagesPlayed", { groups: ["Dina", "Toka"] });
  assert.equal(idols.question, "How many play an idol or advantage tonight?");
  assert.deepEqual([idols.line, idols.options, idols.count.of, idols.count.eachTime], [0.5, ["Under 0.5", "Over 0.5"], "moment", false]);
  // Two can leave a Traitors episode (the murder and the Round Table): how many go home; Survivor's Tribal alone can't.
  assert.equal(ask(TRAITORS, "ou:out").question, "How many go home tonight?");
  assert.equal(ask(TRAITORS, "ou:out").line, 1.5);
  assert.ok(!ask(SURVIVOR, "ou:out"), "one vote a night: no count of who goes home");
  assert.ok(ask(SURVIVOR, "ou:out", { episode: 13, lastEpisode: 13, groups: ["Merged"] }), "the finale's Tribal and fire-making: two can");
  // A moment counted each time, in the rulebook's words; a talk show's tallies; a segment already scored at your point isn't offered.
  assert.equal(ask(blocksOf(SAMPLES.belowDeck), "ou:criesOnCamera").question, "Cries on camera: how many times tonight?");
  assert.ok(ask(blocksOf(LIB["saturday-night-live"]), "ou:hostBreaksCharacter"), "a talk show's moments counted each time");
  assert.ok(!ask(SURVIVOR, "ou:chosenForReward", { scored: [{ segment: "rewardChallenge", kind: "event", moment: "rewardChallengeGroupWon" }] }));
  assert.ok(!offers(TRAITORS).some((o) => /wonAsTraitor|fooledToTheEnd/.test(o.id)), "a season's end is never tonight's count");
});

test("the line: the season's usual number to the half, always above what's been counted at your point", () => {
  assert.equal(C.lineFor(0, 1.3, 0.5), 1.5);
  assert.equal(C.lineFor(0, null, 0.5), 0.5);
  assert.equal(C.lineFor(2, 0.4, 0.5), 2.5);
  const played = [{ segment: null, kind: "event", moment: "advantagesPlayed", people: ["Ann"] }, { segment: null, kind: "event", moment: "advantagesPlayed", people: ["Bo", "Cy"] }];
  const o = ask(SURVIVOR, "ou:advantagesPlayed", { scored: played, usual: { moments: { advantagesPlayed: 0.8 } } });
  assert.deepEqual([o.count.sofar, o.count.usual, o.line], [3, 0.8, 3.5]);
  const out = ask(TRAITORS, "ou:out", { scored: [{ segment: null, kind: "elimination", moment: "", method: "murdered", people: ["Kim"], slot: "murder:out" }], usual: { out: 2.2 } });
  assert.deepEqual([out.count.sofar, out.line], [1, 2.5]);
});

test("an over/under on a count: Over the moment it passes the line, Under at the episode's end, research's count corrects it", () => {
  const o = { ...ask(SURVIVOR, "ou:advantagesPlayed"), line: 1.5, options: C.ouOptions(1.5) };
  const call = callOf(o, "ou1", 20 * MIN);
  const idol = (id, people, at) => result(id, { moment: "advantagesPlayed", people, at });
  assert.equal(C.decisionOf(call, [idol("a", ["Ann"], 30 * MIN)]).answer, null, "one isn't over 1.5, and the episode isn't over");
  const over = C.decisionOf(call, [idol("a", ["Ann"], 30 * MIN), idol("b", ["Bo"], 38 * MIN)]);
  assert.deepEqual([over.answer, over.source, over.atMs], ["Over 1.5", "score", 38 * MIN]);
  const under = C.decisionOf(call, [idol("a", ["Ann"], 30 * MIN)], null, [], false, { end: END });
  assert.deepEqual([under.answer, under.atMs], ["Under 1.5", 43 * MIN]);
  assert.equal(C.decisionOf(call, [], null, [], false, { end: { ...END, reached: false } }).answer, null, "Under waits for your clock to reach the end");
  const fixed = C.decisionOf(call, [idol("a", ["Ann"], 30 * MIN)], { count: 3 }, [], false, { end: END });
  assert.deepEqual([fixed.answer, fixed.corrected], ["Over 1.5", { was: "Under 1.5" }]);
  assert.equal(C.decisionOf(call, [idol("a", ["Ann"], 30 * MIN)], { count: 3 }, [], true, { end: END }).answer, "Under 1.5", "early research never overrules");
  assert.equal(C.decisionOf(call, [], { count: 0 }).answer, "Under 1.5", "nobody scored it: research decides");
  // People leaving, by any way out (the slot's latest answer).
  const t = { ...ask(TRAITORS, "ou:out"), line: 1.5, options: C.ouOptions(1.5) };
  const gone = (id, method, people, at) => result(id, { kind: "elimination", method, people, slot: `${method}:out`, at });
  assert.equal(C.decisionOf(callOf(t, "ou2", 5 * MIN), [gone("m", "murdered", ["Kim"], 2 * MIN), gone("b", "banishedAsFaithful", ["Lee"], 50 * MIN)]).answer, "Over 1.5");
});

test("who does a moment at a segment: from the rulebook's own words, anchored, several can be right", () => {
  assert.equal(ask(BB, "who:nominationCeremonyPicked").question, "Who's picked at the Nomination Ceremony?");
  assert.equal(ask(CHALLENGE, "who:elimination").question, "Who goes into the Elimination?");
  assert.equal(ask(TRAITORS, "who:consideredForMurder").question, "Who's considered for murder and survives?");
  assert.equal(ask(SURVIVOR, "who:chosenForReward").question, "Who's chosen to join a reward?");
  assert.ok(!offers(TRAITORS).some((o) => o.form === "who" && /^Who as /.test(o.question)), "a role's condition isn't a who question");
  assert.ok(!ask(SURVIVOR, "who:fireMaking"), "fire-making's two only in the finale");
  assert.equal(ask(SURVIVOR, "who:fireMaking", { episode: 13, lastEpisode: 13, groups: ["Merged"] }).question, "Who goes into the Fire-making?");
  // Decided at the first scored; everyone scored up to your clock is right.
  const picked = ask(BB, "who:nominationCeremonyPicked");
  const call = callOf(picked, "w1", 10 * MIN);
  const noms = result("n", { moment: "nominationCeremonyPicked", segment: "nominationCeremony", people: ["Ann", "Bo", "Cy"], at: 20 * MIN });
  const d = C.decisionOf(call, [noms]);
  assert.deepEqual([d.answers, d.atMs], [["Ann", "Bo", "Cy"], 20 * MIN]);
  // The Elimination's two: whoever wins it and whoever goes home from it.
  const into = callOf(ask(CHALLENGE, "who:elimination"), "w2", 10 * MIN);
  const won = result("w", { moment: "eliminationWon", segment: "elimination", people: ["Ann"], at: 40 * MIN });
  const lost = result("l", { kind: "elimination", method: "eliminated", segment: "elimination", people: ["Bo"], slot: "elimination:out", at: 40 * MIN + 20_000 });
  assert.deepEqual(C.decisionOf(into, [won, lost]).answers, ["Ann", "Bo"]);
  assert.deepEqual(C.decisionOf(into, [won, lost], null, [], false, { upTo: 40 * MIN }).answers, ["Ann"], "never a name scored past your clock");
  const fixed = C.decisionOf(into, [won, lost], { answers: ["Ann", "Cy"] });
  assert.deepEqual([fixed.answers, fixed.corrected], [["Ann", "Cy"], { was: "Ann, Bo" }]);
  assert.equal(C.decisionOf(into, [won, lost], { answers: ["Bo", "Ann"] }).corrected, null, "the same two, either order");
  assert.deepEqual(
    C.tally([{ id: "w2", decision: C.decisionOf(into, [won, lost]) }], [{ callId: "w2", userId: "a", answer: "Bo" }, { callId: "w2", userId: "b", answer: "Cy" }]),
    [{ userId: "a", points: 1 }, { userId: "b", points: 0 }]
  );
});

test("head to head only where the format makes it mean something: two leaving, a vote of the cast, a count or a score for two", () => {
  assert.ok(ask(TRAITORS, "h2h:lasts"), "the murder and the Round Table");
  assert.ok(!ask(SURVIVOR, "h2h:lasts"), "one Tribal: nobody lasts longer than anyone");
  assert.ok(!ask(CHALLENGE, "h2h:lasts"));
  assert.equal(ask(SURVIVOR, "h2h:votes:tribalCouncil").question, "Who gets more votes at the Tribal Council?");
  assert.ok(!offers(CHALLENGE).some((o) => o.form === "h2h"), "a head to head elimination, no votes, nothing counted for two: none");
  assert.ok(!offers(blocksOf(SAMPLES.snl)).some((o) => o.form === "h2h"));
  assert.ok(ask(blocksOf(SAMPLES.belowDeck), "h2h:more:criesOnCamera"));
  assert.equal(ask(blocksOf(SAMPLES.dancing), "h2h:score:judgesScoringPerPoint").question, "Judges' scores: who's higher tonight?");
  for (const o of offers(TRAITORS).filter((x) => x.form === "h2h")) assert.equal(o.answers, "two");
});

test("head to head, decided: the first of the two to leave loses; more votes once it's said who's out; a count at the end", () => {
  const two = (o, id, at = 10 * MIN) => callOf({ ...o, options: ["Kim", "Lee"] }, id, at);
  const lasts = two(ask(TRAITORS, "h2h:lasts"), "h1");
  const gone = (id, method, people, at) => result(id, { kind: "elimination", method, people, slot: `${method}:out`, at });
  const left = C.decisionOf(lasts, [gone("a", "murdered", ["Lee"], 30 * MIN)]);
  assert.deepEqual([left.answer, left.atMs], ["Kim", 30 * MIN]);
  assert.equal(C.decisionOf(lasts, [gone("x", "murdered", ["Zed"], 30 * MIN)]).answer, null, "someone else leaving decides nothing");
  const even = C.decisionOf(lasts, [], null, [], false, { end: END });
  assert.deepEqual([even.answer, even.answers], [C.EVEN, []], "both stayed: Even, no points");
  assert.equal(C.decisionOf(lasts, [gone("a", "murdered", ["Kim"], 2 * MIN)]).answer, null, "a leaving before the call isn't it");
  const votes = two(ask(TRAITORS, "h2h:votes:roundTable"), "h2");
  const read = (id, p, n, at) => result(id, { moment: "roundTableSurvivedVotes", segment: "roundTable", people: [p], votes: n, slot: `roundTable:votes:${p}`, at });
  const reads = [read("k", "Kim", 3, 40 * MIN), read("l", "Lee", 5, 41 * MIN)];
  assert.equal(C.decisionOf(votes, reads).answer, null, "the votes are still being read");
  const out = gone("o", "banishedAsFaithful", ["Lee"], 42 * MIN);
  assert.deepEqual([C.decisionOf(votes, [...reads, out]).answer, C.decisionOf(votes, [...reads, out]).atMs], ["Lee", 42 * MIN]);
  assert.equal(C.decisionOf(votes, [...reads, out], { answer: "Kim" }).corrected.was, "Lee");
  const cries = two(ask(blocksOf(SAMPLES.belowDeck), "h2h:more:criesOnCamera"), "h3");
  const cry = (id, p, at) => result(id, { moment: "criesOnCamera", people: [p], units: 1, at });
  const tears = [cry("1", "Kim", 12 * MIN), cry("2", "Kim", 20 * MIN), cry("3", "Lee", 25 * MIN)];
  assert.equal(C.decisionOf(cries, tears).answer, null, "more can come before the end");
  assert.equal(C.decisionOf(cries, tears, null, [], false, { end: END }).answer, "Kim");
  assert.equal(C.decisionOf(cries, tears, { answer: C.EVEN }, [], false, { end: END }).answer, C.EVEN, "research says level: Even");
});
