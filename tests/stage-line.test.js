// What's different from the night a stage of a season begins, in one line (src/lib/game/stage-line.ts): by the rulebook's fields, else the first of its
// summary that stands alone, else no line at all, and then it isn't announced. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { fromHere } = jiti("../src/lib/game/stage-line.ts");

test("what everybody's in from here on, and the jury, are said by the rules themselves", () => {
  assert.equal(fromHere({ changes: ["groupsEnd", "juryStarts"], summary: "No tribes. Challenges are individual." }), "From here everybody’s on their own, and whoever goes home joins the jury");
  assert.equal(fromHere({ changes: [], groups: null, summary: "The pairs are over." }), "From here everybody’s on their own");
  assert.equal(fromHere({ changes: [], groups: { type: "couples", singular: "pair", change: "never" } }), "From here everybody’s in a pair");
  assert.equal(fromHere({ changes: [], groups: { type: "sides", singular: "team", change: "never" } }), "From here everybody’s on a new team");
  assert.equal(fromHere({ changes: ["juryStarts"], summary: "The last seven to go are the jury." }), "From here whoever goes home joins the jury");
});

test("anything else is the first thing its summary says that stands alone", () => {
  assert.equal(fromHere({ changes: ["groupsReshuffle"], summary: "The chef moves one cook to the other kitchen to even up the teams, and the two teams go on." }), "The chef moves one cook to the other kitchen to even up the teams");
  assert.equal(fromHere({ changes: ["segmentsChange"], summary: "Once the finalists are set, everybody who left comes back for one night of contests, and no finalist is at risk." }), "Everybody who left comes back for one night of contests");
});

test("a stage nobody could say in a line has none", () => {
  assert.equal(fromHere({ changes: ["segmentsChange"], summary: "The crew repeatedly prepares for charters, serves demanding guests, handles operational and interpersonal problems, receives guest feedback and gets on with it." }), null);
  assert.equal(fromHere({ changes: ["segmentsChange"] }), null);
  assert.equal(fromHere(undefined), null);
});
