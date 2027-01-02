// What somebody has most likely just done (src/lib/game/score-likely.ts; docs/design-round/watch-along-one-spec.md, "The cast and Score it"): by where in an episode each part of the show comes and what hasn't
// happened yet tonight, from the show's own rulebook and never one show's list. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const L = jiti("../src/lib/game/score-likely.ts");
const S = jiti("../src/lib/game/score-stages.ts");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
const { entryShapes } = require("../src/lib/game/formats/rulebook-entry.js");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");

const CAST = ["Jelly Loblack", "Eric Macksoud", "Aaliyah Rose", "Ori Ben"].map((name, i) => ({ name, photo: null, group: i % 2 ? "Toka" : "Savu" }));
const night = (blocks, { groups = [], phases = [] } = {}) => {
  const shapes = entryShapes(blocks);
  return { shapes, labels: Object.fromEntries(momentsFor(blocks).map((m) => [m.id, m.label])), cast: CAST, groups, stages: S.stagesOf({ shapes, groups, phases }), next: null, vote: 1 };
};
const TRIBES = { groups: [{ name: "Savu", color: null }, { name: "Toka", color: null }], phases: ["tribes"] };
const survivor = (o = { phases: ["merged"] }) => night(BUILT_IN_BLOCKS.survivor.blocks, o);
const JELLY = { name: "Jelly Loblack", group: "Savu" };
const at = (far, more = {}) => ({ far, results: [], ...more });
const cards = (x) => x.map((m) => m.card);
const scored = (entry, more) => ({ covered: false, verdict: "open", result: { entry, moment: null, people: [], group: null, segment: null, kind: "event", ...more } });

test("a face is offered what that part of the night is about: the reward early, immunity in the middle, the vote at the end", () => {
  const src = survivor();
  assert.equal(L.likelyFor(src, JELLY, at(0.25))[0].card, "Won Reward");
  assert.equal(L.likelyFor(src, JELLY, at(0.55))[0].card, "Won Immunity");
  assert.equal(L.likelyFor(src, JELLY, at(0.95))[0].card, "Voted out");
});

test("what's been won tonight isn't likely to be won again, and is still there to be put right", () => {
  const src = survivor(), imm = src.stages.find((s) => s.name === "Immunity").outcome;
  const list = L.likelyFor(src, JELLY, at(0.55, { results: [scored(imm.key, { moment: imm.moments[0], people: ["Eric Macksoud"] })] }));
  assert.notEqual(list[0].card, "Won Immunity");
  const last = list.find((m) => m.card === "Won Immunity");
  assert.equal(last.done, true);
  assert.ok(list.indexOf(last) > list.filter((m) => !m.done).length - 1, "under everything that hasn't happened");
  // One that's covered for them says nothing: a card never gives a result away.
  const covered = { ...scored(imm.key, { moment: imm.moments[0], people: ["Eric Macksoud"] }), covered: true };
  assert.equal(L.likelyFor(src, JELLY, at(0.55, { results: [covered] }))[0].card, "Won Immunity");
  // A night with two of them: the second's as likely as the first was.
  assert.equal(L.likelyFor(src, JELLY, at(0.55, { twice: [imm.key], results: [scored(imm.key, { moment: imm.moments[0], people: ["Eric Macksoud"] })] }))[0].card, "Won Immunity");
});

test("while there are tribes a win is the tribe's, said as theirs and saved as theirs", () => {
  const top = L.likelyFor(survivor(TRIBES), JELLY, at(0.55))[0];
  assert.equal(top.card, "Savu won Immunity");
  assert.equal(top.bodies.length, 1);
  assert.equal(top.bodies[0].group, "Savu");
  assert.equal(top.bodies[0].people, undefined);
  assert.equal(cards(L.likelyFor(survivor(TRIBES), JELLY, at(0.55))).filter((c) => /won Immunity/i.test(c)).length, 1, "its two halves are one line");
});

test("nobody chosen: each tribe's win, and what needs somebody asks for them", () => {
  const list = L.likelyFor(survivor(TRIBES), null, at(0.55));
  assert.deepEqual(cards(list).slice(0, 2).sort(), ["Savu won Immunity", "Toka won Immunity"]);
  assert.ok(list.slice(0, 2).every((m) => !m.asks));
  const out = list.find((m) => m.card === "Voted out");
  assert.equal(out.asks, true);
});

test("where a part usually comes on this show is believed over its share of the night", () => {
  const src = survivor(), id = src.stages.find((s) => s.name === "Immunity").id;
  assert.equal(L.likelyFor(src, JELLY, at(0.3, { usual: { [id]: 0.3 } }))[0].card, "Won Immunity");
});

test("who can't be in it isn't offered it", () => {
  const src = survivor(), vote = src.stages.find((s) => s.outcome?.wayOut?.length).outcome.key;
  assert.ok(!cards(L.likelyFor(src, JELLY, at(0.95, { can: (e) => e.key !== vote }))).includes("Voted out"));
});

test("every show in the library has something to offer a face at any point of its night, each said once, and every save names them or their group", () => {
  const dir = path.join(__dirname, "..", "src", "lib", "game", "formats", "library");
  const books = fs.readdirSync(dir).filter((f) => f.endsWith(".rulebook.json")).map((f) => [f, JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))]).map(([f, b]) => [f, b.blocks ?? b]);
  assert.ok(books.length > 3, "there are some");
  for (const [f, blocks] of books) {
    const shapes = entryShapes(blocks);
    if (shapes.unit !== "people" || !(shapes.segments.some((s) => s.entries.length) || shapes.anyTime.length)) continue;
    const src = night(blocks, {});
    for (const far of [0.02, 0.3, 0.6, 0.97]) {
      const list = L.likelyFor(src, { name: "Jelly Loblack", group: null }, at(far));
      if (!list.length) continue;
      assert.equal(new Set(cards(list)).size, list.length, `${f} at ${far}: each once`);
      assert.ok(list.every((m) => m.bodies.every((b) => b.people?.includes("Jelly Loblack"))), `${f}: every save names them`);
    }
  }
});

test("two plays that start alike are told apart on a button: what it did, not what it was", () => {
  assert.equal(L.cardSays("Played an idol or advantage that saved someone from going home"), "Saved someone from going home");
  assert.equal(L.cardSays("Played an idol or advantage that canceled votes"), "Canceled votes");
  for (const same of ["Played an idol or advantage", "Played an idol that wasn't needed", "Found something that saved them", "Won Immunity"]) assert.equal(L.cardSays(same), same);
});
