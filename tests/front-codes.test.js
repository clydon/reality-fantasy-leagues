// The front page's first box and its one line (src/front2/yours/codes.js, line.js): a show or a friend's code, and whether there's a game on.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const esbuild = require("esbuild");
const load = (f) => {
  const m = { exports: {} };
  const js = esbuild.buildSync({ entryPoints: [path.join(__dirname, "..", "src", "front2", f)], bundle: true, write: false, format: "cjs", platform: "node" }).outputFiles[0].text;
  const page = { matchMedia: () => ({ matches: false }), location: { hash: "" }, document: { readyState: "loading" }, addEventListener() {}, innerWidth: 390, innerHeight: 844 };
  new Function("module", "exports", ...Object.keys(page), js)(m, m.exports, ...Object.values(page));
  return m.exports;
};
const { codeOf, doorOf } = load("yours/codes.js");
const { ours } = load("kit/shows.js");
const { shows } = require("../src/front2/shows.json");
const { tonight } = load("yours/line.js");

test("a couch's or a game's six are a code, and Join comes first", () => {
  for (const t of ["KQ7RMX", "kq7rmx", " Kq7rmx ", "ABCDEF", "BCDFGH", "A2B3C4"]) assert.ok(codeOf(t)?.first, t);
  assert.equal(doorOf(codeOf("kq7rmx")), "https://gameyourshow.com/join/KQ7RMX");
});

test("a show of six letters is a show first, with the code offered after", () => {
  for (const t of ["Scrubs", "Arcane"]) assert.equal(codeOf(t)?.first, false, t);
  assert.equal(codeOf("Narcos"), null, "no code has an O in it");
  assert.ok(!codeOf("SCRUBS", { known: true }).first);
});

test("anything else is only a show", () => {
  for (const t of ["", "Survivor", "Below Deck", "Lost", "24", "KQ7RM", "KQ7RMX2", "O0I1AB", "the pitt"]) assert.equal(codeOf(t), null, t);
});

test("four letters are nothing till there are rooms; then a show we know still wins", () => {
  assert.equal(codeOf("KQRM"), null);
  assert.deepEqual(codeOf("KQRM", { rooms: true }), { code: "KQRM", room: true, first: true });
  assert.equal(codeOf("RPDR", { rooms: true, known: true }).first, false);
  assert.equal(doorOf(codeOf("KQRM", { rooms: true })), "https://gameyourshow.com/KQRM");
  assert.equal(codeOf("LOST", { rooms: true }), null);
});
test("a private lobby's four have an S or a V in them, and are its own whether there are rooms or not", () => {
  for (const t of ["KQSM", "kvrm"]) assert.deepEqual(codeOf(t), { code: t.toUpperCase(), room: true, first: true });
  assert.equal(doorOf(codeOf("KSRM")), "https://gameyourshow.com/KSRM");
  assert.equal(codeOf("KSRM", { known: true }).first, false);
});

test("what fans call a show is that show, before it's anybody's code", () => {
  for (const [t, key] of Object.entries({ RPDR: "dragrace", gbbo: "bakeoff", TAR: "amazingrace", DWTS: "dwts", LIB: "loveisblind", bb: "bigbrother", AGT: "americasgottalent", MAFS: "marriedatfirstsight" })) assert.equal(ours(t, shows)?.key, key, t);
});

test("somebody who's said it's a code is believed", () => assert.ok(codeOf("Arcane", { asked: true }).first));

test("the line: on now, within the hour, and otherwise nothing", () => {
  const at = 30_000_000;
  const games = [[at, "Houston", "Philadelphia"], [at + 180, "Buffalo", "Denver"], [at + 5000, null, null]];
  const is = (m) => tonight((at + m) * 6e4, games);
  assert.equal(is(-61), null);
  assert.deepEqual([is(-40).on, is(-40).mins, is(-40).away], [false, 40, "Houston"]);
  assert.ok(is(1).on && is(1).home === "Philadelphia");
  assert.equal(is(185).away, "Buffalo", "the later of two");
  assert.equal(is(400), null);
  assert.equal(is(5001).away, null, "a play-off nobody's known in yet: the phone asks");
});
