// Score it, typed (src/lib/game/score-read.ts; docs/design-round/watch-show-intent.md section 5): a typed line read on the phone into
// what it saves, from the show's own rulebook and cast, never one show's list. The cases are the 2026-12-11 round's situations
// (.session-loop/inputs/score-it/score-it-typed-spec.md): sure, unsure, a moment no game tracks, two in one line, a tribe's win, plain
// chat; and its rules: nothing completed that wasn't typed, a near spelling read, a name that could be two people read as nobody.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const R = jiti("../src/lib/game/score-read.ts");
const S = jiti("../src/lib/game/score-stages.ts");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
const { entryShapes } = require("../src/lib/game/formats/rulebook-entry.js");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");

const labelsOf = (blocks) => Object.fromEntries(momentsFor(blocks).map((m) => [m.id, m.label]));
const CAST = ["Jelly Loblack", "Eric Macksoud", 'Kristina "Kris" Chen', "Kristin Shaw", "Aaliyah Rose", "Ori Ben"].map((name, i) => ({ name, photo: null, group: i % 2 ? "Toka" : "Savu" }));
function survivor({ tribes = true, next = "rewardChallenge" } = {}) {
  const blocks = BUILT_IN_BLOCKS.survivor.blocks;
  const shapes = entryShapes(blocks);
  const groups = tribes ? [{ name: "Savu", color: "#d33" }, { name: "Toka", color: "#36c" }] : [];
  const stages = S.stagesOf({ shapes, groups, phases: tribes ? ["tribes"] : ["merged"] });
  return { shapes, labels: labelsOf(blocks), cast: CAST, groups, stages, next, vote: 1 };
}
const read = (text, o) => R.readTyped(text, survivor(o));

test("a sure read: every word taken by one moment, the names as typed (two people won Reward together)", () => {
  const [r] = read("jelly and eric won reward");
  assert.equal(r.kind, "sure");
  assert.deepEqual(r.people, ["Jelly Loblack", "Eric Macksoud"]);
  assert.equal(r.choice.label, "Won Reward");
  assert.deepEqual(r.choice.bodies, [{ entry: "rewardChallenge", moment: "rewardChallengeWon", people: ["Jelly Loblack", "Eric Macksoud"] }]);
});

test("unsure: two moments as likely become a choice, never a guess", () => {
  const [r] = read("jel idol");
  assert.equal(r.kind, "pick");
  assert.deepEqual(r.people, ["Jelly Loblack"]);
  assert.deepEqual(r.choices.map((c) => c.entry), ["advantagesGot", "advantagesPlayed"]);
  // Each a save of its own, one person each.
  assert.deepEqual(r.choices[0].bodies, [{ entry: "advantagesGot", moment: "advantagesGot", people: ["Jelly Loblack"] }]);
  // Said plainly, it's sure.
  assert.equal(read("jelly found an idol")[0].kind, "sure");
  assert.equal(read("jelly played her idol")[0].choice.entry, "advantagesPlayed");
});

test("a moment no game tracks is a note (never points), and a line with no one in it is chat", () => {
  assert.deepEqual(read("jelly cried")[0], { kind: "note", people: ["Jelly Loblack"], group: null, words: "jelly cried" });
  const told = read("jelly told eric about an idol")[0];
  assert.equal(told.kind, "note", "an idol said, but 'told' isn't a moment: the whole line is a note");
  assert.deepEqual(told.people, ["Jelly Loblack", "Eric Macksoud"]);
  assert.deepEqual(read("lol this edit"), []);
  assert.deepEqual(read("jelly"), [], "a name alone is chat");
  assert.deepEqual(read(""), []);
});

test("only names so far: who they are is kept, for whoever asks what they did next (Add something missing)", () => {
  const alone = (text, o) => R.namesAlone(text, survivor(o));
  assert.deepEqual(alone("Jelly Loblack"), { people: ["Jelly Loblack"], group: null });
  assert.deepEqual(alone("jelly and eric"), { people: ["Jelly Loblack", "Eric Macksoud"], group: null });
  assert.deepEqual(alone("jelly, eric"), { people: ["Jelly Loblack", "Eric Macksoud"], group: null });
  assert.deepEqual(alone("toka"), { people: [], group: "Toka" });
  assert.equal(alone("jelly cried"), null, "something was said of them");
  assert.equal(alone("jelly won reward"), null);
  assert.equal(alone("lol this edit"), null, "nobody's named");
  assert.equal(alone("kri"), null, "a name that could be two people is nobody");
  assert.equal(alone(""), null);
});

test("two in one line, each its own read", () => {
  const rs = read("jelly and eric won reward, kristin cried");
  assert.deepEqual(rs.map((r) => r.kind), ["sure", "note"]);
  assert.deepEqual(rs[1].people, ["Kristin Shaw"]);
});

test("a tribe's win while there are tribes; each person's once merged", () => {
  const [t] = read("toka won immunity");
  assert.equal(t.kind, "sure");
  assert.equal(t.group, "Toka");
  assert.equal(t.choice.label, "Won Immunity");
  assert.deepEqual(t.choice.bodies, [{ entry: "immunityChallengeGroup", moment: "immunityChallengeGroupWon", group: "Toka" }]);
  const [m] = read("aaliyah won immunity", { tribes: false, next: "immunityChallenge" });
  assert.equal(m.kind, "sure");
  assert.deepEqual(m.choice.bodies, [{ entry: "immunityChallenge", moment: "immunityChallengeWon", people: ["Aaliyah Rose"] }]);
});

test("a vote-out is the night's vote, one person a vote", () => {
  const [r] = read("kristin went home");
  assert.equal(r.kind, "sure");
  assert.equal(r.choice.label, "Voted out");
  assert.deepEqual(r.choice.bodies, [{ entry: "tribalCouncil", out: true, people: ["Kristin Shaw"], vote: 1 }]);
  assert.deepEqual(R.readTyped("ori got voted out", { ...survivor(), vote: 2 })[0].choice.bodies[0].vote, 2, "the second vote of the night");
  assert.equal(read("kristin sat out")[0].choice.entry, "satOut", "sat out isn't going home");
});

test("names: a near spelling, a nickname, a start of 3 letters; a word that could be two people is nobody", () => {
  assert.deepEqual(read("jely won reward")[0].people, ["Jelly Loblack"]);
  assert.deepEqual(read("kris won reward")[0].people, ["Kristina \"Kris\" Chen"], "the nickname, whole");
  assert.deepEqual(read("aal found an idol")[0].people, ["Aaliyah Rose"]);
  // "kri" starts Kristina and Kristin: not a guess. With no one else named it's no read at all.
  assert.deepEqual(read("kri found an idol").map((r) => r.kind), ["who"]);
});

test("a moment that needs someone, with no one named, asks who; nothing is filled in", () => {
  const [r] = read("someone found an idol");
  assert.equal(r.kind, "who");
  assert.equal(r.choices[0].entry, "advantagesGot");
});

test("a word alone (idol) offers the moments it can mean; picked, a face makes the save (BACKLOG 569)", () => {
  const [r] = read("idol");
  assert.equal(r.kind, "who");
  assert.deepEqual(r.choices.map((c) => c.entry), ["advantagesGot", "advantagesPlayed", "advantagesUsedAgainst"], "got one, played one, had one used against them");
  assert.deepEqual(r.choices[0].bodies, [], "nobody named: nothing to save yet");
  const got = r.choices[0];
  assert.deepEqual(R.bodiesFor(got.entry, got.how, ["Kristin Shaw"], null, 1), [{ entry: "advantagesGot", moment: "advantagesGot", people: ["Kristin Shaw"] }]);
  // Named, the same word is that person's likely moments as equal choices; a precise line is sure.
  assert.equal(read("kristin idol")[0].kind, "pick");
  assert.equal(read("kristin found an idol")[0].kind, "sure");
  // Voted out with nobody named stays one choice, a vote's.
  const [v] = read("voted out");
  assert.deepEqual(v.choices.map((c) => c.how.as), ["vote"]);
  assert.deepEqual(R.bodiesFor(v.choices[0].entry, v.choices[0].how, ["Ori Ben"], null, 2), [{ entry: "tribalCouncil", out: true, people: ["Ori Ben"], vote: 2 }]);
});

test("Won alone is a choice between tonight's stages, the next one first", () => {
  const [r] = read("jelly won");
  assert.equal(r.kind, "pick");
  assert.deepEqual(r.choices.map((c) => c.label), ["Won Reward", "Won Immunity"]);
  const [later] = read("jelly won", { next: "immunityChallenge" });
  assert.equal(later.choices[0].label, "Won Immunity", "the next stage ranks first");
});

test("another show's own rulebook, the same reader (Big Brother)", () => {
  const blocks = require("../src/lib/game/formats/library/big-brother.rulebook.json").blocks;
  const shapes = entryShapes(blocks);
  const stages = S.stagesOf({ shapes, groups: [], phases: [] });
  const src = { shapes, labels: labelsOf(blocks), cast: [{ name: "Taylor Hale", photo: null, group: null }, { name: "Monte Taylor", photo: null, group: null }], groups: [], stages, next: null, vote: 1 };
  const hoh = R.readTyped("taylor hale won hoh", src);
  assert.ok(hoh.length === 1, JSON.stringify(hoh));
  assert.notEqual(hoh[0].kind, "sure", "HOH isn't a word the rulebook or the bank knows: no confident read");
  const won = R.readTyped("hale won head of household", src)[0];
  assert.equal(won.kind, "sure", JSON.stringify(won));
  assert.deepEqual(won.people, ["Taylor Hale"]);
});
