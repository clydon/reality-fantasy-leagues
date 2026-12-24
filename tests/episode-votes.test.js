// An episode's vote as it was cast (src/new/show/record/votes.ts): everybody somebody voted for, with who did. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { votedFor } = jiti("../src/new/show/record/votes.ts");

const vote = (o) => ({ ep: 8, against: [], wrote: [], out: [], ...o });

test("who went home leads, with who voted for them; then the most votes", () => {
  const rows = votedFor(vote({ against: [["Devin", 2], ["Kristin", 5]], out: ["Kristin"], wrote: [["Sam", "Kristin"], ["Jelly", "Kristin"], ["Kristin", "Devin"], ["Lu", "Devin"], ["Ana", "Kristin"], ["Bo", "Kristin"], ["Cy", "Kristin"]] }));
  assert.deepEqual(rows.map((r) => [r.name, r.votes, r.by, r.unnamed, r.out]), [
    ["Kristin", 5, ["Sam", "Jelly", "Ana", "Bo", "Cy"], 0, true],
    ["Devin", 2, ["Kristin", "Lu"], 0, false],
  ]);
});

test("someone sent home on fewer votes than another still leads", () => {
  const rows = votedFor(vote({ against: [["Ann", 3], ["Bea", 2]], out: ["Bea"], wrote: [["Cy", "Ann"], ["Di", "Ann"], ["Ed", "Ann"], ["Ann", "Bea"], ["Fi", "Bea"]] }));
  assert.deepEqual(rows.map((r) => r.name), ["Bea", "Ann"]);
});

test("more votes than whoever went home, and still there: said, never left to look like a mistake", () => {
  // Survivor 51's Episode 8: two idols, and the pair that left had a vote each.
  const rows = votedFor(vote({ against: [["Devin", 8], ["Kristin", 1], ["Carter", 1]], out: ["Kristin"], wrote: [["Lu", "Devin"], ["Devin", "Kristin"], ["Bo", "Carter"]] }));
  assert.deepEqual(rows.map((r) => [r.name, r.out, r.stayed]), [["Kristin", true, false], ["Devin", false, true], ["Carter", false, false]]);
  // Nobody sent home by it: nobody stayed against the count either.
  assert.equal(votedFor(vote({ against: [["Ann", 4]], wrote: [["Cy", "Ann"]] }))[0].stayed, false);
});

test("votes nobody's name is given for are counted, never guessed", () => {
  const [row] = votedFor(vote({ against: [["Ann", 4]], out: ["Ann"], wrote: [["Cy", "Ann"], ["Di", "Ann"]] }));
  assert.deepEqual([row.votes, row.by, row.unnamed], [4, ["Cy", "Di"], 2]);
});

test("two votes by one person in a night are one name", () => {
  const [row] = votedFor(vote({ against: [["Ann", 2]], out: [], wrote: [["Cy", "Ann"], ["Cy", "Ann"]] }));
  assert.deepEqual([row.votes, row.by, row.unnamed], [2, ["Cy"], 1]);
});

test("no names, or no vote at all: nothing to draw", () => {
  assert.equal(votedFor(vote({ against: [["Ann", 4]], out: ["Ann"] })), null);
  assert.equal(votedFor(undefined), null);
});
