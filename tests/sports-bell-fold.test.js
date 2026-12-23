// The bell's lines about one matchup's end, one row (src/lib/sports/bell-fold.ts; lane 6 parts 12 and 65): held, how many results are hidden;
// the morning after, to someone who never came back to the game, that they're there to see. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { foldNotes, matchupOver } = jiti("../src/lib/sports/bell-fold.ts");
const { finalPush, squaresEndPush, waitedLine, weekResultPush } = jiti("../src/lib/sports/game-push.ts");

const game = { sides: [{ id: "2", short: "Bills", score: 27, winner: true }, { id: "12", short: "Chiefs", score: 24, winner: false }] };
const ON = { event: "96281", name: "Bills at Chiefs", link: "/league/football/nfl/game/96281" };
const callHeld = finalPush({ shape: "call", game, pick: { mine: "2", words: "Bills", outcome: "right", side: true }, seats: [] }).held;
const fewHeld = finalPush({ shape: "week", week: "Pick a few on Bills at Chiefs", right: 1, of: 3, seats: [] }).held;
const squaresHeld = squaresEndPush({ game: "Bills at Chiefs", name: "Squares", won: [], leader: null }).held;
const note = (line, more = {}) => ({ ...line, link: "/show/s/game/g", unread: false, type: "sportsFinal", ...more });
const TOLD = /right|wrong|won|\d+ to \d+|\d(st|nd|rd|th)\b/i;

test("held, one matchup's lines that say the same are one row; others, and a line on its own, keep their words", () => {
  const rows = foldNotes([note(callHeld, { held: true }), note({ title: "Riley joined", body: "" }, { type: "memberJoined" }), note(callHeld, { held: true, unread: true }), note(squaresHeld, { held: true })]);
  assert.deepEqual(rows.map((r) => [r.title, r.body, r.unread]), [
    ["Bills at Chiefs is over", "2 results hidden", true],
    ["Riley joined", "", false],
    ["Bills at Chiefs is over", "Squares · your result is hidden", false],
  ]);
  // The result itself never folds here.
  assert.equal(foldNotes([note({ title: "You were right: Bills won", body: "27 to 24" }), note({ title: "You were right: Bills won", body: "27 to 24" })]).length, 2);
});

test("which matchup a held line is about, by the words every final's keeps", () => {
  assert.deepEqual(matchupOver({ ...callHeld, events: ["96281"] }, "football/nfl"), ON);
  assert.deepEqual(matchupOver({ ...squaresHeld, events: ["96281"] }, "football/nfl"), ON);
  assert.deepEqual(matchupOver({ ...fewHeld, events: ["96281"] }, "football/nfl"), ON);
  assert.deepEqual(matchupOver({ ...callHeld, wait: { events: ["96281"], morning: 1 } }, "football/nfl"), ON);
  assert.equal(matchupOver({ title: "Results ready: Week 12 picks", events: ["1", "2"] }, "football/nfl"), null);
  assert.equal(matchupOver({ title: "Results ready: Week 12 picks", events: ["1"] }, "football/nfl"), null);
  assert.equal(matchupOver(null, "football/nfl"), null);
});

test("the morning after, to someone who never came back: one line a matchup, there to see, never how it went (lane 6 part 65)", () => {
  const morning = (held) => note(waitedLine(held), { held: true, waited: true, on: ON, unread: true });
  assert.deepEqual([morning(callHeld).title, morning(callHeld).body], ["Bills at Chiefs is over", "Your pick is in"]);
  assert.deepEqual(foldNotes([morning(callHeld), morning(callHeld), morning(callHeld)]).map((r) => [r.title, r.body, r.link]), [["Bills at Chiefs is over", "Your picks are in", ON.link]]);
  const all = foldNotes([morning(squaresHeld), morning(callHeld), morning(fewHeld)]);
  assert.deepEqual(all.map((r) => [r.title, r.body]), [["Bills at Chiefs is over", "3 results are in"]]);
  // A season's week and a week's picks, said the same way, each its own.
  const week = weekResultPush({ week: "Week 4", name: "Couch Cup", over: false, place: 2, tied: false, standing: "2nd", h2h: null, cats: null }).held;
  const lines = [callHeld, squaresHeld, fewHeld, week, finalPush({ shape: "week", week: "Week 12 picks", right: 5, of: 7, seats: [] }).held].map(waitedLine);
  assert.deepEqual(lines.map((l) => l.body), ["Your pick is in", "Squares · your result is in", "Your result is in", "Couch Cup · your result is in", "Your result is in"]);
  assert.ok(!lines.some((l) => /hidden/.test(l.body) || TOLD.test(`${l.title} ${l.body}`.replace(/Week \d+/g, ""))));
});
