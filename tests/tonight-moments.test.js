// What Tonight says somebody did, on any kind of show (src/new/show/tonight/data.ts labOf: the season strip's standouts, and the box score under
// an episode's write-up): a part's result said with the part it was at, the judges' scores as scores, and nothing said twice. Made-up seasons,
// no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") }, jsx: true });
const { labOf } = jiti("../src/new/show/tonight/data.ts");
const { stripBox } = jiti("../src/new/show/tonight/words.ts");

/** A season's stats read as far as Tonight reads it: `events` by person, [episode, stat, points, how many]. */
const book = (stats, people, one = "castaway") => ({
  castOne: one,
  groups: [],
  stats: [{ key: "points", name: "Points", unit: "" }, ...stats],
  cast: Object.entries(people).map(([name, events]) => ({ name, first: name.split(" ")[0], photo: null, group: null, out: null, role: null, points: 0, counts: {}, perEp: [], events })),
});
const ep = (number, happened = []) => ({ number, status: "seen", airAt: null, happened: happened.map(([label, ...names]) => ({ label, winners: names.map((name) => ({ name, colour: null })) })), out: [], scorers: [], lines: [] });
const lab = (b, eps) => labOf({ games: [], following: true, header: { episodeCount: 9, show: { name: "ZT Made up" } }, seenThrough: eps.length, latestAired: eps.length, episodes: { seenThrough: eps.length, episodes: eps }, play: [], upNext: null }, 0, null, { book: b, stats: b.cast });

test("a standout's line is the part they won it at, by its short name, never the word it leans on", () => {
  const b = book([{ key: "hoh", name: "Won the Head of Household competition", unit: "times", short: "Won" }, { key: "risk", name: "At risk at the Nominations", unit: "times", short: "Picked" }], { "Ann Lee": [[1, "hoh", 5, 1]], "Bo Diaz": [[1, "risk", -1, 1], [2, "risk", 3, 1]] });
  const l = lab(b, [ep(1, [["Head of Household", "Ann Lee"]]), ep(2)]);
  assert.deepEqual([l.standouts[1].moment, l.standouts[2].moment], ["Won HOH", "At risk"]);
  assert.equal(l.standouts[1].momentLong, "Won the Head of Household competition");
});

test("a moment added by hand is said whole, or as far as a phrase of it goes, or not at all", () => {
  const b = book([
    { key: "helped", name: "Helped another department with its assigned work", unit: "times", short: "Helped another" },
    { key: "praise", name: "Received praise from a charter guest", unit: "times", short: "Received praise" },
    { key: "idol", name: "Got a Hidden Immunity Idol", unit: "times", short: "Got one" },
    { key: "shantay", name: "Stayed in a double shantay, when both queens were kept", unit: "times", short: "Double shantay" },
  ], { "Ann Lee": [[1, "helped", 1, 1], [2, "helped", 1, 1], [2, "praise", 1, 1], [3, "idol", 1, 1], [4, "shantay", 1, 1]] });
  const l = lab(b, [ep(1), ep(2), ep(3), ep(4)]);
  const said = (n) => stripBox(n, [], "", l.standouts[n], (x) => x.split(" ")[0]).moment;
  assert.deepEqual([1, 2, 3, 4].map(said), [null, "Received praise", "Got an Idol", "Double shantay"]);
});

test("a night of scores: the standout's is what they scored, and the box score has the best three, never everybody at each point", () => {
  const b = book([{ key: "judges", name: "Each point at the Judges' Total", unit: "", amount: true, short: "Score" }, { key: "dance", name: "Won the Dance-Off", unit: "times", short: "Won" }], {
    "Ann Lee": [[1, "judges", 3.6, 36]],
    "Bo Diaz": [[1, "judges", 2.75, 27.5]],
    "Cy Roe": [[1, "judges", 3.1, 31]],
    "Di Ito": [[1, "judges", 2, 20], [1, "dance", 1, 1]],
  });
  const l = lab(b, [ep(1)]);
  assert.deepEqual([l.standouts[1].name, l.standouts[1].moment, l.standouts[1].momentLong], ["Ann Lee", "Scored 36", "scored 36 at the Judges' Total"]);
  assert.deepEqual(l.moments[1], [{ label: "Best at the Judges' Total", who: ["Ann 36", "Cy 31", "Bo 27.5"] }, { label: "Won the Dance-Off", who: ["Di"] }]);
});

test("a win the episode already names its winner for isn't listed again; an amount that's no part's score is no moment", () => {
  const b = book([{ key: "daily", name: "Won the Daily Challenge", unit: "times" }, { key: "tip", name: "Each $1,000 of tip share", unit: "", amount: true }, { key: "saved", name: "Saved at the Vote", unit: "times" }], { "Ann Lee": [[1, "daily", 1, 1], [1, "tip", 1, 2]], "Bo Diaz": [[1, "saved", 1, 1]] });
  const told = lab(b, [ep(1, [["Daily Challenge", "Ann Lee"]])]);
  assert.deepEqual(told.moments[1], [{ label: "Saved at the Vote", who: ["Bo"] }]);
  // An episode whose results don't name its winner still has it.
  assert.deepEqual(lab(b, [ep(1)]).moments[1].map((x) => x.label).sort(), ["Saved at the Vote", "Won the Daily Challenge"]);
});
