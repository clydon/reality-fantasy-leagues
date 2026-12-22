// What Score it needs from a rulebook (docs/PLAN-casual-backend.md 2.8, BACKLOG 275): how many a pick picks (picks), a saved
// one replaced (replaced), one member of each team (oneMember), whom an advantage was played on (onWhom) and which of a talk
// show's cast a moment was about (who). Each is an opt-in refinement: absent, nothing changes (the library's and the built-ins'
// rulebooks compile as before: tests/rulebook-golden.test.js); present, each builds its moments, its questions and its checks,
// and stages through the app's own research pipeline. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { compileRulebook, formatForRulebook } = require("../src/lib/game/formats/rulebook-compile.js");
const { blocksProblems, dropMisfitRefinements } = require("../src/lib/game/formats/rulebook-schema.js");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { buildRulebookPrompt } = require("../src/lib/game/formats/rulebook-research.js");
const { episodeProblems } = require("../src/lib/game/formats/research-review.js");
const ER = require("../db/episode-research.js");

const person = (name, answers) => ({ name, leftTheGame: "no", exitMethod: null, sources: ["https://example.invalid"], confidence: "high", ...answers });
const staged = (format, castaways) => ER.candidatesFor({ castaways }, format, 1).map((i) => `${i.castawayName} ${i.eventType}`).sort();
const yes = (answer) => ({ answer, is: "yes" });

// A house: a Head of Household, nominations that pick 2 (put at risk), a Veto meeting that saves one and names a replacement,
// and an eviction by the houseguests.
function house() {
  return {
    schema: 1, kind: "competition", show: "House Test",
    cast: { unit: "people", singular: "houseguest", plural: "houseguests", groups: null },
    season: { phases: [{ id: "game", name: "The game", starts: { type: "episode", n: 1 }, changes: [] }], finale: { decidedBy: "juryVote", finalists: 2 } },
    segments: [
      { id: "hoh", name: "Head of Household", decidedBy: "result", takesPart: "everyone", decides: "winner", onTheLine: "safety", often: "everyEpisode" },
      { id: "noms", name: "Nominations", decidedBy: "pick", pickers: "onePerson", takesPart: "everyone", onTheLine: "atRisk", often: "everyEpisode", picks: 2, pickedBy: "hoh" },
      { id: "vetoComp", name: "Veto competition", decidedBy: "result", takesPart: "everyone", decides: "winner", onTheLine: "advantage", often: "everyEpisode" },
      { id: "vetoMeeting", name: "Veto meeting", decidedBy: "pick", pickers: "onePerson", takesPart: "atRisk", onTheLine: "safety", often: "everyEpisode", replaced: true, pickedBy: "vetoComp" },
      { id: "eviction", name: "Eviction", decidedBy: "vote", voters: "cast", takesPart: "atRisk", onTheLine: "goingHome", often: "everyEpisode" },
    ],
    waysOut: [
      { id: "evicted", name: "Evicted", means: "out", cause: { segment: "eviction" } },
      { id: "runnerUp", name: "Runner-up", means: "finalist" },
      { id: "winner", name: "Winner", means: "winner" },
    ],
    twists: [],
  };
}
// A race of teams of two: a Roadblock one member of each does, and a U-Turn played on another team.
function race() {
  return {
    schema: 1, kind: "competition", show: "Race Test",
    cast: { unit: "pairs", singular: "team", plural: "teams", groups: null },
    season: { phases: [{ id: "race", name: "The race", starts: { type: "episode", n: 1 }, changes: [] }], finale: { decidedBy: "firstToFinish" } },
    segments: [
      { id: "roadblock", name: "Roadblock", decidedBy: "nobody", often: "everyEpisode", oneMember: true },
      { id: "pitStop", name: "Pit Stop", decidedBy: "result", takesPart: "everyone", decides: "fullOrder", onTheLine: "goingHome", often: "everyEpisode" },
    ],
    waysOut: [{ id: "eliminated", name: "Eliminated", means: "out", cause: { segment: "pitStop" } }, { id: "won", name: "Won the race", means: "winner" }],
    twists: [
      { id: "uTurn", type: "advantage", name: "U-Turn", oneIsCalled: "the U-Turn", gotBy: "given", does: ["hurtsSomeone"], lasts: "oneUse", onWhom: true },
      { id: "assist", type: "advantage", name: "Assist", oneIsCalled: "an Assist", gotBy: "found", does: ["savesSomeone"], lasts: "oneUse", onWhom: true },
    ],
  };
}
// A night of sketches: a moment that can be about one of the cast.
function night() {
  return {
    schema: 1, kind: "talk", show: "Night Test",
    cast: { unit: "people", singular: "cast member", plural: "cast members", groups: null },
    season: { phases: [{ id: "season", name: "The season", starts: { type: "episode", n: 1 }, changes: [] }], finale: null },
    segments: [{ id: "sketches", name: "Sketches", decidedBy: "nobody", often: "everyEpisode" }],
    waysOut: [],
    customMoments: [
      { id: "broke", label: "A cast member breaks character", counted: "eachTime", answeredBy: "league", who: "optional" },
      { id: "cameo", label: "A surprise cameo", counted: "eachTime", answeredBy: "research" },
    ],
  };
}

test("each is checked where it applies, and one that doesn't fit is dropped, never its item", () => {
  for (const b of [house(), race(), night()]) assert.deepEqual(blocksProblems(b), []);
  const b = race();
  b.segments[1].picks = 2; // a result, not a pick
  b.segments[1].pickedBy = "roadblock"; // who picks, on a result; and a segment nobody wins
  b.twists[0].does = ["skipsATask"]; // on whom, for an advantage played on nobody
  const h = house();
  h.segments[3].takesPart = "everyone"; // a replacement for a pick that isn't among those at risk
  h.segments[0].oneMember = true; // one member of each team, in a cast of people
  h.customMoments = [{ id: "cried", label: "Cried", counted: "yesNo", answeredBy: "research", who: "optional" }]; // who, off a talk show
  assert.deepEqual(blocksProblems(b).map((p) => p.at).sort(), ["segments[pitStop].pickedBy", "segments[pitStop].picks", "twists[uTurn].onWhom"]);
  assert.deepEqual(blocksProblems(h).map((p) => p.at).sort(), ["customMoments[cried].who", "segments[hoh].oneMember", "segments[vetoMeeting].replaced"]);
  const { problems } = dropMisfitRefinements(h);
  assert.deepEqual(problems, []);
  assert.equal(h.segments.length, 5, "every item stays");
  assert.ok(!("replaced" in h.segments[3]) && !("oneMember" in h.segments[0]) && !("who" in h.customMoments[0]));
  const bad = house();
  bad.segments[1].picks = 0;
  assert.match(blocksProblems(bad)[0].message, /a whole number from 1 to 20/);
});

test("a pick says how many it picks, and too many picked is checked (2.8a); one that puts them on the line builds only that", () => {
  const { data, problems, warnings } = compileRulebook(house(), { id: "house-test" });
  assert.deepEqual([problems, warnings], [[], []]);
  // A pick that puts whoever it picks on the line builds only the moment it names (the user, 2026-11-28): picked, in the pick's
  // own words, scored as being put on the line; nothing for being picked first or passed over, and no second moment for it.
  const ev = data.events.find((e) => e.id === "nomsPicked");
  assert.deepEqual([ev.label, ev.defaultPoints, ev.tags], ["At risk at the Nominations", -0.5, ["danger"]]);
  assert.ok(!data.events.some((e) => /^noms(PickedFirst|NotPicked|AtRisk)$/.test(e.id)));
  assert.match(data.research.checklist.find((f) => f.key === "nomsPicked").description, /Nominations picks 2\.$/);
  const check = data.research.checks.find((k) => k.id === "nomsTooManyPicked");
  assert.deepEqual(check.values, { picked: { count: yes("nomsPicked") } });
  const payload = (n) => ({ castaways: ["Ann", "Bo", "Cy", "Di"].map((name, i) => person(name, { nomsPicked: i < n ? "yes" : "no" })) });
  assert.deepEqual(episodeProblems([check], payload(2)), []);
  assert.deepEqual(episodeProblems([check], payload(3)), ["3 people marked as picked at Nominations, but it picks 2: check who was"]);
  // A pick that doesn't put anyone on the line builds what it always did: picked, picked first, not picked.
  const reward = house();
  reward.segments[1] = { id: "noms", name: "Nominations", decidedBy: "pick", pickers: "onePerson", takesPart: "everyone", onTheLine: "reward", often: "everyEpisode", picks: 2 };
  const plain = compileRulebook(reward, { id: "house-test" }).data;
  assert.deepEqual(plain.events.filter((e) => /^noms/.test(e.id)).map((e) => [e.id, e.defaultPoints]), [["nomsPicked", 1], ["nomsPickedFirst", 2], ["nomsNotPicked", -1], ["nomsSharedReward", 0.5]]);
});

test("a saved one is replaced: Saved and Replacement, their rules, tags and check (2.8b)", () => {
  const { data } = compileRulebook(house(), { id: "house-test" });
  const ids = data.events.map((e) => e.id);
  assert.ok(ids.includes("vetoMeetingSaved") && ids.includes("vetoMeetingReplacement"));
  assert.ok(!ids.some((id) => /^vetoMeeting(Picked|PickedFirst|NotPicked)$/.test(id)), "not the pick's own three");
  const ev = (id) => data.events.find((e) => e.id === id);
  assert.deepEqual([ev("vetoMeetingSaved").label, ev("vetoMeetingSaved").defaultPoints, ev("vetoMeetingSaved").tags], ["Saved at the Veto meeting", 1, ["safety"]]);
  assert.deepEqual([ev("vetoMeetingReplacement").label, ev("vetoMeetingReplacement").defaultPoints, ev("vetoMeetingReplacement").tags], ["Named as the replacement at the Veto meeting", -0.5, ["danger"]]);
  const rule = (award) => data.rules.research.find((r) => r.award === award);
  assert.deepEqual([rule("vetoMeetingSaved").when, rule("vetoMeetingReplacement").when], [yes("vetoMeetingSaved"), yes("vetoMeetingReplacement")]);
  const check = data.research.checks.find((k) => k.id === "vetoMeetingReplacementNoSave");
  const payload = (saved) => ({ castaways: [person("Ann", { vetoMeetingSaved: saved }), person("Bo", { vetoMeetingReplacement: "yes" })] });
  assert.deepEqual(episodeProblems([check], payload("yes")), []);
  assert.equal(episodeProblems([check], payload("no")).length, 1);
  // Through research's own pipeline: nominated, saved, the replacement.
  const format = formatForRulebook(data);
  assert.deepEqual(staged(format, [
    person("Ann Example", { nomsPicked: "yes", vetoMeetingSaved: "yes" }),
    person("Bo Example", { nomsPicked: "yes" }),
    person("Cy Example", { vetoMeetingReplacement: "yes" }),
  ]), ["Ann Example nomsPicked", "Ann Example vetoMeetingSaved", "Bo Example nomsPicked", "Cy Example vetoMeetingReplacement"]);
});

test("one member of each team, and on whom: asked, recorded, and the other side's moment built (2.8c, 2.8d)", () => {
  const { data, problems, warnings } = compileRulebook(race(), { id: "race-test" });
  assert.deepEqual([problems, warnings], [[], []]);
  const field = (key) => data.research.checklist.find((f) => f.key === key);
  // Which member did the Roadblock: a name, scoring nothing (the team scores what it scores).
  assert.deepEqual([field("roadblockMember").type, field("roadblockMember").nullable], ["string", true]);
  assert.match(field("roadblockMember").description, /^Which member of this team did Roadblock this episode: their first name/);
  const reads = (key) => data.rules.research.some((r) => JSON.stringify(r.when).includes(`"${key}"`));
  assert.ok(!reads("roadblockMember") && !reads("uTurnPlayedOn"), "recorded, never scored");
  // The U-Turn: had it used against them (its own), and played it on someone (built for on whom); and whom.
  const ids = data.events.map((e) => e.id);
  assert.ok(["uTurnUsedAgainst", "uTurnPlayedOnSomeone", "assistSavedSomeone", "assistSavedByOther"].every((id) => ids.includes(id)));
  assert.equal(data.events.find((e) => e.id === "uTurnPlayedOnSomeone").label, "Played the U-Turn on someone");
  assert.equal(data.events.find((e) => e.id === "assistSavedByOther").label, "Saved by an Assist someone else played");
  assert.equal(field("uTurnPlayedOn").type, "string");
  // Without on whom, an advantage builds what it always did.
  const plain = race();
  for (const t of plain.twists) delete t.onWhom;
  const without = compileRulebook(plain, { id: "race-test" }).data;
  assert.ok(!without.events.some((e) => /PlayedOnSomeone|SavedByOther/.test(e.id)) && !without.research.checklist.some((f) => /PlayedOn$/.test(f.key)));
});

test("a talk show's moment can say which of the cast it was about; the night still scores it (2.8e)", () => {
  const { data, problems } = compileRulebook(night(), { id: "night-test" });
  assert.deepEqual(problems, []);
  const ep = (key) => data.research.episodeFields.find((f) => f.key === key);
  assert.deepEqual([ep("broke").type, ep("brokeWho").type, ep("brokeWho").nullable], ["integer", "string", true]);
  assert.match(ep("brokeWho").description, /if it was one of the cast members: their full name/);
  assert.ok(!ep("cameoWho"), "only where the rulebook says");
  assert.deepEqual(momentsFor(night()).find((m) => m.id === "broke").who, "optional");
});

test("the rulebook prompt offers each refinement, with where it goes", () => {
  const prompt = buildRulebookPrompt({ show: "Big Brother" });
  for (const line of ['"picks": only when decidedBy is pick', '"replaced": true only for a pick among those at risk', '"oneMember": true only for a cast of pairs', '"onWhom": true only when it saves or hurts someone else', '"who": only for a talk, variety or awards show']) {
    assert.ok(prompt.includes(line), line);
  }
});

// ---------- Score it's answer types (2.8g, formats/rulebook-entry.js) ----------
const { entryShapes, storedNames } = require("../src/lib/game/formats/rulebook-entry.js");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
const { LIBRARY } = require("../src/lib/game/formats/library/index.js");
const TYPES = ["lands", "tally", "tallyWho", "one", "any", "exactly", "count", "amount", "votes", "faceOff", "order", "group", "save", "member", "whom"];
const entriesOf = (shapes, seg) => shapes.segments.find((s) => s.id === seg).entries;

test("Score it's answer types: a house's nominations, Veto meeting and eviction, each named by tonight's results in the show's words", () => {
  const e = entryShapes(house());
  assert.equal(e.unit, "people");
  assert.ok(!("atRisk" in e), "no set of ours: who's eligible is named by tonight's results");
  assert.deepEqual(entriesOf(e, "hoh").map((x) => [x.type, x.moments]), [["one", ["hohWon"]]]);
  // Who did the Head of Household nominate? exactly 2.
  assert.deepEqual(entriesOf(e, "noms").map((x) => [x.type, x.count, x.moments, x.picker]), [["exactly", 2, ["nomsPicked"], { wonAt: "hoh" }]]);
  // The Veto meeting on one screen (Round 2l B): the Veto's winner saves one of the two, or nobody; then the Head of Household
  // names the replacement: not either of them, nor the two who were up.
  const save = entriesOf(e, "vetoMeeting")[0];
  assert.deepEqual([save.type, save.moments, save.picker], ["save", ["vetoMeetingSaved", "vetoMeetingReplacement"], { wonAt: "vetoComp" }]);
  assert.deepEqual(save.who, { among: "named", named: { in: ["nomsPicked"], out: [] }, because: "Whoever was picked at the Nominations" });
  assert.deepEqual(save.replacement, {
    among: "everyone", except: [{ named: ["nomsPicked"] }, { wonAt: "hoh" }, { wonAt: "vetoComp" }],
    because: "Not whoever won the Head of Household, whoever won the Veto competition or anyone picked at the Nominations", picker: { wonAt: "hoh" },
  });
  // The eviction: the two still up after the Veto meeting.
  const evict = entriesOf(e, "eviction")[0];
  assert.deepEqual([evict.type, evict.wayOut], ["votes", ["evicted"]]);
  assert.deepEqual(evict.who, {
    among: "named", named: { in: ["nomsPicked", "vetoMeetingReplacement"], out: ["vetoMeetingSaved"] },
    because: "Whoever was picked at the Nominations or named as the replacement at the Veto meeting, less whoever was saved at the Veto meeting",
  });
});

test("Score it's answer types: a race's teams, a Roadblock's member, a full order, who then on whom", () => {
  const e = entryShapes(race());
  assert.equal(e.unit, "pairs");
  assert.deepEqual(entriesOf(e, "roadblock").map((x) => [x.type, x.records]), [["member", ["roadblockMember"]]]);
  assert.deepEqual(entriesOf(e, "pitStop")[0].places, "full");
  const whom = e.anyTime.filter((x) => x.type === "whom").map((x) => [x.key, x.moments]);
  assert.deepEqual(whom, [["uTurnPlayedOnSomeone", ["uTurnPlayedOnSomeone", "uTurnUsedAgainst"]], ["assistSavedSomeone", ["assistSavedSomeone", "assistSavedByOther"]]]);
  assert.ok(!e.anyTime.some((x) => x.type === "any" && /PlayedOnSomeone|UsedAgainst|SavedSomeone|SavedByOther/.test(x.key)), "each side once, in its pair");
});

test("Score it's answer types: a talk show's night, and Survivor's tribes", () => {
  const n = entryShapes(night());
  assert.equal(n.unit, "episode");
  assert.deepEqual(n.anyTime.map((x) => [x.key, x.type]), [["broke", "tallyWho"], ["cameo", "tally"]]);
  const s = entryShapes(BUILT_IN_BLOCKS.survivor.blocks);
  const reward = entriesOf(s, "rewardChallenge")[0];
  assert.deepEqual([reward.type, reward.orOne], ["group", true]);
  // Tribal: whoever's there, less the tribe that won immunity (Survivor builds no at-risk set of its own).
  assert.deepEqual(entriesOf(s, "tribalCouncil")[0].who, { among: "everyone", except: [{ groupWonAt: "immunityChallenge" }], because: "The tribe that wins the Immunity challenge skips Tribal Council" });
});

test("Score it's answer types cover every rulebook here: known types, moments that are on, named only from earlier segments, never our word 'at risk'", () => {
  const books = [...Object.entries(BUILT_IN_BLOCKS).map(([k, v]) => [k, v.blocks]), ...Object.entries(LIBRARY).map(([k, v]) => [k, v.blocks]), ["house", house()], ["race", race()], ["night", night()]];
  for (const [name, blocks] of books) {
    const e = entryShapes(blocks);
    const on = new Set(momentsFor(blocks).map((m) => m.id));
    const all = [...e.segments.flatMap((s) => s.entries), ...e.anyTime];
    for (const x of all) {
      assert.ok(TYPES.includes(x.type), `${name}: ${x.key} has a known type (${x.type})`);
      assert.ok(x.moments.every((id) => on.has(id)), `${name}: ${x.key} records moments that are on`);
      if (x.who.among === "named") assert.ok(x.who.named.in.length > 0 && x.who.named.in.every((id) => on.has(id)), `${name}: ${x.key} is named by moments that are on`);
      for (const w of [x.who, x.replacement].filter(Boolean)) assert.ok(!/at risk/i.test(w.because || ""), `${name}: ${x.key} says why in the show's words: ${w.because}`);
    }
  }
});

test("what a season keeps an entry's moments and a way out as: an older format's own ids and words where it had them, and leaving is never a moment", () => {
  const b = { ...house(), twists: [{ id: "idol", name: "Idol", type: "advantage", oneIsCalled: "an idol", does: [] }] };
  b.waysOut = [...b.waysOut, { id: "quit", name: "Quit", means: "out" }];
  const { moments, ways } = storedNames(b, { events: { hohWon: "hohWin" }, exits: { runnerUp: "Lost the final vote" } });
  assert.ok(moments.has("hohWin") && !moments.has("hohWon") && moments.has("idolPlayed"));
  // Every moment its entries list is one, but for the way out's own ("Quit" is listed beside them, and it's put in as leaving).
  const { segments, anyTime } = entryShapes(b);
  const listed = [...segments.flatMap((x) => x.entries), ...anyTime].flatMap((e) => e.moments);
  assert.ok(listed.includes("quit") && !moments.has("quit"));
  assert.equal(moments.size, new Set(listed).size - 1);
  assert.deepEqual([ways.get("quit"), ways.get("runner-up"), ways.get("evicted")], ["Quit", "Lost the final vote", "Evicted"]);
  assert.deepEqual([storedNames(null).moments.size, storedNames(b).moments.has("hohWon")], [0, true]);
});
