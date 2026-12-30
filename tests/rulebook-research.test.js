// The rulebook research prompt and its review (src/lib/game/formats/rulebook-research.js): the prompt carries the
// whole schema, and the review keeps every row, puts each problem on it, tidies only what doesn't change meaning,
// and keeps results out (a rulebook is read before anyone has watched). The answers here are made up; real ones
// come from scripts/dev-test/check-rulebook-prompt.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../src/lib/game/formats/rulebook-research.js");
const { OPT } = require("../src/lib/game/formats/rulebook-schema.js");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");

const clone = (x) => JSON.parse(JSON.stringify(x));
const at = (list) => list.map((x) => `${x.at}: ${x.message}`);

test("the prompt carries every choice and its help, the rules, and only what was asked for", () => {
  const p = R.buildRulebookPrompt({ show: "Survivor", season: "Season 50" });
  for (const [key, opts] of Object.entries(OPT)) {
    for (const [value, label, help] of opts) {
      if (key === "groupType" && value === "none") continue; // the data says groups: null
      assert.ok(p.includes(`${value}: ${label}${help ? `. ${help}` : ""}`), `${key}.${value} with its help`);
    }
  }
  assert.match(p, /^Describe how Survivor, Season 50 works/);
  assert.match(p, /No names and no results, anywhere/);
  assert.match(p, /"phaseStarts"/);
  assert.doesNotMatch(p, /still airing/, "a past season");
  assert.match(R.buildRulebookPrompt({ show: "Survivor", season: "Season 51", airing: true }), /This season is still airing/);
  assert.match(p, /For a reality series \(Below Deck, Real Housewives\): a moment is something ONE cast member did/);
  assert.match(p, /Each one is something ONE person did or had done to them/);
  const upTo = R.buildRulebookPrompt({ show: "Survivor", season: "Season 50", through: 5 });
  assert.match(upTo, /Only Episodes 1 to 5 of this season have been watched/);
  assert.match(upTo, /never add a segment, a twist, a way out or a phase that first appears after it/);
  assert.doesNotMatch(p, /have been watched/);
  const withTemplate = R.buildRulebookPrompt({ show: "The Challenge", template: BUILT_IN_BLOCKS.survivor.blocks });
  assert.match(withTemplate, /Start from this rulebook of a similar show/);
  assert.ok(withTemplate.includes('"tribalCouncil"'), "the template's blocks");
});

test("the answer's JSON, with chatter and fences around it", () => {
  assert.deepEqual(R.parseRulebookAnswer('Here you go:\n```json\n{ "kind": "talk" }\n```\nEnjoy!'), { kind: "talk" });
  assert.deepEqual(R.parseRulebookAnswer('{ "kind": "series", "x": "}{" }{ "kind": "talk" }'), { kind: "talk" }, "a draft, then the chat's correction: the last wins");
  assert.deepEqual(R.jsonObjectsIn('a { "b": "}" } c {"d":{"e":1}}'), ['{ "b": "}" }', '{"d":{"e":1}}'], "braces inside strings don't count");
  assert.throws(() => R.parseRulebookAnswer("Sorry, I can't."), /no JSON object/);
  assert.throws(() => R.parseRulebookAnswer('{ "kind": talk }'), /doesn't parse/);
  assert.deepEqual(R.parseRulebookAnswer('{ "kind": "talk", "a": [1, 2,\n ],\n}'), { kind: "talk", a: [1, 2] }, "a comma after the last thing is forgiven");
});

// An answer the way a chat writes one: names for ids, references by name, a few slips.
const answer = () => ({
  schema: 1, kind: "competition", show: "Island Game",
  cast: { unit: "people", singular: "islander", plural: "islanders", usualSize: 16, groups: { type: "sides", singular: "camp", change: "atPhases" } },
  season: {
    phases: [
      { name: "Camps", starts: { type: "episode", n: 1 }, changes: [] },
      { name: "The Swap", starts: { type: "episode", n: 4 }, changes: "groupsReshuffle" },
      { name: "Merged", starts: { type: "remaining", n: 10 }, changes: ["groupsEnd", "juryStarts"] },
    ],
    finale: { decidedBy: "juryVote", finalists: 2 },
  },
  segments: [
    { name: "Camp Life", decidedBy: "nobody", takesPart: "everyone", often: "everyEpisode" },
    { name: "Immunity Duel", decidedBy: "result", takesPart: "everyone", decides: "winner", onTheLine: "safety", often: "everyEpisode" },
    { name: "Council", decidedBy: "vote", voters: "cast", takesPart: "atRisk", onTheLine: "goingHome", often: "everyEpisode" },
    { name: "Final Council", decidedBy: "vote", voters: "jury", takesPart: "everyone", onTheLine: "nothing", often: "onePhase", phase: "finale" },
  ],
  waysOut: [
    { name: "Voted out", means: "out", cause: "Council" },
    { name: "Left", means: "out", cause: "ownChoice" },
    { name: "Champion", means: "winner" },
  ],
  twists: [{ name: "Totems", type: "advantage", oneIsCalled: "a totem", gotBy: "found", does: "keepsSafe", lasts: "untilPlayed" }],
  customMoments: [
    { label: "Won the Immunity Duel", counted: "yesNo", answeredBy: "research" },
    { label: "Received a jury vote", during: { segment: "Final Council" }, counted: "eachTime", answeredBy: "research" },
    { label: "Got in a fight", during: { segment: "Camp Life" }, counted: "yesNo", answeredBy: "league", reliability: "patchy" },
  ],
  points: { gotInAFight: 1 },
  leftOut: [],
  phaseStarts: { "The Swap": 4, merged: 9, nowhere: 3 },
});

test("the review tidies what doesn't change meaning, and says so", () => {
  const r = R.reviewRulebook(answer());
  assert.deepEqual(r.problems, [], "nothing left to fix");
  assert.equal(r.approvable, true);
  const b = r.blocks;
  assert.deepEqual(b.segments.map((s) => s.id), ["campLife", "immunityDuel", "council"], "ids made from names; the finale's jury vote left out");
  assert.deepEqual(b.waysOut[0].cause, { segment: "council" }, "a cause given by name");
  assert.equal(b.segments[0].takesPart, undefined, "who takes part doesn't go with nobody");
  assert.deepEqual(b.twists[0].does, ["keepsSafe"], "a list given as one value");
  assert.deepEqual(b.season.phases[1].changes, ["groupsReshuffle"]);
  assert.deepEqual(b.customMoments.map((m) => m.id), ["gotInAFight"], "repeats of built moments left out");
  assert.deepEqual(b.customMoments[0].during, { segment: "campLife" }, "where it happens, by name");
  assert.deepEqual(r.phaseStarts, { theSwap: 4, merged: 9 }, "season data, by phase id");
  assert.equal(b.phaseStarts, undefined, "not part of the blocks");
  assert.deepEqual(b.season.phases[1].starts, { type: "announced" }, "a swap the show decided: never its episode in the rulebook");
  assert.deepEqual(b.season.phases[0].starts, { type: "episode", n: 1 }, "the first episode stays");
  const w = at(r.warnings).join("\n");
  assert.match(w, /Final Council: left out, the finale's jury vote/);
  assert.match(w, /Won the Immunity Duel: left out, already built as "Won the Immunity Duel"/);
  assert.match(w, /Received a jury vote: left out, already built as "Each jury vote received"/);
  assert.match(w, /phaseStarts\.nowhere: Left out/);
  assert.match(w, /The Swap: when the show says so \(it started in episode 4: season data\)/);
});

test("checking a rulebook again keeps the moments it already has, even ones a built moment looks like", () => {
  const r = R.reviewRulebook(answer(), { keep: ["Received a jury vote"] });
  assert.deepEqual(r.blocks.customMoments.map((m) => m.id), ["receivedAJuryVote", "gotInAFight"]);
  assert.match(at(r.warnings).join("\n"), /Won the Immunity Duel: left out/, "a new repeat is still left out");
});

test("a repeat is the same words: a role or a word said twice tells two moments apart", () => {
  const traitors = require("../src/lib/game/formats/blocks/traitors.blocks.js");
  const b = JSON.parse(JSON.stringify(traitors.blocks));
  const moment = (id, label) => ({ id, label, counted: "yesNo", answeredBy: "research" });
  b.customMoments = [
    moment("faithfulOutFaithful", "As a Faithful, voted out a Faithful"),
    moment("votedOutAFaithful", "Voted out a Faithful"),
    moment("votedForWhoStayed", "Voted for a Traitor who wasn't sent home"),
    moment("banishedTraitor", "Banished as a Traitor"),
    moment("zeroVotes", "Zero votes at the Round Table"),
  ];
  const r = R.reviewRulebook(b);
  assert.deepEqual(r.blocks.customMoments.map((m) => m.id), ["votedOutAFaithful"], "who did it is a role");
  assert.match(at(r.warnings).join("\n"), /wasn't sent home: left out, already built as "As a Faithful, voted for a Traitor at Round Table, who stayed in"/);
  const w = at(r.warnings).join("\n");
  assert.match(w, /voted out a Faithful: left out, already built as "As a Faithful, voted out another Faithful at Round Table"/);
  assert.match(w, /Banished as a Traitor: left out, already built as "Banished as a Traitor"/);
  assert.match(w, /Zero votes at the Round Table: left out, already built as "Zero votes at Round Table"/);
});

test("a vote by side is built, in whatever words an answer finds for it", () => {
  const blocks = JSON.parse(JSON.stringify(require("../src/lib/game/formats/blocks/traitors.blocks.js").blocks));
  const built = require("../src/lib/game/formats/rulebook-moments.js").momentsFor(blocks);
  const twin = (label) => R.builtTwin(blocks, label, built)?.id ?? null;
  for (const [label, id] of [
    ["As a Faithful, voted to banish another Faithful", "traitorsWrongAtRoundTable"],
    ["Helped banish an innocent Faithful", "traitorsWrongAtRoundTable"],
    ["Voted out a fellow Traitor", "traitorsTurnedAtRoundTable"],
    ["Voted to banish an innocent person", "traitorsWrongAtRoundTable"],
    ["As a Traitor, helped to banish a Faithful", "traitorsFooledAtRoundTable"],
    ["As a Faithful, correctly voted out a Traitor", "traitorsCaughtAtRoundTable"],
    ["Voted for a Traitor who wasn't banished", "traitorsSpottedAtRoundTable"],
    ["As a Faithful, voted for a Traitor who stayed", "traitorsSpottedAtRoundTable"],
    ["Correctly voted against a Traitor", "traitorsSpottedAtRoundTable"],
    // Different facts: a vote against them, by the other side, what was said, and one that doesn't say whose side the voter was on.
    ["As a Traitor, voted for another Traitor who stayed", null],
    ["Was voted for by a Traitor", null],
    ["Didn't vote for a Traitor", null],
    ["As a Faithful, was voted out by another Faithful", null],
    ["Publicly accused an innocent Faithful", null],
    ["Voted out a Traitor", null],
    ["Voted with the majority", null],
  ]) assert.equal(twin(label), id, label);
  assert.equal(R.builtTwin(require("../src/lib/game/formats/blocks/index.js").BUILT_IN_BLOCKS.survivor.blocks, "Voted out another castaway", []), null, "no secret roles, nothing to be a twin of");
});

test("a bad answer keeps its rows, each problem on its row", () => {
  const a = answer();
  a.segments[2].voters = "theStudioAudience";
  a.waysOut.push({ name: "Exploded", means: "kaboom" });
  const r = R.reviewRulebook(a);
  assert.equal(r.approvable, false);
  assert.deepEqual(at(r.problems), [
    "segments[council].voters: Council: who votes isn't one of the choices",
    "waysOut[exploded].means: Exploded: what it means isn't one of the choices",
  ]);
  assert.equal(r.blocks.waysOut.length, 4, "the bad row is kept");
});

test("no results: a cast member's name is a problem, a sentence about an episode a warning", () => {
  const a = answer();
  a.segments[1].summary = "In episode 3 the camps merged early.";
  a.twists[0].summary = "Pat Example found one on day two.";
  a.leftOut = ["The premiere ended with a quit."];
  const r = R.reviewRulebook(a, { castNames: ["Pat Example", "Jo Q"] });
  assert.deepEqual(at(r.problems), ["twists[totems].summary: Names Pat Example: a rulebook can't say what happened to anyone"]);
  const about = r.warnings.filter((x) => /happened in an episode/.test(x.message)).map((x) => x.at);
  assert.deepEqual(about, ["segments[immunityDuel].summary", "leftOut[0]"]);
  const surname = R.reviewRulebook({ ...answer(), premise: "Everyone fears Example." }, { castNames: ["Pat Example"] });
  assert.match(at(surname.problems).join(), /premise: Names Example/, "a surname alone");
  assert.equal(R.reviewRulebook(answer(), { castNames: ["Al"] }).problems.length, 0, "short names aren't matched inside words");
});

test("a segment that sends someone home with no way out it causes is flagged", () => {
  const a = answer();
  a.waysOut[0].cause = "ownChoice";
  assert.match(at(R.reviewRulebook(a).warnings).join("\n"), /segments\[council\]: Council sends someone home, but no way out says it's the cause/);
});

test("what an answer left unsaid about the groups comes from the rest of it, and never holds a show back", () => {
  const show = (groups, phase, changes = []) => {
    const b = clone(BUILT_IN_BLOCKS.traitors.blocks);
    b.cast.groups = groups;
    b.season.phases = [
      { id: "first", name: "The first part", starts: { type: "episode", n: 1 } },
      { id: "second", name: "The second part", starts: { type: "announced" }, changes, ...(phase !== undefined && { groups: phase }) },
    ];
    for (const x of b.segments) for (const f of ["phase", "from", "until"]) if (x[f] && x[f] !== "finale") (delete x[f], f === "phase" && (x.often = "someEpisodes"));
    return R.reviewRulebook(b);
  };
  const said = (r) => r.problems.map((p) => p.message).filter((m) => /groups change|one group is called/.test(m));
  // A part's own split, with one word of it missing: the season's (Harry Potter's was, and its whole cast waited on it).
  let r = show({ type: "sides", singular: "House", change: "never" }, { type: "couples", singular: "Pair" });
  assert.deepEqual([r.blocks.season.phases[1].groups.change, said(r)], ["never", []]);
  // Split as the season already is: nothing new, so nobody's told everybody's on a new one.
  r = show({ type: "sides", singular: "House", change: "never" }, { type: "sides", singular: "House" });
  assert.deepEqual(["groups" in r.blocks.season.phases[1], said(r)], [false, []]);
  // The season's own: at set points where a part changes them, else never.
  r = show({ type: "sides", singular: "Team" }, undefined, ["groupsReshuffle"]);
  assert.deepEqual([r.blocks.cast.groups.change, said(r)], ["atPhases", []]);
  r = show({ type: "sides", singular: "Team" }, undefined);
  assert.deepEqual([r.blocks.cast.groups.change, said(r)], ["never", []]);
  // What was said stands.
  r = show({ type: "sides", singular: "Team", change: "often" }, { type: "couples", singular: "Pair", change: "often" });
  assert.deepEqual([r.blocks.cast.groups.change, r.blocks.season.phases[1].groups.change], ["often", "often"]);
});
