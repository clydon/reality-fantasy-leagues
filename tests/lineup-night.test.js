// A lineup game's night on the watch along (src/lib/game/lineup-night.ts, lane 7 part 10): a face's moments split for, none and
// against, its one reason, the bench left, who else has someone tonight, two lineups compared with the shared starters set apart, and
// a finished game's season on the bench. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { splitOf, whyOf, reasonsOf, splitWords, benchLeft, holdersOf, onlyYours, compareOf, seasonBench } = jiti("../src/lib/game/lineup-night.ts");

const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
// Survivor 51's Ep 6 as it happened: Mike won immunity with his tribe and sat out the challenge.
const mike = { name: "Mike", points: 0.5, moments: [{ label: "Immunity", points: 1 }, { label: "Sat out", points: -0.5 }] };
const sharonda = { name: "Sharonda", points: 1.5, moments: [{ label: "Went on a journey", points: 1 }, { label: "Learned of an advantage", points: 0 }, { label: "Immunity", points: 1 }, { label: "Sat out", points: -0.5 }] };

test("a face's moments split for, none and against, most first, with their sums", () => {
  const s = splitOf(sharonda.moments);
  assert.deepEqual(s.plus.map((m) => m.label), ["Immunity", "Went on a journey"]);
  assert.deepEqual(s.none.map((m) => m.label), ["Learned of an advantage"]);
  assert.deepEqual(s.minus.map((m) => [m.label, m.points]), [["Sat out", -0.5]]);
  assert.equal(s.up, 2);
  assert.equal(s.down, -0.5);
});

test("the same moment twice is one line, summed, with how many times", () => {
  const s = splitOf([{ label: "Confessional", points: 0.5 }, { label: "Confessional", points: 0.5 }, { label: "Lost a vote", points: -1 }]);
  assert.deepEqual(s.plus, [{ label: "Confessional", points: 1, times: 2 }]);
  assert.equal(s.minus[0].times, 1);
});

test("no moments: an empty split", () => {
  assert.deepEqual(splitOf(undefined), { plus: [], none: [], minus: [], up: 0, down: 0 });
});

test("the reason follows the night's direction", () => {
  assert.equal(whyOf(mike), "Immunity");
  assert.equal(whyOf({ name: "Ori", points: -2, moments: [{ label: "Went on a journey", points: 1 }, { label: "Voted out", points: -3 }] }), "Voted out");
  assert.equal(whyOf({ name: "Eric", points: 0, moments: [{ label: "Learned of an advantage", points: 0 }] }), "Learned of an advantage");
  assert.equal(whyOf({ name: "Kim", points: 0 }), null);
});

test("the split in numbers only where both signs scored", () => {
  assert.equal(splitWords(mike, signed), "+1 · −0.5");
  assert.equal(splitWords({ name: "Brady", points: 1, moments: [{ label: "Immunity", points: 1 }] }, signed), null);
});

const seats = [
  { playerId: "you", faces: [{ name: "Brady", points: 1 }, { name: "Danny", points: 1 }, { name: "Maggie", points: 1 }], bench: [{ name: "Sharonda", points: 0.5 }, { name: "Ori", points: -1 }] },
  { playerId: "jordan", faces: [{ name: "Brady", points: 1 }, { name: "Danny", points: 1 }, { name: "Sharonda", points: 0.5 }], bench: [{ name: "Ori", points: 1 }] },
  { playerId: "sam", faces: [{ name: "Kristin", points: 2 }, { name: "Brady", points: 1 }, { name: "Eric", points: 0 }], bench: [{ name: "Maggie", points: 1 }, { name: "Mike", points: 0 }] },
];

test("the bench: what scored for you, the signed sum, the faces that scored plus first, the rest by name", () => {
  assert.deepEqual(benchLeft(seats[0]), { points: 0.5, net: -0.5, faces: [{ name: "Sharonda", points: 0.5 }, { name: "Ori", points: -1 }], rest: [] });
  assert.deepEqual(benchLeft(seats[2]), { points: 1, net: 1, faces: [{ name: "Maggie", points: 1 }], rest: ["Mike"] });
  assert.deepEqual(benchLeft({ playerId: "x", faces: [], bench: [{ name: "Mike", points: -0.5 }] }), { points: 0, net: -0.5, faces: [{ name: "Mike", points: -0.5 }], rest: [] });
  assert.deepEqual(benchLeft(null), { points: 0, net: 0, faces: [], rest: [] });
});

test("the door's reasons: the night's direction first, a mixed night's other sign after it, never a zero", () => {
  assert.deepEqual(reasonsOf(mike).map((m) => m.label), ["Immunity", "Sat out"]);
  assert.deepEqual(reasonsOf({ name: "Ori", points: -2, moments: [{ label: "Went on a journey", points: 1 }, { label: "Voted out", points: -3 }] }).map((m) => m.label), ["Voted out", "Went on a journey"]);
  assert.deepEqual(reasonsOf({ name: "Eric", points: 0, moments: [{ label: "Learned of an advantage", points: 0 }] }), []);
  assert.deepEqual(reasonsOf({ name: "Brady", points: 1, moments: [{ label: "Immunity", points: 1, type: "tribeImmunity" }] }), [{ label: "Immunity", points: 1, times: 1, type: "tribeImmunity" }]);
});

test("who else has someone tonight: started and benched, never you", () => {
  assert.deepEqual(holdersOf(seats, "Brady", "you"), { started: ["jordan", "sam"], benched: [] });
  assert.deepEqual(holdersOf(seats, "Maggie", "you"), { started: [], benched: ["sam"] });
  assert.deepEqual(holdersOf(seats, "Sharonda", "jordan"), { started: [], benched: ["you"] });
});

test("only yours: your starters nobody else started, in a game of three or more", () => {
  assert.deepEqual(onlyYours(seats, "you"), ["Maggie"]);
  assert.deepEqual(onlyYours(seats.slice(0, 2), "you"), []);
});

test("two lineups compared: the starters both have set apart, the gap from the rest", () => {
  const c = compareOf(seats[0], seats[1]);
  assert.deepEqual(c.both.map((f) => f.name), ["Brady", "Danny"]);
  assert.deepEqual(c.mine.map((f) => f.name), ["Maggie"]);
  assert.deepEqual(c.theirs.map((f) => f.name), ["Sharonda"]);
  assert.equal(c.gap, 0.5);
  const none = compareOf(seats[0], { playerId: "x", faces: [{ name: "Kim", points: 3 }], bench: [] });
  assert.equal(none.both.length, 0);
  assert.equal(none.gap, 0);
});

test("a finished game's season on the bench: the total and the episode it cost most", () => {
  const s = seasonBench([
    { episode: 1, bench: [{ name: "Ori", points: 4 }, { name: "Devin", points: 2 }] },
    { episode: 2, bench: [{ name: "Jelly", points: -3 }] },
    { episode: 3, bench: [{ name: "Kim", points: 1 }] },
  ]);
  assert.equal(s.points, 4);
  assert.deepEqual(s.most, { episode: 1, points: 6, faces: [{ name: "Ori", points: 4 }, { name: "Devin", points: 2 }] });
  assert.deepEqual(seasonBench([{ episode: 1, bench: [] }]), { points: 0, most: null });
});
