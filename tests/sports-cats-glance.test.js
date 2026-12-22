// A categories game's facts for the glances (src/lib/sports/categories-view.ts glanceCats; lane 6 part 40, S4): one read for Home's
// rows (results.ts) and the watch along's chip and door, said in game-glance.ts's words (catsLead): your place, then your latest week
// in categories. Pure: no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { glanceCats } = jiti("../src/lib/sports/categories-view.ts");
const { catsLead, recordWords, sportGlance } = jiti("../src/lib/sports/game-glance.ts");

const cell = (stat, won) => ({ stat, a: 1, b: 1, won });
const nine = (wonA) => ["FG%", "FT%", "3PM", "PTS", "REB", "AST", "STL", "BLK", "TO"].map((k, i) => cell(k, i < wonA ? "a" : "b"));
const v = {
  by: "categories",
  stats: ["FG%", "FT%", "3PM", "PTS", "REB", "AST", "STL", "BLK", "TO"],
  better: {},
  rates: ["FG%", "FT%"],
  weeks: [
    { episode: 3, a: "ann", b: "bo", median: false, round: null, cats: nine(2) },
    { episode: 4, a: "cy", b: "ann", median: false, round: null, cats: nine(1) },
  ],
};
const table = [
  { playerId: "ann", name: "Ann Lee", place: 1, you: true, record: { wins: 21, losses: 15, ties: 0 } },
  { playerId: "cy", name: "Cy Park", place: 2, you: false, record: { wins: 19, losses: 17, ties: 0 } },
  { playerId: "bo", name: "Bo Diaz", place: 3, you: false, record: { wins: 14, losses: 22, ties: 0 } },
];

test("glanceCats: your latest week turned to you, whom by name, everyone's record best first", () => {
  const c = glanceCats({ categories: v, table: [table[2], table[0], table[1]] });
  assert.equal(c.n, 9);
  // Week 4: Cy is a, so Ann took the 8 Cy didn't.
  assert.deepEqual(c.week, { episode: 4, against: "Cy Park", median: false, won: 8, lost: 1, tied: 0 });
  assert.deepEqual(c.records.map((r) => r.name), ["Ann Lee", "Cy Park", "Bo Diaz"]);
  assert.equal(recordWords(c, c.records[0]), "21 categories won, 15 lost");
});

test("catsLead: the place as the chip, the latest week as the fact", () => {
  const said = catsLead(glanceCats({ categories: v, table }));
  assert.equal(said.chip, "1st");
  assert.equal(said.fact, "Beat Cy · took 8 of 9");
  assert.equal(said.line, "1st · beat Cy · took 8 of 9");
});

test("glanceCats: nobody of yours (a watcher), the others' middle, roto", () => {
  assert.equal(glanceCats({ categories: v, table: table.map((r) => ({ ...r, you: false })) }).week, null);
  assert.equal(catsLead(glanceCats({ categories: v, table: table.map((r) => ({ ...r, you: false })) })), null, "no week of yours: nothing said");
  const mid = { ...v, weeks: [{ episode: 4, a: "ann", b: null, median: true, round: null, cats: nine(3) }] };
  assert.equal(catsLead(glanceCats({ categories: mid, table })).fact, "Lost to the middle · took 3 of 9");
  assert.deepEqual(glanceCats({ categories: { ...v, by: "roto" }, table }), { by: "roto", n: 9 });
  assert.equal(glanceCats({ table }), undefined);
});

// Lane 6 part 42 (S4's live line): this week as it stands, while its games are on (categories-view.ts nowFor, the engine's
// MatchupLogic.weekSoFar), in place of the latest week; the count yours, as "took" is.
test("catsLead: this week so far while it's on, winning, losing, level, before a category moves", () => {
  const now = (cats, a = "bo", b = "ann") => ({ ...v, now: [{ episode: 5, a, b, median: false, cats }] });
  const c = glanceCats({ categories: now(nine(4)), table });
  assert.deepEqual(c.now, { episode: 5, against: "Bo Diaz", median: false, won: 5, lost: 4, tied: 0 });
  assert.deepEqual(c.week.episode, 4, "the latest week played stays as it was");
  const said = catsLead(c);
  assert.equal(said.fact, "Winning 5 of 9 against Bo");
  assert.equal(said.line, "1st · winning 5 of 9 against Bo");
  assert.equal(said.chip, "1st");
  assert.equal(catsLead(glanceCats({ categories: now(nine(6)), table })).fact, "Losing to Bo · taking 3 of 9");
  const level = ["FG%", "FT%", "3PM", "PTS", "REB", "AST", "STL", "BLK", "TO"].map((k, i) => cell(k, i < 4 ? "a" : i < 8 ? "b" : null));
  assert.equal(catsLead(glanceCats({ categories: now(level), table })).fact, "Level with Bo · taking 4 of 9");
  assert.equal(catsLead(glanceCats({ categories: now(nine(0).map((x) => ({ ...x, won: null }))), table })).fact, "Level with Bo in all 9");
  for (const x of [said.line, "1st · losing to Bo · taking 3 of 9"]) assert.ok(x.length <= 38, `fits beside its chip at 390: ${x}`);
  // Nobody of yours this week (a watcher): the latest week's words, as before.
  assert.equal(glanceCats({ categories: now(nine(4), "bo", "cy"), table }).now, undefined);
});
test("Home's row (sportGlance): this week so far while it's on, when the read has it; the latest week otherwise and at the end", () => {
  const now = { ...v, now: [{ episode: 5, a: "bo", b: "ann", median: false, cats: nine(4) }] };
  const row = (categories, over = false) =>
    sportGlance({ events: ["e5"], games: [{ id: "e5", live: true, final: false }], picks: [], asks: false, over, players: 3, you: { points: 0, place: 1 }, seats: table.map((r) => ({ name: r.name, points: 0, place: r.place, you: r.you })), winners: [], held: () => false, cats: glanceCats({ categories, table }) });
  assert.equal(row(now).line, "1st · winning 5 of 9 against Bo");
  assert.equal(row(now).chip, "1st");
  assert.match(row(v).line, /^1st · (beat|lost to|tied) /, "no week on: the latest week, as before");
});

// Lane 6 part 46: a season over as the read has it while its last week's game is still held on this phone (the shield) says neither who
// won nor your place, beside the row's Show all: its held count, as a week's is (resultsHidden). Shown, the end as before.
test("Home's row (sportGlance): the season's end while its last week is held says it's held, never who won", () => {
  const games = [1, 2, 3, 4, 5, 6].map((n) => ({ id: `e${n}`, final: true, live: false }));
  const end = (held) =>
    sportGlance({ events: games.map((g) => g.id), games, picks: [], asks: false, over: true, players: 3, you: { points: 0, place: 3 }, seats: table.map((r) => ({ name: r.name, points: 0, place: r.place, you: r.you })), winners: [{ name: "Bo Diaz", you: false }], held, cats: glanceCats({ categories: v, table }) });
  const held = end((e) => e === "e6");
  assert.equal(held.line, "1 result hidden");
  assert.equal(held.chip, "Hidden");
  for (const x of [held.line, held.fact, held.watcher]) assert.doesNotMatch(x, /won|1st|3rd/);
  assert.match(end(() => false).line, /^Bo won/, "shown: who won, as before");
  // A points race (best ball) the same: its end waits with its held week.
  const bb = sportGlance({ events: games.map((g) => g.id), games, picks: [], asks: false, over: true, players: 3, you: { points: 90, place: 2 }, seats: [{ name: "Bo Diaz", points: 120, place: 1, you: false }, { name: "Ann Lee", points: 90, place: 2, you: true }], winners: [{ name: "Bo Diaz", you: false }], held: (e) => e === "e6" });
  assert.equal(bb.line, "1 result hidden");
});

// Lane 6 part 46: a finished categories game's page line ("You won · …") says its record in categories, roto its roto points, never
// points (Bo's page said "You won · 0 points").
test("catsTally: a categories game's record, roto's roto points, nothing for another game", () => {
  const { catsTally } = jiti("../src/lib/sports/game-glance.ts");
  const c = glanceCats({ categories: v, table });
  assert.equal(catsTally(c, { total: 0, record: { wins: 28, losses: 25, ties: 1 } }), "28 categories won, 25 lost, 1 tied");
  assert.equal(catsTally(glanceCats({ categories: { ...v, by: "roto" }, table }), { total: 23.5 }), "23.5 roto points");
  assert.equal(catsTally(undefined, { total: 12 }), null);
});

test("catsLead in the final week, while it's on: the count you need, or who must slip (lane 6 part 64)", () => {
  const c = { by: "categories", n: 9, week: null, records: [{ name: "Ann", place: 1, wins: 27, losses: 18, ties: 0, you: true }, { name: "Bo Reed", place: 2, wins: 24, losses: 21, ties: 0, you: false }] };
  const now = (won, lost) => ({ episode: 6, against: "Bo Reed", median: false, won, lost, tied: 9 - won - lost });
  const said = (won, lost, stake) => catsLead({ ...c, now: now(won, lost), stake }).fact;
  assert.equal(said(2, 7, { need: 4, slip: [] }), "Behind Bo · 2 of the 4 you need");
  assert.equal(said(4, 5, { need: 4, slip: [] }), "Behind Bo · taking the 4 you need");
  assert.equal(said(6, 3, { need: 4, slip: [] }), "Ahead of Bo · taking the 4 you need");
  assert.equal(said(2, 7, { need: null, slip: ["Cy Lund"] }), "Losing to Bo · taking 2 of 9", "the door says who must slip");
  assert.equal(said(2, 7, { need: null, slip: [] }), "Losing to Bo · taking 2 of 9", "out of reach: the week alone");
  assert.equal(said(2, 7, { need: 0, slip: [] }), "You've won the season");
});
