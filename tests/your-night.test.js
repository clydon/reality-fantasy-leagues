// "Your night" (src/lib/game/your-night.ts; docs/design-round/your-night-spec.md): a line a game, the sentence over them, a run told as one, and
// which games' own slides are left out of the tap through. Pure. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { nightLine, nightLines, nightSays, runLines, linesShown } = jiti("../src/lib/game/your-night.ts");
const { rankedHead } = jiti("../src/lib/game/night-words.ts");

/** A game's slide: your place and total before and after, against others at theirs. */
function slide(id, before, after, o = {}) {
  const seat = (you, b, a, k) => ({ playerId: `${id}-${k}`, userId: null, name: you ? "You" : `P${k}`, you, before: { place: b[0], rank: String(b[0]), total: b[1] }, after: { place: a[0], rank: String(a[0]), total: a[1] } });
  const rows = [seat(true, before, after, 0), ...(o.others ?? [[[2, 1], [2, 2]]]).map(([b, a], i) => seat(false, b, a, i + 1))];
  return { leagueId: id, name: o.name ?? id, lineup: null, game: o.game ?? null, match: o.match ?? null, night: o.night ?? null, ...(o.answers ? { answers: o.answers } : {}), table: { leagueId: id, gameName: id, rows, ...(o.unit ? { unit: o.unit } : {}) } };
}
const night = (head, standing = "", cost = false) => ({ head, body: standing, standing, cost, bench: null, claim: null });

test("a line says the night's news and leaves the place to its number", () => {
  const plain = nightLine(slide("Outlast", [4, 25], [4, 29], { night: night("still 4th", "+4 points · 1 point behind 2nd") }));
  assert.deepEqual([plain.what, plain.place, plain.was, plain.quiet], ["+4 points · 1 behind 2nd", 4, null, false]);
  assert.equal(nightLine(slide("Fantasy", [4, 5], [6, 19], { match: { words: "You lost to Ivy by 4" }, night: night("you lost to Ivy by 4 points", "Down to 6th · You 14, Ivy 18") })).what, "Lost to Ivy, 14 to 18");
  assert.equal(nightLine(slide("Fantasy", [5, 36], [5, 39], { match: { words: "You and Rex tied" }, night: night("you and Rex tied", "Still 5th · You 3, Rex 3") })).what, "Tied with Rex, 3 to 3");
  assert.equal(nightLine(slide("Fantasy", [4, 5], [6, 19], { match: { words: "You lost to Ivy by 4" } })).what, "You lost to Ivy by 4");
  assert.equal(nightLine(slide("Sheet", [1, 15], [1, 18], { night: night("2 of 4 right", "Still 1st · 11 points ahead of Ada") })).what, "2 of 4 right · 11 ahead of Ada");
  assert.equal(nightLine(slide("Pool", [1, 5], [1, 6], { game: { title: "Rachael stayed", line: "6 in a row", streak: { from: 5, to: 6 } } })).what, "Rachael stayed · 6 in a row");
  assert.equal(nightLine(slide("Pool", [1, 5], [1, 6], { game: { title: "Christopher stayed", line: "We guessed for you · 2 lives left", guessed: true, streak: { from: 5, to: 6 } } })).what, "Christopher stayed · We guessed for you", "our guess said whole, the lives on its own slide");
  assert.equal(nightLine(slide("Bets", [2, 595], [2, 640], { unit: "bank", night: night("+45", "Still 2nd · 1,194 behind Rex") })).what, "+45 · 1,194 behind Rex");
});

test("a ranking's night is what it earned you, never that yours went home; the gap goes where both don't fit", () => {
  const answers = [{ plain: true, said: "Dicko", amount: "+18" }, { plain: true, said: "Gamble", amount: "+17" }];
  assert.equal(rankedHead("your 1st went home", answers), "+35 for calling Dicko and Gamble");
  assert.equal(rankedHead("Danny went home", answers), "Danny went home");
  assert.equal(nightLine(slide("Ranks", [3, 56], [2, 91], { answers, night: night("your 1st went home", "Up to 2nd · 6 points behind Ivy") })).what, "+35 points · 6 behind Ivy");
  assert.equal(nightLine(slide("Lineup", [3, 69], [3, 80], { night: night("still 3rd", "+11 points · 10.5 points behind Riley in 2nd") })).what, "+11 points · 10.5 behind Riley");
});

test("the place before is there only when it changed, and never from before anyone had one", () => {
  assert.equal(nightLine(slide("A", [3, 25], [2, 29])).was, 3);
  assert.equal(nightLine(slide("A", [2, 25], [2, 29])).was, null);
  assert.equal(nightLine(slide("A", [1, 0], [2, 3], { others: [[[1, 0], [1, 5]]] })).was, null, "a game's first results");
});

test("nobody scored yet: no place; alone: none either", () => {
  const bingo = nightLine(slide("Bingo", [1, 0], [1, 0], { unit: "lines", others: [[[1, 0], [1, 0]]] }));
  assert.deepEqual([bingo.what, bingo.place, bingo.quiet], ["No lines yet", null, true]);
  assert.equal(nightLine(slide("Solo", [1, 4], [1, 9], { others: [] })).place, null);
  const calls = slide("Calls", [1, 0], [1, 0], { others: [[[1, 0], [1, 0]]], night: night("Manaaki, one of your final three, is out", "Points come at the end", true) });
  assert.deepEqual([nightLine(calls).what, nightLine(calls).cost, nightLine(calls).quiet], ["Manaaki, one of your final three, is out", true, false]);
});

test("a slide that would only say its line again is quiet; one with news at nothing isn't", () => {
  assert.equal(nightLine(slide("Bets", [1, 730], [1, 730], { unit: "bank", game: { title: "No bets this time", line: "" } })).quiet, true);
  assert.equal(nightLine(slide("Sheet", [2, 5], [2, 5], { night: night("0 of 4 right", "Still 2nd") })).quiet, false);
  assert.equal(nightLine(slide("Bets", [2, 730], [1, 730], { unit: "bank" })).quiet, false);
});

test("one game has no slide of its own", () => {
  assert.equal(nightLines([slide("A", [1, 1], [1, 2])]).length, 0);
  assert.equal(nightLines([slide("A", [1, 1], [1, 2]), slide("B", [2, 1], [1, 2])]).length, 2);
  assert.equal(nightLines(undefined).length, 0);
});

test("the sentence answers how you did: what moved, then the rest", () => {
  const at = (id, was, place, o) => slide(id, [was, 5], [place, 9], { others: [[[9, 1], [9, 2]]], ...o });
  const says = (...xs) => nightSays(nightLines(xs));
  const tie = (id, was, place) => slide(id, [was, 5], [place, 9], { others: [[[place, 1], [place, 9]]] });
  assert.deepEqual(says(at("Outlast", 3, 2), at("Bets", 1, 1)), { big: "Up to 2nd in Outlast", rest: "First in Bets" });
  assert.deepEqual(says(at("Outlast", 3, 2), at("Bets", 2, 1), at("Pool", 1, 4)), { big: "Up in two games", rest: "First in Bets · down to 4th in Pool" });
  // The one that went up to 1st is counted with the others, so the words and the lines add up.
  assert.deepEqual(says(at("Outlast", 3, 1), at("Bets", 1, 1), at("Pool", 1, 1)), { big: "Up to 1st in Outlast", rest: "First in all three" });
  assert.deepEqual(says(at("Outlast", 3, 1), at("Bets", 2, 2)), { big: "Up to 1st in Outlast", rest: "" });
  // The best true thing leads, and a tie is said as one.
  assert.deepEqual(says(at("Fantasy", 4, 6), at("Cap", 1, 1), at("Sheet", 1, 1), tie("Pool", 1, 1)), { big: "First in two of your four games", rest: "Tied first in Pool · down to 6th in Fantasy" });
  assert.deepEqual(says(at("Fantasy", 4, 4), tie("Pool", 1, 1)), { big: "Tied first in Pool", rest: "No places changed" });
  assert.deepEqual(says(at("Outlast", 1, 1), at("Bets", 1, 1)), { big: "First in both", rest: "No places changed" });
  assert.deepEqual(says(at("Outlast", 2, 3), at("Bets", 4, 4)), { big: "Down to 3rd in Outlast", rest: "" });
  assert.deepEqual(says(at("Outlast", 2, 2), at("Bets", 4, 4)), { big: "No places changed", rest: "Best: 2nd in Outlast" });
  const nothing = slide("A", [2, 5], [2, 5]);
  assert.deepEqual(says(nothing, { ...nothing, leagueId: "B" }), { big: "A quiet night", rest: "Nothing of yours happened in your two games" });
});

test("several episodes in a row, as one: from before the first to after the last", () => {
  const ep = (was, place, from, to) => slide("Outlast", [was, from], [place, to], { night: night("up", "+4 points · 3 points behind Rex") });
  const other = (from, to) => slide("Bets", [1, from], [1, to]);
  const [out, bets] = runLines([[ep(4, 3, 10, 14), other(5, 5)], [ep(3, 3, 14, 15), other(5, 5)], [ep(3, 2, 15, 20), other(5, 5)]]);
  assert.deepEqual([out.was, out.place, out.points, out.what], [4, 2, 10, "+10 points · 3 behind Rex"]);
  assert.deepEqual([bets.was, bets.quiet], [null, true]);
  // Down and back up is no change.
  assert.equal(runLines([[ep(2, 4, 1, 2), other(1, 2)], [ep(4, 2, 2, 9), other(2, 3)]])[0].was, null);
});

test("past ten lines, the ones that changed are kept, in their own order", () => {
  const lines = nightLines(Array.from({ length: 13 }, (_, i) => slide(`G${i}`, [i === 12 ? 3 : 2, 5], [2, i < 4 ? 5 : 9])));
  const { shown, more } = linesShown(lines);
  assert.equal(more, 3);
  assert.equal(shown.length, 10);
  assert.equal(shown.at(-1).leagueId, "G12");
});
