// What do I do, what's due, where do I go: the words of a show's Games tab and strip (docs/design-round/games-due-spec.md).
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { nightCell } = jiti("../src/new/show/card-words.ts");
const { missedWords } = jiti("../src/new/show/strip.tsx");
const { thenWords } = jiti("../src/new/show/pick-words.ts");
const { swapsNow, swapWhy, likeSays } = jiti("../src/new/show/if-you-like.tsx");
const { putAway } = jiti("../src/lib/server/likes.ts");
const { missedHere } = jiti("../src/lib/hub/missed.ts");
const { swapAway } = jiti("../src/lib/server/season-waivers.ts");
const { showWords } = jiti("../src/lib/game/show-words.ts");

test("what follows the first move, in one line", () => {
  const r = (verb, game) => ({ verb, game });
  assert.equal(thenWords([]), null);
  assert.equal(thenWords([r("Set your lineup", "Lineup League")]), "Then set your lineup · Lineup League");
  assert.equal(thenWords([r("Set your lineup", "Rivals"), r("Answer 4 questions", "Called It")]), "Then 2 more games: Rivals and Called It");
  assert.equal(thenWords(["A", "B", "C"].map((x) => r("Pick", x))), "Then 3 more games: A, B and C");
  // One number of one thing: games, and the names and the others add up to it. Two moves in the one game are one game.
  assert.equal(thenWords(["A", "B", "C", "D", "D"].map((x) => r("Pick", x))), "Then 4 more games: A, B and 2 others");
  assert.equal(thenWords([r("Pick", "D"), r("Pick", "D"), r("Pick", "D")]), "Then 3 more in D");
  // Two games of one name are two.
  const g = (game, leagueId) => ({ verb: "Pick", game, leagueId });
  assert.equal(thenWords([g("A", 1), g("A", 2), g("B", 3), g("B", 4), g("C", 5)]), "Then 5 more games: A, B and 3 others");
  assert.equal(thenWords([g("A", 1), g("A", 2)]), "Then 2 more games: A and 1 other");
  // And the game the first move is in isn't another.
  assert.equal(thenWords([g("A", 1), g("B", 2), g("C", 3)], 1), "Then 2 more games: B and C");
});

test("a night closed with nothing in: what, which game, what's next", () => {
  const show = { words: showWords(null, null) };
  const g = (o) => ({ kind: "pick", name: "Pool Party", faces: [], locked: true, open: 0, due: false, ...o });
  assert.equal(missedWords(show, 6, [g({ faces: [{}] }), g({ kind: "none", locked: false })]), null);
  assert.deepEqual(missedWords(show, 6, [g()]), { title: "No pick for Ep 6", line: "Pool Party closed at airtime · your next pick opens after Ep 6's results" });
  assert.deepEqual(missedWords(show, 6, [g(), g({ kind: "lineup", name: "Rivals" })]), { title: "Nothing went in for 2 games", line: "They closed at airtime · your next lineup opens after Ep 6's results" });
  // Closed because you said you'd started; and nothing opens after the last one.
  assert.equal(missedWords(show, 6, [g()], "watching").line, "Pool Party closed when you started watching · your next pick opens after Ep 6's results");
  assert.equal(missedWords({ ...show, header: { episodeCount: 6 } }, 6, [g()]).line, "Pool Party closed at airtime");
});

test("the last episode, for a column of games", () => {
  const last = (words) => ({ ep: 5, words, tone: "flat", moved: 0, unit: "pts", best: null, vs: null, score: null, pick: null });
  const say = (words, x) => (({ text, mark }) => mark ?? text)(nightCell(last(words), x));
  assert.deepEqual([say("+3", { kind: "points" }), say("0", { kind: "points" }), say("Won it", { kind: "week" }), say("Out", { kind: "points" })], ["+3", "0", "Won", "Out"]);
  assert.deepEqual([say("Stayed", { kind: "night" }), say("Went home", { kind: "night" }), say("No pick", { kind: "night" })], ["right", "wrong", "–"]);
  assert.deepEqual([say("W", { kind: "result" }), say("−1 life", { kind: "lives" }), say("No lives lost", { kind: "lives" })], ["W", "−1", "0"]);
  assert.deepEqual([say("+1", { kind: "points", calls: 1 }), say("0", { kind: "points", calls: 0 }), say("+12", { kind: "points", money: true }), say("+1 line", { kind: "lines", lines: 2 })], ["+1", "0", "+$12", "+2"]);
});

const who = (id, name, points) => ({ id, name, points });
const swap = (o = {}) => ({ left: 1, of: 1, every: 3, first: [], ...o });
const turn = (o = {}) => ({ open: true, after: 6, places: [], swaps: swap(), team: [who("a", "Jenna", 6), who("b", "Kilby", 9)], free: [who("c", "Ori", 8), who("d", "Mike", 7), who("e", "Linnea", 2)], ...o });
const place = (o) => ({ out: who("z", "Brady", 5), now: null, swap: false, how: null, asked: null, first: [], beat: null, ...o });

test("if you like: only what costs nothing to leave, and never what's due", () => {
  assert.equal(swapsNow([{ turn: turn() }]).length, 1);
  assert.equal(swapsNow([{ turn: turn({ places: [place()] }) }]).length, 0, "a place empty is due");
  assert.equal(swapsNow([{ turn: turn({ swaps: swap({ left: 0 }) }) }, { turn: turn({ swaps: null }) }, { turn: turn({ open: false }) }, { turn: turn({ swaps: swap({ away: true }) }) }, { turn: null }]).length, 0);
  // Somebody who uses them hears what makes it worth a look; whoever's just come in for them isn't one of the free.
  assert.equal(swapWhy(turn()), null);
  assert.equal(swapWhy(turn({ swaps: swap({ uses: true }) })), "2 free have more points than Jenna");
  assert.equal(swapWhy(turn({ swaps: swap({ uses: true }), places: [place({ now: who("c", "Ori", 8), how: "you" })] })), "1 free has more points than Jenna");
});

test("put away: for that turn; three with none used since and it stops by itself, till one's used", () => {
  const away = (...ns) => new Set(ns.map((n) => `swap:${n}`));
  assert.equal(swapAway(6, -1, away()), false);
  assert.equal(swapAway(6, -1, away(6)), true);
  assert.equal(swapAway(6, -1, away(3)), false, "the next one brings it back");
  assert.equal(swapAway(6, -1, away(3, 4, 5)), true);
  assert.equal(swapAway(6, 5, away(2, 3, 4)), false, "one used since starts it again");
});

test("trivia and calls: what they're called, and three put away since you last did one stops them", () => {
  const words = showWords(null, null);
  assert.equal(likeSays({ kind: "trivia", episode: null }, words).what, "this week’s trivia");
  assert.equal(likeSays({ kind: "trivia", episode: 5 }, words).title, "Trivia on Ep 5");
  assert.equal(likeSays({ kind: "calls", episode: 6 }, words).what, "call what happens in Ep 6");
  const at = (d) => new Date(Date.UTC(2026, 11, d));
  const away = (...days) => days.map((d) => ({ what: `calls:${d}`, at: at(d) }));
  assert.equal(putAway("calls:9", [], null), false);
  assert.equal(putAway("calls:9", away(9), at(20)), true, "this one's put away, whenever you last made any");
  assert.equal(putAway("calls:9", away(5, 6), null), false, "the next episode brings it back");
  assert.equal(putAway("calls:9", away(5, 6, 7), null), true);
  assert.equal(putAway("calls:9", away(5, 6, 7), at(6)), false, "one made since starts it again");
});

test("Home, a pick that never went in: said once it's closed, and not to somebody it isn't true of", () => {
  const home = (o = {}) => ({ show: { kind: "competition", terms: {} }, games: [{ leagueId: "P", name: "Pool Party" }], upNext: { number: 6, live: true }, latestAired: 6, seenThrough: 5, episodeCount: 13, progress: [{ leagueId: "P", episode: 6, label: "picked", people: [{ userId: "jo", done: false }, { userId: "al", done: true }] }], ...o });
  const game = (o = {}) => [{ leagueId: "P", life: "on", ...o }];
  assert.deepEqual(missedHere(home(), [], game(), "jo"), { title: "Pool Party: no pick for Ep 6", line: "The next opens after its results" });
  assert.equal(missedHere(home({ episodeCount: 6 }), [], game(), "jo").line, null, "nothing opens after the last");
  const guessed = home();
  guessed.progress = guessed.progress.map((p) => ({ ...p, people: p.people.map((y) => (y.userId === "jo" ? { ...y, guessed: true } : y)) }));
  assert.equal(missedHere(guessed, [], game(), "jo").title, "Pool Party: we guessed your pick for Ep 6", "a game that guesses for her says so");
  assert.equal(missedHere(home(), [], game(), "al"), null, "hers went in");
  assert.equal(missedHere(home(), [{ leagueId: "P" }], game(), "jo"), null, "still open to her");
  assert.equal(missedHere(home(), [], game({ out: true }), "jo"), null, "out of the pool");
  assert.equal(missedHere(home(), [], undefined, "jo"), null, "the couch's read isn't in");
  assert.equal(missedHere(home({ upNext: { number: 6, live: false }, latestAired: 5 }), [], game(), "jo"), null, "not closed yet");
  assert.equal(missedHere(home({ seenThrough: 6 }), [], game(), "jo"), null, "she's seen it: the next one's is what's said");
});
