// Early access's two questions (src/lib/server/early-access.ts answersFrom): what an answer must say before it's saved. At least
// one show (names once each, whatever their case or spacing, within the limits), a place we know, and "Somewhere else" said in
// their words or not at all. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { answersFrom } = jiti("../src/lib/server/early-access.ts");
const { heardLabel, SHOWS_MAX, SHOW_MAX } = jiti("../src/lib/early-access.ts");

const refused = (body, status = 400) => assert.throws(() => answersFrom(body), (e) => e.status === status);

test("an answer: its shows once each, tidied, and where they heard", () => {
  assert.deepEqual(answersFrom({ shows: ["  Love   Island ", "love island", "Survivor", ""], heard: "friend" }), { shows: ["Love Island", "Survivor"], heard: "friend", heardOther: null });
});

test("Somewhere else keeps their words; any other place drops them", () => {
  assert.deepEqual(answersFrom({ shows: ["NFL"], heard: "other", heardOther: "  a group   chat " }), { shows: ["NFL"], heard: "other", heardOther: "a group chat" });
  assert.equal(answersFrom({ shows: ["NFL"], heard: "other", heardOther: "   " }).heardOther, null);
  assert.equal(answersFrom({ shows: ["NFL"], heard: "reddit", heardOther: "ignored" }).heardOther, null);
});

test("refused: no show, too many or too long, a place we don't know, a bad shape", () => {
  refused({ shows: [], heard: "friend" });
  refused({ shows: ["  "], heard: "friend" });
  refused({ heard: "friend" });
  refused({ shows: "Survivor", heard: "friend" });
  refused({ shows: [1], heard: "friend" });
  refused({ shows: Array.from({ length: SHOWS_MAX + 1 }, (_, i) => `Show ${i}`), heard: "friend" });
  refused({ shows: ["x".repeat(SHOW_MAX + 1)], heard: "friend" });
  refused({ shows: ["Survivor"], heard: "carrier pigeon" });
  refused({ shows: ["Survivor"] });
  refused({ shows: ["Survivor"], heard: "other", heardOther: "x".repeat(81) });
  refused(null);
});

test("a place's words: the label, or Somewhere else in their words", () => {
  assert.equal(heardLabel("tiktok"), "TikTok");
  assert.equal(heardLabel("other", "A podcast"), "A podcast");
  assert.equal(heardLabel("other", null), "Somewhere else");
});
