// What do I do, what's due, where do I go: the words and the order of a show's Games tab and strip (docs/design-round/games-due-spec.md).
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { nightCell, orderGames } = jiti("../src/new/show/card-words.ts");
const { missedWords } = jiti("../src/new/show/strip.tsx");
const { thenWords } = jiti("../src/new/show/pick-words.ts");
const { likes, likeWords, likeSays } = jiti("../src/new/show/if-you-like.tsx");
const { putAway } = jiti("../src/lib/server/likes.ts");
const { missedHere } = jiti("../src/lib/hub/missed.ts");
const { putAwayNow } = jiti("../src/lib/server/season-waivers.ts");
const { showWords } = jiti("../src/lib/game/show-words.ts");
const { lockTime } = jiti("../src/new/clock.ts");

test("what's due comes first, whatever kind of game it is; the rest keep their order", () => {
  const g = (id, o = {}) => ({ id, archived: false, over: false, quick: false, waits: false, started: true, from: 1, end: 13, ...o });
  const ids = (xs) => orderGames(xs, 5).map((x) => x.id).join(" ");
  assert.equal(ids([g("cup"), g("pool", { due: true }), g("quick", { quick: true, end: 6 }), g("old", { over: true, end: 3 }), g("sheet", { due: true })]), "pool sheet quick cup old");
});

test("what follows the first move, in one line", () => {
  const r = (verb, game) => ({ verb, game });
  assert.equal(thenWords([]), null);
  assert.equal(thenWords([r("Set your lineup", "Lineup League")]), "Then set your lineup · Lineup League");
  assert.equal(thenWords([r("Set your lineup", "Rivals"), r("Answer 4 questions", "Called It")]), "Then 2 more: Rivals and Called It");
  assert.equal(thenWords(["A", "B", "C"].map((x) => r("Pick", x))), "Then 3 more: A, B and C");
  assert.equal(thenWords(["A", "B", "C", "D", "D"].map((x) => r("Pick", x))), "Then 5 more: A, B and 2 others");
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

const closes = "2026-12-22T20:00:00-05:00";
const week = (o = {}) => ({ leagueId: "L", name: "Couch Cup", closes, revealFirst: null, replace: [], window: { swaps: 1, left: 1 }, team: [{ id: "a", name: "Jenna Doore", points: 6, out: null }, { id: "b", name: "Danny Kilby", points: 9, out: null }], free: [{ id: "c", points: 8 }, { id: "d", points: 7 }, { id: "e", points: 2 }], runs: [], season: [], period: { id: "p6", episode: 5 }, ...o });

test("if you like: only what costs nothing to leave, and never what's due", () => {
  assert.equal(likes([week()]).length, 1);
  assert.equal(likes([week({ replace: ["a"] })]).length, 0, "a place empty is due");
  assert.equal(likes([week({ window: { swaps: 1, left: 0 } }), week({ window: null }), week({ revealFirst: 5 }), week({ window: { swaps: 1, left: 1, away: true } })]).length, 0);
  const until = lockTime(Date.parse(closes));
  assert.deepEqual(likeWords([week()]), { what: "swap a player in Couch Cup", why: null, until });
  assert.equal(likeWords([week(), week({ name: "Rivals" })]).what, "swap a player in 2 games");
  // Somebody who uses them hears what makes it worth a look.
  assert.equal(likeWords([week({ window: { swaps: 1, left: 1, uses: true } })]).why, "2 free have more points than Jenna");
});

test("put away: for that window; three in a row with none used and it stops by itself, till one's used", () => {
  const run = (id, episode, swapped = false) => ({ periodId: id, episode, moves: swapped ? [{ you: true, kind: "swap", outcome: "got" }] : [] });
  const w = (runs) => ({ period: { id: "p6", episode: 6 }, runs });
  const away = (...ids) => new Set(ids);
  assert.equal(putAwayNow(w([]), away()), false);
  assert.equal(putAwayNow(w([]), away("p6")), true);
  assert.equal(putAwayNow(w([run("p3", 3)]), away("p3")), false, "the next window brings it back");
  assert.equal(putAwayNow(w([run("p3", 3), run("p4", 4), run("p5", 5)]), away("p3", "p4", "p5")), true);
  assert.equal(putAwayNow(w([run("p2", 2), run("p3", 3), run("p4", 4), run("p5", 5, true)]), away("p2", "p3", "p4")), false, "one used since starts it again");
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
  assert.equal(missedHere(home(), [], game(), "al"), null, "hers went in");
  assert.equal(missedHere(home(), [{ leagueId: "P" }], game(), "jo"), null, "still open to her");
  assert.equal(missedHere(home(), [], game({ out: true }), "jo"), null, "out of the pool");
  assert.equal(missedHere(home(), [], undefined, "jo"), null, "the couch's read isn't in");
  assert.equal(missedHere(home({ upNext: { number: 6, live: false }, latestAired: 5 }), [], game(), "jo"), null, "not closed yet");
  assert.equal(missedHere(home({ seenThrough: 6 }), [], game(), "jo"), null, "she's seen it: the next one's is what's said");
});
