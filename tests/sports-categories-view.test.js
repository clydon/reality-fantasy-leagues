// A sport's categories game as its page shows it (src/lib/sports/categories-view.ts; lane 6 of the game-type plan, S4): a week's
// categories turned to one seat (whom they played, each category theirs first, how many they took) and each value as a box score
// says it. Pure. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { weekFor, catValue } = jiti("../src/lib/sports/categories-view.ts");

const v = {
  by: "categories",
  stats: ["FG%", "PTS", "TO"],
  better: { "FG%": "higher", PTS: "higher", TO: "lower" },
  rates: ["FG%"],
  weeks: [
    { episode: 1, a: "ann", b: null, median: true, round: null, cats: [{ stat: "FG%", a: 0.45, b: 0.44, won: "a" }, { stat: "PTS", a: 200, b: 210, won: "b" }, { stat: "TO", a: 20, b: 20, won: null }] },
    { episode: 1, a: "bo", b: "cy", median: false, round: null, cats: [{ stat: "FG%", a: 0.4, b: 0.5, won: "b" }, { stat: "PTS", a: 230, b: 210, won: "a" }, { stat: "TO", a: 18, b: 25, won: "a" }] },
  ],
};

test("a week turned to the second seat: their values first, the categories they took", () => {
  const w = weekFor(v, "cy", 1);
  assert.equal(w.against, "bo");
  assert.deepEqual(w.cats.map((c) => [c.stat, c.us, c.them, c.won]), [["FG%", 0.5, 0.4, "us"], ["PTS", 210, 230, "them"], ["TO", 25, 18, "them"]]);
  assert.deepEqual([w.won, w.lost, w.tied], [1, 2, 0]);
});

test("the odd one out plays the others' middle, a tie counted as one", () => {
  const w = weekFor(v, "ann", 1);
  assert.equal(w.against, null);
  assert.equal(w.median, true);
  assert.deepEqual([w.won, w.lost, w.tied], [1, 1, 1]);
  assert.equal(weekFor(v, "ann", 2), null);
});

test("values as a box score says them: a share the sport's way, another rate to two places, a middle to a tenth", () => {
  // Lane 6 part 36: each stat's format from its sport (StatDef shows): FG% a percent as everywhere, AVG without its 0.
  const { sportOf } = jiti("../src/lib/sports/index.ts");
  const stat = (league, key) => ({ rate: true, ...(sportOf(league).stat(key)?.shows ? { shows: sportOf(league).stat(key).shows } : {}) });
  assert.equal(catValue(0.4557, stat("basketball/nba", "FG%")), "45.6%");
  assert.equal(catValue(0.553, stat("baseball/mlb", "AVG")), ".553");
  assert.equal(catValue(0.854, stat("baseball/mlb", "WHIP")), "0.85");
  assert.equal(catValue(1.8954, stat("baseball/mlb", "ERA")), "1.90");
  assert.equal(catValue(14.5, { rate: false }), "14.5");
  assert.equal(catValue(226, { rate: false }), "226");
  assert.equal(catValue(null, stat("basketball/nba", "FG%")), "–");
});

test("the reveal's slide says a categories week by its categories, never a margin (lane 6 part 39: \"You lost to the middle by 5\")", () => {
  const { categoriesMatch } = jiti("../src/lib/game/episode-view.ts");
  const lost = categoriesMatch(weekFor(v, "cy", 1), "Bo Brown", { wins: 21, losses: 15, ties: 0 });
  assert.deepEqual([lost.words, lost.result, lost.cats.took, lost.record], ["You lost to Bo", "loss", "Took 1 of 3", "21 categories won, 15 lost"]);
  assert.deepEqual(lost.cats.cells, [{ stat: "FG%", won: "us" }, { stat: "PTS", won: "them" }, { stat: "TO", won: "them" }]);
  // The odd one out against the others' middle, level: tied, a tie said in the record too.
  const level = categoriesMatch(weekFor(v, "ann", 1), null, { wins: 4, losses: 4, ties: 1 });
  assert.deepEqual([level.words, level.result, level.cats.took, level.record], ["You tied the middle", "tie", "Took 1 of 3", "4 categories won, 4 lost, 1 tied"]);
});

test("the season's last week says what it asks of you (lane 6 part 45: the grid's final, \"what must happen for you to win\")", () => {
  const { seasonStake, glanceCats } = jiti("../src/lib/sports/categories-view.ts");
  const { stakeWords } = jiti("../src/lib/sports/game-glance.ts");
  // Bo 25-19-1 (25.5) plays Ann 21-24 (21); Cy 16-18-2 (17) plays the middle. Bo needs 3 of 9: 28.5 against Ann's 27 and Cy's 26.
  const recs = [{ id: "bo", wins: 25, ties: 1 }, { id: "ann", wins: 21, ties: 0 }, { id: "cy", wins: 16, ties: 2 }];
  const pairs = [{ a: "bo", b: "ann" }, { a: "cy", b: null }];
  assert.deepEqual(seasonStake(recs, pairs, "bo", 9), { need: 3, slip: [] });
  // Ann needs 7 (28 against Bo's 27.5); Cy all 9 can't (26 against Bo's 25.5 + whatever he takes from Ann, at most 9 more).
  assert.deepEqual(seasonStake(recs, pairs, "ann", 9), { need: 7, slip: [] });
  assert.deepEqual(seasonStake(recs, pairs, "cy", 9), { need: null, slip: [] });
  // Far enough ahead that nothing this week catches you: 0.
  assert.deepEqual(seasonStake([{ id: "bo", wins: 40, ties: 0 }, ...recs.slice(1)], pairs, "bo", 9), { need: 0, slip: [] });
  // Not in your hands (lane 6 part 45's world: Cy leads and plays the middle): taking all 9 wins it only if Cy slips.
  assert.deepEqual(seasonStake([{ id: "bo", wins: 25, ties: 1 }, { id: "ann", wins: 21, ties: 0 }, { id: "cy", wins: 27, ties: 0 }], pairs, "bo", 9), { need: null, slip: ["cy"] });
  // A bye (nobody to play): someone not in the week's games gains nothing.
  assert.equal(seasonStake(recs, [{ a: "bo", b: "ann" }], "bo", 9).need, 3);
  assert.equal(seasonStake(recs, [], "bo", 9), null);
  const said = (need, slip = []) => stakeWords({ need, slip }, 9);
  assert.deepEqual([said(3), said(0), said(null), said(null, ["Cy Chen"]), said(null, ["Cy", "Ann"]), said(9)], ["Take 3 of 9 and you win the season", "You've won the season, whatever happens", "1st is out of reach", "You win the season only if Cy slips", "You win the season only if Cy and Ann slip", "Take all 9 and you win the season"]);
  // Only in the last week, and only while it's on: glanceCats leaves it out otherwise.
  const cats = (lastWeek) => ({ by: "categories", stats: ["A", "B", "C"], better: {}, rates: [], weeks: [], now: [{ episode: 6, a: "bo", b: "ann", median: false, cats: [{ stat: "A", a: 1, b: 0, won: "a" }] }], lastWeek });
  const table = [{ playerId: "bo", name: "Bo", place: 1, you: true, record: { wins: 10, losses: 5, ties: 0 } }, { playerId: "ann", name: "Ann", place: 2, you: false, record: { wins: 8, losses: 7, ties: 0 } }];
  assert.deepEqual(glanceCats({ categories: cats(6), table }).stake, { need: 1, slip: [] });
  assert.equal("stake" in glanceCats({ categories: cats(7), table }), false);
  assert.equal("stake" in glanceCats({ categories: cats(undefined), table }), false);
});

// Lane 6 part 46: the reveal of the week that ended a head to head season says how it ended, never "Still 3rd" as if more were to come.
test("seasonEndWords: the champion or 1st, and where you finished", () => {
  const { seasonEndWords } = jiti("../src/lib/game/episode-view.ts");
  const rows = (you) => [
    { name: "Bo Brown", place: 1, you: you === "bo" },
    { name: "Cy Park", place: 2, you: you === "cy" },
    { name: "Ann Lee", place: 3, you: you === "ann" },
  ];
  assert.equal(seasonEndWords(rows("ann")), "Bo won the season · you finished 3rd");
  assert.equal(seasonEndWords(rows("bo")), "You won the season");
  assert.equal(seasonEndWords(rows(null)), "Bo won the season");
  assert.equal(seasonEndWords([{ name: "Bo B", place: 1, you: true }, { name: "Cy P", place: 1, you: false }, { name: "Ann L", place: 3, you: false }]), "You and Cy tied for 1st");
  assert.equal(seasonEndWords([{ name: "Bo B", place: 1, you: false }, { name: "Cy P", place: 2, you: true }, { name: "Ann L", place: 2, you: false }]), "Bo won the season · you finished tied 2nd");
  // With playoffs the champion wins, whatever the regular season's place.
  assert.equal(seasonEndWords([{ name: "Bo B", place: 1, you: false }, { name: "Cy P", place: 2, you: true, record: { champion: true } }]), "You won the season");
  assert.equal(seasonEndWords([{ name: "Bo B", place: 1, you: true }, { name: "Cy P", place: 1, you: false }]), null, "everyone level: no winner said");
});

test("the last week, next and not begun, says what it asks of you on a row, never last week's result (lane 6 part 63)", () => {
  const { catsLead, stakeShort } = jiti("../src/lib/sports/game-glance.ts");
  assert.equal(stakeShort({ need: 8, slip: [] }, 9), "final week: take 8 of 9 to win");
  assert.equal(stakeShort({ need: 9, slip: [] }, 9), "final week: take all 9 to win");
  assert.equal(stakeShort({ need: 0, slip: [] }, 9), "you've won the season");
  assert.equal(stakeShort({ need: null, slip: ["Bo Reed"] }, 9), "final week: you need Bo to slip too");
  assert.equal(stakeShort({ need: null, slip: [] }, 9), "1st is out of reach");
  const c = { by: "categories", n: 9, week: { episode: 5, against: "Cy", median: false, won: 0, lost: 9, tied: 0 }, records: [{ name: "Bo", place: 1, wins: 25, losses: 19, ties: 0, you: false }, { name: "Ann", place: 2, wins: 21, losses: 24, ties: 0, you: true }], stake: { need: 8, slip: [] } };
  assert.equal(catsLead(c).fact, "Final week: take 8 of 9 to win");
  assert.match(catsLead({ ...c, stake: undefined }).fact, /^Lost to Cy/);
});
