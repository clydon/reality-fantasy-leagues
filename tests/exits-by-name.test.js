// A show's exits by its own names, in what a watch along can score (rulebook-entry.js, score-stages.ts, score-read.ts, live-results.ts): every way out
// a part of the episode causes can be said, whoever decides it, and a vote with two ways out asks which. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const R = jiti("../src/lib/game/score-read.ts");
const S = jiti("../src/lib/game/score-stages.ts");
const L = jiti("../src/lib/game/live-results.ts");
const { entryShapes } = require("../src/lib/game/formats/rulebook-entry.js");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");

const blocks = {
  schema: 1, kind: "competition", show: "The Den", cast: { unit: "people", groups: null, singular: "guest", plural: "guests", usualSize: 12, properties: [] },
  season: { phases: [{ id: "den", name: "The Den", starts: { type: "episode", n: 1 }, changes: [] }], finale: null },
  segments: [
    { id: "circle", name: "The Circle", often: "everyEpisode", decidedBy: "vote", voters: "cast", takesPart: "everyone", onTheLine: "goingHome" },
    { id: "night", name: "Nightfall", often: "everyEpisode", decidedBy: "pick", pickers: "panel", takesPart: "everyone", onTheLine: "goingHome", momentsOff: ["nightPicked", "nightPickedFirst", "nightNotPicked"] },
  ],
  waysOut: [
    { id: "banishedAsSheep", name: "Banished as a Sheep", means: "out", cause: { segment: "circle" } },
    { id: "banishedAsWolf", name: "Banished as a Wolf", means: "out", cause: { segment: "circle" } },
    { id: "eaten", name: "Eaten", means: "out", cause: { segment: "night" }, happens: "everyEpisode" },
    { id: "quit", name: "Quit", means: "out", cause: "ownChoice" },
  ],
  twists: [],
  customMoments: [
    { id: "saidNo", label: "Refused to join", counted: "yesNo", answeredBy: "research", happens: "onceASeason" },
    { id: "spoke", label: "Made a speech", counted: "yesNo", answeredBy: "research", happens: "everyEpisode" },
  ],
};
const shapes = entryShapes(blocks);
const labels = { ...Object.fromEntries(momentsFor(blocks).map((m) => [m.id, m.label])), ...Object.fromEntries(blocks.waysOut.map((w) => [w.id, w.name])) };
const stages = S.stagesOf({ shapes, groups: [], phases: ["den"] });
const src = { shapes, labels, groups: [], stages, next: "circle", vote: 1, cast: ["Ann Lee", "Bo Ray"].map((name) => ({ name, photo: null, group: null })) };
const read = (t) => R.readTyped(t, src);

test("a vote's stage goes by the show's own word, and a way out a part causes without a vote is that part's to say", () => {
  assert.deepEqual(stages.map((s) => [s.name, s.outcome?.key]), [["Banishment", "circle"], ["Nightfall", "eaten"]]);
  for (const [name, noun] of [["Evicted", "Eviction"], ["Eliminated", "Elimination"], ["Murdered", "Murder"], ["Expelled", "Expulsion"], ["Voted Out", "Vote out"], ["Lost the duel", "Vote out"]]) {
    const one = entryShapes({ ...blocks, waysOut: [{ id: "gone", name, means: "out", cause: { segment: "circle" } }] });
    assert.equal(S.stageName(one.segments[0]), noun, name);
  }
});

test("typed by the show's word or an everyday one, going home is known; a vote with two ways out asks which", () => {
  const [eaten] = read("ann eaten");
  assert.equal(eaten.kind, "sure");
  assert.deepEqual(eaten.choice.bodies, [{ entry: "eaten", moment: "eaten", people: ["Ann Lee"] }]);
  for (const t of ["bo banished", "bo voted out"]) {
    const [r] = read(t);
    assert.equal(r.kind, "pick", t);
    assert.deepEqual(r.choices.map((c) => c.label), ["Banished as a Sheep", "Banished as a Wolf"]);
  }
  const [wolf] = read("bo banished as a wolf");
  assert.equal(wolf.kind, "sure");
  assert.deepEqual(wolf.choice.bodies, [{ entry: "circle", out: true, way: "banishedAsWolf", people: ["Bo Ray"], vote: 1 }]);
});

test("each saves as the way it was, and the results are met whichever way it was", () => {
  const rec = (body) => L.liveRecord(shapes, null, blocks.waysOut, body).record;
  assert.equal(rec({ entry: "circle", out: true, way: "banishedAsWolf" }).method, "Banished as a Wolf");
  assert.equal(rec({ entry: "circle", out: true, way: "eaten" }).method, "Banished as a Sheep", "not one of this vote's: its first");
  assert.deepEqual([rec({ entry: "eaten", moment: "eaten" }).kind, rec({ entry: "eaten", moment: "eaten" }).method], ["elimination", "Eaten"]);
  const outcome = L.outcomeOf(shapes.segments[0].entries[0], null, blocks.waysOut);
  const known = L.stageKnown({
    outcome, results: [], viewer: { userId: "me", at: 1e9, together: null, revealed: new Set([`rs:stage:elimination:Banished as a Wolf:Bo Ray`]), hidden: new Set() },
    research: [{ kind: "elimination", castawayName: "Bo Ray", method: "Banished as a Wolf", eventType: null }], answered: new Set(), researchId: (k) => `rs:${k}`,
  });
  assert.equal(known.next?.result?.method, "Banished as a Wolf");
});

test("what a usual episode has leads the other moments, and once a season comes last", () => {
  const other = S.otherMoments({ shapes, groups: [] }, stages, new Set(blocks.waysOut.map((w) => w.id)));
  assert.deepEqual(other.map((e) => e.key), ["spoke", "saidNo", "quit"]);
});
