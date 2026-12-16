// A moment's words are never ambiguous (the user, 2026-12-15, of The Traitors' "Picked at the Traitors' Turret": "we might need to sharpen
// that prompt to tell it to make sure the moment text can not be ambiguous"): a pick that sends someone home says what being picked
// means, and the scoring review says which moments read two ways. Pure. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { blocksProblems } = require("../src/lib/game/formats/rulebook-schema.js");
const { buildRulebookPrompt, reviewRulebook } = require("../src/lib/game/formats/rulebook-research.js");
const { buildScoresPrompt, reviewScores } = require("../src/lib/game/formats/rulebook-scores.js");
const samples = require("./fixtures/rulebook-samples.js");

const base = () => {
  const all = Object.values(samples).filter((x) => x && typeof x === "object");
  const b = JSON.parse(JSON.stringify(all.find((x) => Array.isArray(x.segments) && Array.isArray(x.waysOut) && !blocksProblems(x).length)));
  b.segments.push({ id: "turret", name: "The Turret", summary: "The Traitors choose who to murder.", decidedBy: "pick", pickers: "panel", takesPart: "everyone", onTheLine: "goingHome", often: "everyEpisode" });
  return b;
};
const turret = (b) => momentsFor(b).filter((m) => m.from.segment === "turret").map((m) => m.label);
const set = (b, picked) => ((b.segments.at(-1).picked = picked), b);

test("picked to leave builds no moment of its own, picked to stay says so, and an older rulebook is as it was", () => {
  assert.deepEqual(blocksProblems(set(base(), "leaves")), []);
  assert.deepEqual(turret(set(base(), "leaves")), []);
  assert.equal(turret(set(base(), "stays")).length, 3);
  assert.ok(turret(set(base(), "stays")).every((l) => /to stay/.test(l)));
  assert.equal(turret(base()).length, 3);
  const wrong = base();
  wrong.segments.at(-1).onTheLine = "reward";
  wrong.segments.at(-1).picked = "leaves";
  assert.match(blocksProblems(wrong).map((p) => p.message).join(" "), /only goes with a pick that sends someone home/);
});

test("both questions ask for words that can't be read two ways", () => {
  assert.match(buildRulebookPrompt({ show: "X" }), /"picked": only when decidedBy is pick and onTheLine is goingHome/);
  assert.match(buildRulebookPrompt({ show: "X" }), /clear on its own/);
  const q = buildScoresPrompt({ show: "X", blocks: base() });
  assert.match(q, /clear on its own/);
  assert.match(q, /"unclear": the two ways/);
});

test("the review says which moment reads two ways, and changes nothing but its points", () => {
  const b = base();
  const r = reviewScores({ scores: { turretPicked: { rung: "lost", rarity: "mostEpisodes", unclear: "made a Traitor, or murdered", why: "a target" } } }, b);
  assert.match(r.warnings.map((w) => w.message).join(" "), /could be read two ways \(made a Traitor, or murdered\)/);
  const row = r.rows.find((x) => x.id === "turretPicked");
  assert.deepEqual([row.drop, row.after], [false, -1]);
  assert.ok(momentsFor(r.blocks).some((m) => m.id === "turretPicked"));
});

test("a segment that doesn't say who takes part is everyone's, never lost", () => {
  const b = base();
  delete b.segments.at(-1).takesPart;
  const r = reviewRulebook(b, {});
  assert.equal((r.blocks ?? r.data).segments.at(-1).takesPart, "everyone");
  assert.match(r.warnings.map((w) => w.message).join(" "), /didn't say who takes part, so everyone/);
});

test("a pick that puts someone on the line says so", () => {
  const b = base();
  Object.assign(b.segments.at(-1), { id: "nominations", name: "Nominations", onTheLine: "atRisk" });
  assert.deepEqual(momentsFor(b).filter((m) => m.from.segment === "nominations").map((m) => m.label), ["At risk at the Nominations"]);
});

test("refusing to become a Traitor says what was refused", () => {
  const b = base();
  b.twists = [{ id: "sides", name: "Traitors and Faithful", type: "secretRole", summary: "Some are secretly Traitors.", roles: ["Traitor", "Faithful"], canSwitch: "recruited", revealed: "whenTheyLeave" }];
  const m = momentsFor(b).find((x) => x.id === "sidesTurnedDown");
  assert.equal(m.label, "Refused to become a Traitor");
  assert.match(m.ask.question, /who was offered the chance to become a Traitor and refused\?/);
});
