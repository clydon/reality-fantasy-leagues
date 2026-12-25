// Tonight's "Before you watch", its line and what's on its list (src/new/show/strip.tsx plateWords, strip-night.ts askGroups). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { plateWords } = jiti("../src/new/show/strip.tsx");
const { askGroups } = jiti("../src/new/show/strip-night.ts");
const { showWords } = jiti("../src/lib/game/show-words.ts");

const row = (o) => ({ key: "k", leagueId: "L1", name: "Pool Party", colour: "#fff", tab: "pool", kind: "pick", faces: [], open: 0, due: false, locked: false, ...o });
const say = (...g) => plateWords(g).replace(/ /g, " ");
const riley = { id: "r", name: "Riley", photo: null };

test("the plate's line: what's left, else what's true, never All set over a pick that never went in", () => {
  assert.equal(say(row({ open: 1 }), row({ kind: "ask", due: true })), "2 to set");
  assert.equal(say(row({ faces: [riley] })), "All set");
  assert.equal(say(row({ faces: [riley], locked: true }), row({ kind: "none" })), "Nothing to do");
  assert.equal(say(row({ locked: true }), row({ kind: "none" })), "Nothing went in for Pool Party");
  assert.equal(say(row({ locked: true }), row({ kind: "lineup", locked: true, name: "Rivals" })), "Nothing went in for 2 games");
  assert.equal(say(row({ kind: "none" })), "Nothing to do");
  // Behind, this week shut and a later one still open: all set once it's in (it can still be changed), one to set until it is.
  const later = (must) => row({ kind: "lineup", faces: [riley], locked: true, ahead: { words: "Ep 5’s lineup", must, verb: "Set", at: null } });
  assert.equal(say(later(false)), "All set");
  assert.equal(say(later(true)), "1 to set");
});

test("questions, bets, calls and a twist are on the list for their episode", () => {
  const show = { header: { seasonId: "s", show: { kind: "competition" } }, words: showWords(null, null), play: [{ leagueId: "Q", name: "Called It" }, { leagueId: "C", name: "Weekly Calls 2", call: { episode: 6, made: 2, of: 2 } }] };
  const m = (o) => ({ leagueId: "Q", leagueName: "Called It", kind: "questions", text: "Answer 4 questions", episode: 6, ...o });
  const rows = askGroups(show, 6, [m(), m({ kind: "calls", leagueId: "W", leagueName: "Weekly Calls", text: "Make this week's two calls" }), m({ kind: "pick" }), m({ episode: 7 })]);
  assert.deepEqual(rows.map((r) => [r.kind, r.name, r.note, r.due]), [["ask", "Called It", "Answer 4 questions", true], ["ask", "Weekly Calls", "Make this week's two calls", true], ["ask", "Weekly Calls 2", "Your calls are in", false]]);
});
