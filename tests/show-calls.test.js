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
  assert.deepEqual(ids(offers(blocksOf(SAMPLES.formula1))), ["wins:qualifying", "wins:sprint", "wins:race", "who:beatTeammate", "h2h:score:placesGained", "own"]);
  assert.deepEqual(ids(offers(blocksOf(SAMPLES.formula1), { usual: { moments: { beatTeammate: 6 } } })), ["wins:qualifying", "wins:sprint", "wins:race", "who:beatTeammate", "ou:beatTeammate", "h2h:score:placesGained", "own"]);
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

test("what happened can be said once it's closed; ended early, from where it was made, and nobody answers it after", () => {
  const call = { madeAtMs: 22 * MIN, spanMs: 2 * MIN };
  assert.equal(C.sayFromMs(call), 24 * MIN);
  const ended = { ...call, ended: true };
  assert.equal(C.sayFromMs(ended), 22 * MIN);
  for (const atMs of [null, 21 * MIN, 22 * MIN, 23 * MIN, 30 * MIN]) for (const started of [true, false]) assert.equal(C.openFor(ended, { atMs, started }), "closed");
});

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

// A season where everything counted happens about twice an episode (research's results), so rule 1's line clears 1.5.
const OFTEN = (blocks) => ({ moments: Object.fromEntries(require("../src/lib/game/formats/rulebook-moments.js").momentsFor(blocks).map((m) => [m.id, 2])), out: 2 });

test("an over/under on anything the rulebook counts in an episode, not only votes; only where it's counted", () => {
  const idols = ask(SURVIVOR, "ou:advantagesPlayed", { groups: ["Dina", "Toka"], usual: { moments: { advantagesPlayed: 2.3 } } });
  assert.equal(idols.question, "How many play an idol or advantage tonight?");
  assert.deepEqual([idols.line, idols.options, idols.count.of, idols.count.eachTime], [2.5, ["Under 2.5", "Over 2.5"], "moment", false]);
  // Two can leave a Traitors episode (the murder and the Round Table): how many go home; Survivor's Tribal alone can't.
  assert.equal(ask(TRAITORS, "ou:out").question, "How many go home tonight?");
  assert.equal(ask(TRAITORS, "ou:out").line, 1.5);
  assert.ok(!ask(SURVIVOR, "ou:out"), "one vote a night: no count of who goes home");
  assert.ok(ask(SURVIVOR, "ou:out", { episode: 13, lastEpisode: 13, groups: ["Merged"] }), "the finale's Tribal and fire-making: two can");
  // A moment counted each time, in the rulebook's words; a talk show's tallies; a segment already scored at your point isn't offered.
  assert.equal(ask(BB, "ou:formedAlliance", { usual: OFTEN(BB) }).question, "Formed an alliance: how many times tonight?");
  const SNL = blocksOf(LIB["saturday-night-live"]);
  assert.ok(ask(SNL, "ou:surpriseCameo", { usual: OFTEN(SNL) }), "a talk show's moments counted each time");
  assert.ok(!ask(SURVIVOR, "ou:chosenForReward", { usual: OFTEN(SURVIVOR), scored: [{ segment: "rewardChallenge", kind: "event", moment: "rewardChallengeGroupWon" }] }));
  assert.ok(!offers(TRAITORS, { usual: OFTEN(TRAITORS) }).some((o) => /wonAsTraitor|fooledToTheEnd/.test(o.id)), "a season's end is never tonight's count");
});

test("the line: the season's usual number to the half, always above what's been counted at your point", () => {
  assert.equal(C.lineFor(0, 1.3, 0.5), 1.5);
  assert.equal(C.lineFor(0, null, 0.5), 0.5);
  assert.equal(C.lineFor(2, 0.4, 0.5), 2.5);
  const played = [{ segment: null, kind: "event", moment: "advantagesPlayed", people: ["Ann"] }, { segment: null, kind: "event", moment: "advantagesPlayed", people: ["Bo", "Cy"] }];
  const o = ask(SURVIVOR, "ou:advantagesPlayed", { scored: played, usual: { moments: { advantagesPlayed: 1.2 } } });
  assert.deepEqual([o.count.sofar, o.count.usual, o.line], [3, 1.2, 3.5]);
  const out = ask(TRAITORS, "ou:out", { scored: [{ segment: null, kind: "elimination", moment: "", method: "murdered", people: ["Kim"], slot: "murder:out" }], usual: { out: 2.2 } });
  assert.deepEqual([out.count.sofar, out.line], [1, 2.5]);
});

test("an over/under on a count: Over the moment it passes the line, Under at the episode's end, research's count corrects it", () => {
  const o = { ...ask(SURVIVOR, "ou:advantagesPlayed", { usual: { moments: { advantagesPlayed: 1.2 } } }), line: 1.5, options: C.ouOptions(1.5) };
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
  assert.equal(ask(BB, "who:nominationCeremonyPicked").question, "Who's at risk at the Nomination Ceremony?");
  assert.equal(ask(CHALLENGE, "who:elimination").question, "Who goes into Elimination?", "the rulebook says it bare: for elimination");
  assert.equal(ask(TRAITORS, "who:missionStandout").question, "Who's credited with carrying a mission?");
  assert.equal(ask(SURVIVOR, "who:chosenForReward").question, "Who's chosen to join a reward?");
  assert.ok(!offers(TRAITORS).some((o) => o.form === "who" && /^Who as /.test(o.question)), "a role's condition isn't a who question");
  assert.ok(!ask(SURVIVOR, "who:fireMaking"), "fire-making's two only in the finale");
  assert.equal(ask(SURVIVOR, "who:fireMaking", { episode: 13, lastEpisode: 13, groups: ["Merged"] }).question, "Who goes into Fire-making?");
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
  assert.equal(ask(SURVIVOR, "h2h:votes:tribalCouncil").question, "Who gets more votes at Tribal Council?");
  assert.ok(!offers(CHALLENGE).some((o) => o.form === "h2h"), "a head to head elimination, no votes, nothing counted for two: none");
  assert.ok(!offers(blocksOf(SAMPLES.snl)).some((o) => o.form === "h2h"));
  assert.ok(ask(BB, "h2h:more:formedAlliance", { usual: { moments: { formedAlliance: 4 } }, people: 8 }));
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
  const cries = two(ask(BB, "h2h:more:formedAlliance", { usual: { moments: { formedAlliance: 4 } }, people: 8 }), "h3");
  const cry = (id, p, at) => result(id, { moment: "formedAlliance", people: [p], units: 1, at });
  const tears = [cry("1", "Kim", 12 * MIN), cry("2", "Kim", 20 * MIN), cry("3", "Lee", 25 * MIN)];
  assert.equal(C.decisionOf(cries, tears).answer, null, "more can come before the end");
  assert.equal(C.decisionOf(cries, tears, null, [], false, { end: END }).answer, "Kim");
  assert.equal(C.decisionOf(cries, tears, { answer: C.EVEN }, [], false, { end: END }).answer, C.EVEN, "research says level: Even");
});

// ---------- The review of BACKLOG 335 (.session-loop/notes.md, 2026-12-04): what's offered, cut by six rules read from the rulebook
// and the season's numbers, never a list of shows ----------
const SHOWS = [
  ...Object.entries(BUILT_IN_BLOCKS).map(([id, b]) => [id, blocksOf(b)]),
  ...Object.entries(LIB).map(([id, b]) => [id, blocksOf(b)]),
  ...Object.entries(SAMPLES).map(([id, b]) => [`sample:${id}`, blocksOf(b)]),
];
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const WORDS = jiti("../src/lib/stats/words.ts");

test("rule 1: no over/under twin of an Anyone call: a count is offered only where its usual makes a line of 1.5 or more", () => {
  for (const [id, blocks] of SHOWS) {
    const none = offers(blocks, { usual: null });
    assert.ok(!none.some((o) => o.form === "ou" && o.count?.of === "moment"), `${id}: no research yet, no line to set`);
    const rare = offers(blocks, { usual: { moments: Object.fromEntries(momentsFor(blocks).map((m) => [m.id, 0.9])), out: 0.9 } });
    assert.ok(!rare.some((o) => o.form === "ou" && o.count?.of === "moment"), `${id}: under one an episode asks what Anyone asks`);
    for (const o of rare.filter((x) => x.form === "ou" && x.count)) assert.ok(o.line >= 1.5, `${id}: ${o.question} at ${o.line}`);
    for (const o of offers(blocks, { usual: OFTEN(blocks) }).filter((x) => x.form === "ou" && x.count)) assert.ok(o.line >= 1.5, `${id}: ${o.question}`);
  }
  assert.ok(!ask(SURVIVOR, "ou:advantagesGot", { usual: { moments: { advantagesGot: 0.9 } } }) && ask(SURVIVOR, "anyone:advantagesGot"), "Survivor's idols: the Anyone, not 0.5");
  assert.equal(ask(SURVIVOR, "ou:advantagesGot", { usual: { moments: { advantagesGot: 1.4 } } }).line, 1.5);
  // Never someone's count on a moment of the episode's ("The charter gratuity amount is revealed": how many people?).
  const BD = blocksOf(LIB["below-deck"]);
  assert.ok(!ask(BD, "ou:tipRevealed", { usual: OFTEN(BD) }));
});

test("rule 2: head to head only on what a person does, often enough each to compare; who lasts longer and more votes stay", () => {
  for (const [id, blocks] of SHOWS)
    for (const o of offers(blocks, { usual: OFTEN(blocks), people: 2 }).filter((x) => x.versus?.by === "more"))
      assert.ok(!/^(A|An|The)\s/.test(o.question), `${id}: ${o.question} isn't one person's`);
  const BD = blocksOf(LIB["below-deck"]);
  assert.ok(!offers(BD, { usual: OFTEN(BD), people: 2 }).some((o) => o.versus?.by === "more"), "a guest's complaint, a safety incident: nobody's to do more");
  const usual = { moments: { formedAlliance: 4 } };
  assert.ok(ask(BB, "h2h:more:formedAlliance", { usual, people: 8 }), "half an alliance each an episode: more likely has a winner");
  assert.ok(!ask(BB, "h2h:more:formedAlliance", { usual, people: 12 }), "a third each: mostly Even");
  assert.ok(!ask(BB, "h2h:more:formedAlliance", { usual }), "how many are in unknown: can't tell");
  assert.ok(ask(TRAITORS, "h2h:lasts") && ask(SURVIVOR, "h2h:votes:tribalCouncil"), "these read no usual");
});

test("rule 3: only questions that read alone: no moment the column check flags, no long label in a question", () => {
  for (const [id, blocks] of SHOWS) {
    const ms = new Map(momentsFor(blocks).map((m) => [m.id, m]));
    const twists = new Map((blocks.twists ?? []).map((t) => [t.id, t.name]));
    const segs = new Map((blocks.segments ?? []).map((s) => [s.id, s.name]));
    for (const o of offers(blocks, { usual: OFTEN(blocks), people: 2, episode: 13, lastEpisode: 13 })) {
      for (const mid of o.form === "wins" || o.form === "leaves" || o.form === "anyone" || o.versus?.by === "votes" || o.versus?.by === "lasts" || o.id === "ou:out" || o.id === `who:${o.segment}` ? [] : [o.scoreMoment ?? o.id.split(":").pop()]) {
        const m = ms.get(mid);
        if (!m) continue;
        const chip = m.from.segment ? segs.get(m.from.segment) : m.from.twist ? twists.get(m.from.twist) : "Any time";
        assert.deepEqual(WORDS.shortFlags(m.short, m.label, chip), [], `${id}: ${o.question}`);
        assert.ok(m.label.length <= C.LONG_LABEL, `${id}: ${m.label}`);
      }
    }
  }
  const AR = blocksOf(LIB["the-amazing-race"]);
  assert.ok(!offers(AR, { usual: OFTEN(AR) }).some((o) => /Switches Detour Tasks|Navigation Mistake/.test(o.question)), "flagged shorts wait for BACKLOG 360");
  const SNL = blocksOf(LIB["saturday-night-live"]);
  assert.ok(!offers(SNL, { usual: OFTEN(SNL) }).some((o) => /costume or character transformation/.test(o.question)), "a long label");
  assert.ok(!ask(SURVIVOR, "ou:advantagesCancelledVotes", { usual: OFTEN(SURVIVOR) }), "48 letters: too long for a new kind's question");
  assert.ok(ask(SURVIVOR, "anyone:advantagesCancelledVotes"), "an Anyone offered before 335 stays (the user, 2026-12-05)");
});

test("rule 4: most frequent first within a kind, so a chip's first four are the season's likeliest", () => {
  const usual = { moments: { advantagesGot: 0.2, journeysWent: 1.4, exileWent: 0.6 } };
  const anyone = offers(SURVIVOR, { usual }).filter((o) => o.form === "anyone").map((o) => o.id);
  assert.deepEqual(anyone.slice(0, 3), ["anyone:journeysWent", "anyone:exileWent", "anyone:advantagesGot"]);
  const ou = offers(TRAITORS, { usual: { ...OFTEN(TRAITORS), moments: { ...OFTEN(TRAITORS).moments, shieldsGot: 5 } } }).filter((o) => o.form === "ou" && o.count);
  assert.equal(ou[0].id, "ou:out", "how many go home leads");
  assert.equal(ou[1].id, "ou:shieldsGot");
  for (const o of offers(SURVIVOR, { usual })) if (o.form === "anyone" || o.form === "who") assert.ok("usual" in o);
});

test("rule 5: a segment in the show's own words: with \"the\" only where its rulebook says it so", () => {
  assert.equal(ask(SURVIVOR, "h2h:votes:tribalCouncil").segmentAt, "Tribal Council");
  assert.equal(ask(TRAITORS, "h2h:votes:roundTable").question, "Who gets more votes at the Round Table?");
  assert.equal(ask(CHALLENGE, "wins:dailyChallenge").question, "Who wins the Daily challenge?", "Win the daily challenge");
  assert.equal(ask(SURVIVOR, "wins:rewardChallenge", { groups: ["Dina", "Toka"] }).question, "Who wins tonight's Reward challenge?", "never said: no article to guess");
  assert.equal(ask(blocksOf(SAMPLES.formula1), "wins:race").question, "Who wins the race?");
  assert.deepEqual(C.segmentWords("goes to Tribal Council; at the Round Table", "Tribal Council"), { words: "Tribal Council", said: true });
  assert.deepEqual(C.segmentWords("", "Pit Stop"), { words: "Pit Stop", said: false });
  for (const [id, blocks] of SHOWS) for (const o of offers(blocks)) assert.ok(!/\bthe the\b|\bat the The\b/i.test(o.question), `${id}: ${o.question}`);
});

test("rule 6: only what someone can see happen: never a moment its rulebook says recaps report patchily", () => {
  for (const [id, blocks] of SHOWS) {
    const patchy = new Set(momentsFor(blocks).filter((m) => m.reliability === "patchy").map((m) => m.id));
    for (const o of offers(blocks, { usual: OFTEN(blocks), people: 2 }).filter((x) => x.form !== "anyone"))
      assert.ok(!patchy.has(o.scoreMoment) && !patchy.has(o.id.split(":").pop()), `${id}: ${o.question}`);
  }
  assert.ok(!ask(TRAITORS, "who:consideredForMurder"), "who the Traitors considered: the show may never say");
  assert.ok(ask(SURVIVOR, "anyone:learnedOfAdvantage"), "an Anyone offered before 335 stays (the user, 2026-12-05)");
});

// Every Anyone question master offered before BACKLOG 335 (baef0a9f, at Episode 6 and the finale), by show. The user's decision
// (2026-12-05): they come back and stay; the review's rules 3 and 6 hold for the new kinds only.
const ANYONE_BEFORE_335 = {
  survivor: [SURVIVOR, ["advantagesGot", "advantagesPlayed", "advantagesCancelledVotes", "advantagesUsedAgainst", "learnedOfAdvantage", "journeysWent", "exileWent"]],
  traitors: [TRAITORS, ["traitorsTurnedDown", "shieldsGot", "shieldsSavedBy", "gaveShield"]],
  "big-brother": [BB, ["diamondPowerOfVetoGot", "diamondPowerOfVetoPlayed"]],
  "the-amazing-race": [blocksOf(LIB["the-amazing-race"]), ["expressPassGot", "expressPassPlayed", "expressPassSkippedTask", "roadsideAssistanceGot", "roadsideAssistancePlayed", "roadsideAssistanceSavedSomeone", "driversSeatAdvantageGot", "driversSeatAdvantagePlayed", "driversSeatAdvantageUsedAgainst"]],
  rhobh: [blocksOf(LIB["the-real-housewives-of-beverly-hills"]), ["newCastArrivalsArrived"]],
  belowDeck: [blocksOf(SAMPLES.belowDeck), ["newHireArrived"]],
  amazingRace: [blocksOf(SAMPLES.amazingRace), ["uTurnGot", "uTurnPlayed", "uTurnUsedAgainst", "expressPassGot", "expressPassPlayed", "expressPassSkippedTask"]],
};

test("every Anyone question offered before BACKLOG 335 is still offered, whatever the season's numbers", () => {
  for (const [id, [blocks, moments]] of Object.entries(ANYONE_BEFORE_335))
    for (const more of [{}, { usual: OFTEN(blocks), people: 2 }, { usual: { moments: {} }, episode: 13, lastEpisode: 13 }]) {
      const have = new Set(ids(offers(blocks, more)));
      for (const m of moments) assert.ok(have.has(`anyone:${m}`), `${id}: anyone:${m}`);
    }
});

// B0 (docs/PLAN-create-a-game.md decision 7; c-own): your own question as an over/under on a line in a unit, said by the couch.
test("your own question: Yes or No, your own words, the cast, or an over/under on a line in a unit", () => {
  const own = offers(SURVIVOR).find((o) => o.form === "own");
  const ok = (body) => C.ownAsk(own, body).ask;
  const no = (body) => C.ownAsk(own, body).error;
  assert.equal(no({ question: "Hi" }), "Ask your question in a few words");
  assert.deepEqual([ok({ question: "Does someone cry" }).question, ok({ question: "Does someone cry" }).answers], ["Does someone cry?", "yesNo"]);
  assert.deepEqual(ok({ question: "Who cries first", choices: ["Kristin", "Eric"] }).options, ["Kristin", "Eric"]);
  assert.equal(ok({ question: "Who cries first", people: true }).answers, "people");
  const ou = ok({ question: "The endurance challenge lasts", ou: true, line: 45.5, unit: "minutes" });
  assert.deepEqual([ou.answers, ou.options, ou.line, ou.unit, ou.settler], ["choices", ["Under 45.5 minutes", "Over 45.5 minutes"], 45.5, "minutes", "couch"]);
  assert.equal(ou.question, "The endurance challenge lasts: over or under 45.5 minutes?", "the question says its line (B4, c-card)");
  assert.equal(ok({ question: "Idols played tonight?", ou: true, line: 1.5 }).question, "Idols played tonight: over or under 1.5?");
  assert.equal(ok({ question: "Over or under 3.5 tears tonight", ou: true, line: 3.5 }).question, "Over or under 3.5 tears tonight?", "already said: kept");
  assert.deepEqual(ok({ question: "Idols played tonight", ou: true, line: 1.5 }).options, ["Under 1.5", "Over 1.5"], "no unit said");
  assert.equal(ok({ question: "Idols played tonight", ou: true, line: 1.5 }).unit, null);
  assert.match(no({ question: "Lasts", ou: true, line: 45 }), /a half/, "never a tie");
  assert.match(no({ question: "Lasts", ou: true, line: 1000.5 }), /a half/);
  assert.match(no({ question: "Lasts", ou: true, line: 2.5, unit: "hours" }), /^unit/);
  // B4: Ask the couch something, read plainly (no AI makes live calls).
  assert.deepEqual(C.readOwn("The immunity challenge lasts 45 min"), { question: "The immunity challenge lasts", own: "ou", line: 45.5, unit: "minutes" });
  assert.deepEqual(C.readOwn("Does Jelly get over 3 votes?"), { question: "Does Jelly get", own: "ou", line: 3.5, unit: "votes" });
  assert.deepEqual(C.readOwn("Idols played 1.5"), { question: "Idols played", own: "ou", line: 1.5, unit: "" });
  assert.equal(C.readOwn("Who cries first?").own, "people");
  assert.deepEqual(C.readOwn("Does   someone cry?"), { question: "Does someone cry?", own: "yesNo", line: 2.5, unit: "" });
  assert.equal(C.ownAsk(own, { question: C.readOwn("The immunity challenge lasts 45 min").question, ou: true, line: 45.5, unit: "minutes" }).ask.question, "The immunity challenge lasts: over or under 45.5 minutes?");
  // Decided by what the couch says, like the vote's over/under.
  const call = { id: "c", ask: ou, anchor: { after: 0 }, madeAtMs: 0, spanMs: 2 * MIN };
  assert.equal(C.decisionOf(call, [], null, [{ answer: "Over 45.5 minutes", confirmedAt: 1, atMs: 10 * MIN }]).answer, "Over 45.5 minutes");
});

test("Title quote (the gallery pass, part 3): offered only where research says who says it reliably, settled by research alone", () => {
  assert.ok(!ids(offers(SURVIVOR)).includes("quote"), "not offered without the show's fact");
  const o = offers(SURVIVOR, { quote: true });
  const q = o.find((x) => x.id === "quote");
  assert.ok(q, "offered with it");
  assert.equal(q.form, "quote");
  assert.equal(q.question, "Who says the title quote?");
  assert.equal(q.answers, "people");
  assert.equal(q.settler, "research");
  assert.equal(o[o.length - 1].id, "own", "your own question stays last");
  const call = { id: "c1", ask: q, anchor: C.anchorOf(q, [], 5 * MIN), madeAtMs: 5 * MIN, spanMs: 10 * MIN };
  // Nothing scored settles it: a result at the same moment is about something else.
  assert.equal(C.decisionOf(call, [], null).answer, null);
  assert.equal(C.decisionOf(call, [], { answer: "Kyle" }).answer, "Kyle");
  assert.equal(C.decisionOf(call, [], { answer: "Kyle" }).source, "research");
  assert.equal(C.decisionOf(call, [], { notShown: true }).notShown, true);
  assert.equal(C.decisionOf(call, [], { unsure: true }).answer, null);
});

test("who may be told a call's words: a ready one before they start, one somebody typed only at its moment", () => {
  const call = (form) => ({ ask: { form }, madeAtMs: 41 * MIN });
  const before = { mine: false, seen: false, atMs: null };
  for (const form of ["wins", "leaves", "who", "anyone", "ou", "h2h", "quote"]) assert.equal(C.mayHear(call(form), before), true, form);
  assert.equal(C.mayHear(call("own"), before), false);
  assert.equal(C.mayHear(call("own"), { ...before, atMs: 41 * MIN - 1 }), false);
  assert.equal(C.mayHear(call("own"), { ...before, atMs: 41 * MIN }), true);
  assert.equal(C.mayHear(call("own"), { ...before, seen: true }), true);
  assert.equal(C.mayHear(call("own"), { ...before, mine: true }), true);
});
