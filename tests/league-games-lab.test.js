// What each number on the league Games tab means (docs/design-round/league-games-spec.md, 3 and 4), on a few made-up games: the lab's model
// (src/new/dev/league-games-lab/model.ts), so whoever builds the tab can lift it with its rules.
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const M = jiti("../src/new/dev/league-games-lab/model.ts");

const team = (id) => ({ id, abbr: id, short: id, color: null });
const game = (id, round, away, home, score, fav = null, at = "2026-12-20T18:00:00Z") => ({ id, round, at, away, home, score, fav });
const world = (o = {}) => ({
  key: "t", league: { id: "football/nfl", name: "NFL", sub: "", art: "", unit: "week" }, now: "2026-12-24T05:43:00Z", you: "you",
  people: [{ id: "you", name: "You", face: "fox", colour: "#fff", you: true, team: "A" }, { id: "riley", name: "Riley", face: "cat", colour: "#fff", team: "C" }],
  watching: [], teams: Object.fromEntries(["A", "B", "C", "D", "E", "F", "G", "H"].map((t) => [t, team(t)])),
  rounds: [{ key: "14", label: "Week 14", said: "Week 14", short: "14" }, { key: "15", label: "Week 15", said: "Last week", short: "15" }, { key: "16", label: "Week 16", said: "This week", short: "16" }],
  games: [
    game("g1", "15", "A", "B", [31, 21], { team: "A", by: 9.5 }),
    game("g2", "15", "C", "D", [25, 17], { team: "C", by: 11.5 }),
    game("tie", "15", "E", "F", [13, 13], { team: "F", by: 2.5 }),
    game("g3", "15", "G", "H", [10, 20], { team: "G", by: 3 }),
    game("next", "16", "A", "C", null, { team: "A", by: 7 }, "2026-12-25T01:15:00Z"),
  ],
  picks: [
    { who: "you", game: "g1", side: "A" }, { who: "you", game: "g2", side: "D" }, { who: "you", game: "tie", side: "E" }, { who: "you", game: "next", side: "A" },
    { who: "riley", game: "g1", side: "A" }, { who: "riley", game: "g2", side: "C" }, { who: "riley", game: "tie", side: "E" }, { who: "riley", game: "g3", side: "H" }, { who: "riley", game: "next", side: "C" },
  ],
  cols: [{ key: "last", label: "Last week", rounds: ["15"] }, { key: "season", label: "Season", rounds: null }],
  due: null, nights: [], playing: [], ended: [], held: [], ...o,
});

test("a tie counts for nobody, and isn't in what it's out of", () => {
  assert.deepStrictEqual(M.tally(world(), "riley", ["15"]), { right: 3, of: 3, ties: 1, held: 0, picked: 4 });
  assert.deepStrictEqual(M.tally(world(), "you", ["15"]), { right: 1, of: 2, ties: 1, held: 0, picked: 3 });
});
test("a friend's pick shows once its game has started, yours always", () => {
  const w = world();
  assert.strictEqual(M.mayShow(w, M.pickOf(w, "riley", "next")), false);
  assert.strictEqual(M.mayShow(w, M.pickOf(w, "you", "next")), true);
  assert.strictEqual(M.mayShow(w, M.pickOf(w, "riley", "g1")), true);
  // Nor does you-against-them say there's a pick on it.
  assert.ok(![...M.pairOf(w, "riley", null).differ, ...M.pairOf(w, "riley", null).same].some((g) => g.id === "next"));
});
test("a held score holds every count made from it, and what was picked still shows", () => {
  const w = world({ held: ["g1", "g2", "tie", "g3"] });
  assert.deepStrictEqual(M.tally(w, "riley", ["15"]), { right: 0, of: 0, ties: 0, held: 4, picked: 4 });
  assert.strictEqual(M.winnerOf(w, w.games[0]), null);
  assert.strictEqual(M.mayShow(w, M.pickOf(w, "riley", "g1")), true);
  assert.deepStrictEqual(M.splitOf(w, "riley", "fav"), { right: 0, of: 0 });
});
test("you against a friend: what you split on, who won those, and what only one of you picked", () => {
  const x = M.pairOf(world(), "riley", "15");
  assert.deepStrictEqual([x.differ, x.same, x.onlyThem, x.onlyYou].map((g) => g.map((y) => y.id)), [["g2"], ["g1", "tie"], ["g3"], []]);
  assert.deepStrictEqual(x.won, [0, 1]);
});
test("most right first, then fewest wrong", () => {
  assert.deepStrictEqual(M.ranked(world(), ["15"]).map((x) => x.p.id), ["riley", "you"]);
  const w = world({ picks: [{ who: "you", game: "g1", side: "A" }, { who: "you", game: "g2", side: "D" }, { who: "riley", game: "g1", side: "A" }] });
  assert.deepStrictEqual(M.ranked(w, ["15"]).map((x) => x.p.id), ["riley", "you"]);
});
test("the table goes by its first column, then the next: this week from its first final, last week behind it", () => {
  const cols = [{ key: "this", label: "This week", rounds: ["16"] }, { key: "last", label: "Last week", rounds: ["15"] }, { key: "season", label: "Season", rounds: null }];
  // Nothing of this week's decided: last week's says it. One final, and this week's does.
  assert.deepStrictEqual(M.inOrder(world({ cols })).map((p) => p.id), ["riley", "you"]);
  const w = world({ cols, now: "2026-12-25T05:43:00Z" });
  w.games = w.games.map((g) => (g.id === "next" ? { ...g, score: [24, 20] } : g));
  assert.deepStrictEqual(M.inOrder(w).map((p) => p.id), ["you", "riley"]);
  // Held, it's nobody's: the order doesn't give it away.
  assert.deepStrictEqual(M.inOrder({ ...w, held: ["next"] }).map((p) => p.id), ["riley", "you"]);
});
test("somebody's lit only where they're clearly ahead: enough picks each, and not by one game's luck", () => {
  assert.strictEqual(M.aheadOf([{ id: "a", right: 7, of: 22 }, { id: "b", right: 15, of: 48 }]), null);
  assert.strictEqual(M.aheadOf([{ id: "a", right: 10, of: 23 }, { id: "b", right: 9, of: 15 }]), "b");
  assert.strictEqual(M.aheadOf([{ id: "a", right: 0, of: 3 }, { id: "b", right: 1, of: 1 }]), null);
});
test("who won a week: whoever got the most, both where they're level", () => {
  assert.deepStrictEqual(M.wonBy(world(), "15").map((p) => p.id), ["riley"]);
  assert.deepStrictEqual(M.wonBy(world({ picks: [{ who: "you", game: "g1", side: "A" }, { who: "riley", game: "g1", side: "A" }] }), "15").map((p) => p.id).sort(), ["riley", "you"]);
  assert.deepStrictEqual(M.wonBy(world({ picks: [{ who: "you", game: "g1", side: "B" }] }), "15"), []);
});
test("somebody's season starts where they did, not at nothing for the weeks before", () => {
  const w = world({ rounds: [{ key: "13", label: "", said: "", short: "13" }, { key: "14", label: "", said: "", short: "14" }, { key: "15", label: "", said: "", short: "15" }], games: [game("a", "13", "A", "B", [3, 0]), game("b", "14", "A", "B", [3, 0]), game("c", "15", "A", "B", [3, 0])], picks: [{ who: "you", game: "a", side: "A" }, { who: "you", game: "b", side: "A" }, { who: "you", game: "c", side: "A" }, { who: "riley", game: "c", side: "A" }] });
  assert.deepStrictEqual(M.raceOf(w).lines.map((l) => [l.p.id, l.from]), [["you", 0], ["riley", 1]]);
});
test("when a game is, in a word", () => {
  assert.deepStrictEqual(["2026-12-24T20:15:00-05:00", "2026-12-24T13:00:00-05:00", "2026-12-25T13:00:00-05:00", "2026-12-27T13:00:00-05:00"].map((t) => M.whenWord(t, "2026-12-24T00:43:00-05:00")), ["Tonight", "Today", "Tomorrow", "Sunday"]);
});
test("what was counted before the games here is in the season, never in a round", () => {
  const w = world({ before: { you: { right: 10, of: 20 } } });
  assert.strictEqual(M.tally(w, "you", null).right, 11);
  assert.strictEqual(M.tally(w, "you", ["15"]).right, 1);
});
