// One thing that happens scores once, and how often it does is kept (formats/rulebook-research.js; BACKLOG 1140, 1162). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildRulebookPrompt, reviewRulebook } = require("../src/lib/game/formats/rulebook-research.js");
const { buildScoresPrompt } = require("../src/lib/game/formats/rulebook-scores.js");
const { blocksProblems } = require("../src/lib/game/formats/rulebook-schema.js");

const yes = (id, label, more = {}) => ({ id, label, counted: "yesNo", answeredBy: "research", reliability: "usually", during: { segment: "circle" }, ...more });
const answer = (customMoments) => ({
  schema: 1, kind: "competition", show: "The Den", tagline: "Guests hunt a wolf", premise: "Guests vote each other out until the wolf is caught.",
  cast: { unit: "people", singular: "guest", plural: "guests", usualSize: 12, groups: null, properties: [] },
  season: { phases: [{ id: "den", name: "The Den", starts: { type: "episode", n: 1 }, changes: [], summary: "They vote." }], finale: { decidedBy: "castVote", summary: "They vote again." } },
  segments: [{ id: "circle", name: "The Circle", summary: "They vote.", decidedBy: "vote", voters: "cast", takesPart: "everyone", onTheLine: "goingHome", often: "everyEpisode" }],
  waysOut: [{ id: "banished", name: "Banished", means: "out", cause: { segment: "circle" }, happens: "everyEpisode" }, { id: "winner", name: "Winner", means: "winner", happens: "sometimes" }],
  twists: [{ id: "bell", name: "The Bell", summary: "It keeps its holder safe.", type: "advantage", oneIsCalled: "the bell", gotBy: "finding", does: ["keepsSafe"], lasts: "oneEpisode" }],
  customMoments, leftOut: [],
});
const kept = (customs) => (reviewRulebook(answer(customs)).blocks.customMoments ?? []).map((m) => m.id);

test("a moment that never comes without another is left out, and the other stays", () => {
  assert.deepEqual(kept([yes("accused", "Was accused", { alwaysWith: [] }), yes("accusedOften", "Was accused several times", { alwaysWith: ["Was accused"] })]), ["accused"]);
  // Each says the other: one of them stays.
  assert.deepEqual(kept([yes("a", "Shouted at a guest", { alwaysWith: ["Stormed out"] }), yes("b", "Stormed out", { alwaysWith: ["Shouted at a guest"] })]), ["b"]);
  // What it names isn't here: it's on its own.
  assert.deepEqual(kept([yes("a", "Shouted at a guest", { alwaysWith: ["Fell asleep"] })]), ["a"]);
});

test("one a part already builds is left out in other words too", () => {
  assert.deepEqual(kept([yes("received", "Received the bell"), yes("rang", "Used the bell"), yes("cried", "Cried at the vote")]), ["cried"]);
});

test("how often each happens is kept in the listed words, and the rulebook keeps no word of what it comes with", () => {
  const { blocks } = reviewRulebook(answer([yes("spoke", "Made a speech", { happens: "everyEpisode", alwaysWith: [], short: "Made a very long speech indeed" }), yes("left", "Walked off", { happens: "often" })]));
  assert.deepEqual(blocks.customMoments.map((m) => [m.id, m.happens, "alwaysWith" in m, m.short]), [["spoke", "everyEpisode", false, undefined], ["left", undefined, false, undefined]]);
  assert.deepEqual(blocks.waysOut.map((w) => w.happens), ["everyEpisode", undefined]);
  assert.ok(blocksProblems({ ...blocks, customMoments: [{ ...blocks.customMoments[0], happens: "often" }] }).length, "a stored one says it properly");
});

test("both asks say it: one thing once, and how often", () => {
  const { blocks } = reviewRulebook(answer([]));
  for (const p of [buildRulebookPrompt({ show: "The Den" }), buildScoresPrompt({ show: "The Den", blocks })]) {
    assert.match(p, /one thing that happens scores once/i);
    assert.match(p, /"happens": /);
  }
});
