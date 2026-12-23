// What a full research answer says, before it's filed as results (src/lib/game/formats/answer-says.js): "unknown" is couldn't tell, never
// "didn't happen". An answer that couldn't tell anything is no answer (db/episode-research.js isBlankAnswer: a failed try, asked again), and
// nobody left only when it says so (community-results.ts withNobodyOut). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
require("./harness/fake-research-db.js").stubEmbeddings();
const { saysNobodyLeft, saysAnything } = require("../src/lib/game/formats/answer-says.js");
const R = require("../db/episode-research.js");
const Formats = require("../src/lib/game/formats/index.js");
const { termsFor } = require("../db/wiki-sync.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { withNobodyOut } = jiti("../src/lib/server/community-results.ts");

const CREW = ["Ada Lovelace", "Grace Hopper", "Alan Turing"];
/** A person's entry, with every question answered `v`. */
const all = (v, o = {}) => (name) => ({ name, leftTheGame: v, exitMethod: null, lateArrival: v, kissed: v, timesDrunk: v === "no" ? 0 : null, notableTwist: null, sources: ["https://example.com"], confidence: "low", ...o });

test("nobody left: only when the answer says so of everyone, or in so many words", () => {
  assert.equal(saysNobodyLeft({ castaways: CREW.map(all("no")) }), true);
  // Below Deck 13's Episode 6, asked half an hour after it aired: "unknown" of everyone, and the same of the episode.
  assert.equal(saysNobodyLeft({ castaways: CREW.map(all("unknown")), formatState: { wentHomeAs: "unknown" } }), false);
  const one = CREW.map(all("no"));
  one[1].leftTheGame = "unknown";
  assert.equal(saysNobodyLeft({ castaways: one }), false, "one it couldn't tell about might have");
  assert.equal(saysNobodyLeft({ castaways: one, formatState: { wentHomeAs: "nobody" } }), true, "in so many words");
  one[1].leftTheGame = "yes";
  assert.equal(saysNobodyLeft({ castaways: one, formatState: { wentHomeAs: "nobody" } }), false, "someone left, whatever else it says");
  for (const none of [null, undefined, {}, { castaways: [] }, { castaways: "x" }, "x"]) assert.equal(saysNobodyLeft(none), false);
});

test("an answer that couldn't tell anything isn't one; a single no, 0 or name is", () => {
  assert.equal(saysAnything({ castaways: CREW.map(all("unknown")) }), false);
  assert.equal(saysAnything({ castaways: CREW.map(all("unknown", { notableTwist: "Only previews so far.", confidence: "high" })), summary: "Previews" }), false, "a note about not finding it, a summary, are no results");
  assert.equal(saysAnything({ castaways: [...CREW.slice(1).map(all("unknown")), all("unknown", { kissed: "no" })("Ada Lovelace")] }), true);
  assert.equal(saysAnything({ castaways: [all("unknown", { timesDrunk: 0 })("Ada Lovelace")] }), true, "0 is an answer");
  assert.equal(saysAnything({ castaways: [all("unknown", { guests: [] })("Ada Lovelace")] }), false, "an empty list isn't");
  assert.equal(saysAnything({ castaways: [all("unknown", { guests: ["a guest"] })("Ada Lovelace")] }), true);
  for (const none of [null, {}, { castaways: [] }]) assert.equal(saysAnything(none), false);
});

test("a pasted or fetched answer: blank as our own question comes back unfilled; one that can't be read isn't called blank", () => {
  // The question's own JSON, as asked: every field at its placeholder until the answer fills it in.
  const ctx = { showName: "My Show", showSlug: "my-show", season: 1, episodeNumber: 6, castNames: CREW, terms: termsFor({}).terms, format: Formats.formatFor("survivor"), domains: [] };
  const answer = (edit) => {
    const skel = R.pasteSkeleton(ctx, []);
    skel.castaways = skel.castaways.map((c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, k === "name" ? v : k === "sources" ? ["https://example.com"] : k === "confidence" ? "low" : typeof v === "string" && /yes|no|unknown/.test(v) ? "unknown" : null])));
    edit?.(skel);
    return JSON.stringify(skel);
  };
  assert.equal(R.isBlankAnswer(answer()), true);
  assert.ok(answer().length > 1500, "it's as long as any");
  assert.equal(R.isBlankAnswer("Here is what I found:\n```json\n" + answer() + "\n```\nLet me know!"), true, "in a chat's fence");
  assert.equal(R.isBlankAnswer(answer((s) => (s.castaways[2].leftTheGame = "no"))), false);
  assert.equal(R.isBlankAnswer(answer((s) => (s.castaways[0].foundAdvantage = "yes"))), false);
  // What reading it refuses says why itself.
  for (const text of ["", null, "I couldn't find anything about that episode.", "{ not json", '{"castaways": []}', '{"found": false}']) assert.equal(R.isBlankAnswer(text), false);
});

test("filed: nobody went home only when it's said, on a show people leave, with nobody named", () => {
  const exits = { exitMethods: ["Fired", "Quit"] };
  const none = [{ kind: "noexit", castawayName: "", confidence: "high" }];
  assert.deepEqual(withNobodyOut([], exits, true), none);
  assert.deepEqual(withNobodyOut([], exits, false), [], "it couldn't tell: nothing's said of who left");
  const moment = { kind: "event", castawayName: "Ada Lovelace", eventType: "kissed", confidence: "high" };
  assert.deepEqual(withNobodyOut([moment], exits, true), [moment, ...none]);
  assert.deepEqual(withNobodyOut([moment], exits, false), [moment]);
  const left = { kind: "elimination", castawayName: "Ada Lovelace", method: "Fired", confidence: "high" };
  assert.deepEqual(withNobodyOut([left], exits, true), [left]);
  assert.deepEqual(withNobodyOut([moment], { exitMethods: [] }, true), [moment], "nobody ever leaves it");
  assert.deepEqual(withNobodyOut([moment], null, true), [moment]);
});
