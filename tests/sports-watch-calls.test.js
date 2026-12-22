// Your calls on the watch along (src/new/sports/watch-yours.tsx callAnswers): each one's words and mark at your moment. A half as it
// goes, ended and tied; one player at his own number, right or wrong only at the final (lane 6 part 61). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
globalThis.React = require("react"); // the screens' modules make elements as they load
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") }, jsx: true });
const { callAnswers } = jiti("../src/new/sports/watch-yours.tsx");
const { gameAsks } = jiti("../src/lib/sports/game-asks.ts");

const sides = [{ id: "21", short: "Eagles", name: "Eagles", abbr: "PHI", color: null, home: false }, { id: "20", short: "Jets", name: "Jets", abbr: "NYJ", color: null, home: true }];
const offers = gameAsks("football/nfl", { sides: sides.map((s) => ({ id: s.id, name: s.short })), most: [{ stat: "PYDS", words: "passing yards", people: [{ id: "espn:1", name: "Hurts", jersey: "1", team: "21" }], line: 213.5 }] });
/** The one answer of `me` to a question, at a moment. */
const mine = (id, answer, at, result = null) => {
  const a = offers.find((o) => o.id === id);
  return callAnswers({ games: [], meId: "me", asks: [{ ...a, game: { answers: [{ userId: "me", name: "You", answer }], result } }] }, at)[0];
};
const play = (period, phi, nyj, kind = "rush") => ({ id: `${period}-${phi}-${nyj}-${kind}`, period, clock: "0:00", kind, text: "", score: { 21: phi, 20: nyj }, final: false });
const at = (o) => ({ sides, score: { 21: 0, 20: 0 }, plays: [], lines: {}, started: true, over: false, period: 1, halftime: false, ...o });

test("the 1st half: how it stands while it's on, how it came out once it's over, neither right nor wrong tied", () => {
  const on = mine("part.h1", "21", at({ period: 2, score: { 21: 7, 20: 3 }, plays: [play(1, 7, 3)] }));
  assert.deepEqual([on.second, on.state], ["Up 4", null]);
  const lost = mine("part.h1", "20", at({ period: 3, score: { 21: 14, 20: 3 }, plays: [play(1, 7, 3), play(2, 7, 3, "end-of-half"), play(3, 14, 3)] }));
  assert.deepEqual([lost.second, lost.state], ["Lost by 4", "wrong"]);
  const tied = mine("part.h1", "20", at({ period: 3, score: { 21: 14, 20: 7 }, plays: [play(2, 7, 7, "end-of-half"), play(3, 14, 7)] }));
  assert.deepEqual([tied.second, tied.state, tied.off], ["Tied, no winner", null, true]);
});

test("one player at his own number: his yards so far, past it nothing yet, then right or wrong at the final", () => {
  const yards = (n) => ({ 1: { PYDS: n } });
  const on = mine("line.PYDS", "over", at({ period: 3, lines: yards(220) }));
  assert.deepEqual([on.label, on.second, on.state, on.about], ["214 or more", "220 yds so far", null, "Hurts passing yards"], "yards can go back: no tick before the end");
  assert.deepEqual(on.toward, { now: 220, line: 213.5, under: false });
  const over = at({ period: 4, over: true, lines: yards(209) });
  assert.deepEqual([mine("line.PYDS", "over", over).state, mine("line.PYDS", "under", over).state], ["wrong", "right"]);
  // The engine's word at the final, where the read has it.
  const said = mine("line.PYDS", "over", over, { right: ["over"], value: 214 });
  assert.deepEqual([said.state, said.second], ["right", "214 yds"]);
  // Behind live, nothing read of him at your moment: no number, never "0 yds".
  assert.equal(mine("line.PYDS", "over", at({ lines: {} })).second, null);
});
