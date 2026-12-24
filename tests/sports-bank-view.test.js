// A Betting pool on one game at your moment (src/lib/sports/bank-view.ts; lane 6 part 49): the watch along's chip, row and door say
// your bank, never a Prop sheet's "Tied 1st · 3 of 4 calls in" over everyone at 500. An Over comes true the moment the total passes
// its line; everything else waits for your clock's final, then the engine's verdict, else the final as it stands. Pure: no database.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { betAt, banksAt, bankWords, marginIn, seatBetsAt } = jiti("../src/lib/sports/bank-view.ts");

const Q = [
  { id: "total", kind: "total", ask: "Total points: over or under?", line: 47.5, options: null, stat: null, odds: null, off: false },
  { id: "margin", kind: "margin", ask: "By how many?", line: null, options: ["1-6", "7-13", "14+"], stat: null, odds: null, off: false },
  { id: "top", kind: "top", ask: "Who throws for the most yards?", line: null, options: null, stat: "PYDS", odds: null, off: false },
];
const bet = (question, answer, stake, right = null, earned = 0) => ({ question, answer, stake, right, earned });
const bank = {
  start: 500,
  questions: Q,
  lines: { kcqb: "espn:15", bufqb: "espn:17" },
  seats: [
    { playerId: "alex", you: true, bets: [bet("total", "under", 100), bet("margin", "1-6", 50), bet("top", "kcqb", 100)] },
    { playerId: "jordan", you: false, bets: [bet("total", "over", 50), bet("top", "kcqb", 200)] },
  ],
};
const at = (score, over, lines = {}) => ({ sides: ["BUF", "KC"], score: { BUF: score[0], KC: score[1] }, over, lines });
const LINES = { 15: { PYDS: 223 }, 17: { PYDS: 181 } };

test("a margin option holds its range, its open end and a single number", () => {
  assert.equal(marginIn("1-6", 3), true);
  assert.equal(marginIn("1-6", 7), false);
  assert.equal(marginIn("14+", 21), true);
  assert.equal(marginIn("3", 3), true);
  assert.equal(marginIn("2-3", 1), false);
});

test("mid-game nothing settles but an Over past its line; an Under waits for the final", () => {
  const mid = at([24, 20], false, LINES);
  assert.equal(betAt(Q[0], bet("total", "over", 50), mid), null, "44 isn't past 47.5 yet");
  assert.equal(betAt(Q[0], bet("total", "over", 50), at([27, 24], false)), "right", "51 passed it: came true now");
  assert.equal(betAt(Q[0], bet("total", "under", 100), at([27, 24], false)), "wrong", "an Under is lost once the Over's in");
  assert.equal(betAt(Q[1], bet("margin", "1-6", 50), mid), null, "a margin only at the final");
  assert.equal(betAt(Q[2], bet("top", "kcqb", 100), mid, bank), null, "the top passer only at the final");
});

test("at your clock's final: the engine's verdict where it has one, else the final as it stands", () => {
  const end = at([27, 24], true, LINES);
  assert.equal(betAt(Q[1], bet("margin", "1-6", 50), end), "right");
  assert.equal(betAt(Q[1], bet("margin", "7-13", 50), end), "wrong");
  assert.equal(betAt(Q[2], bet("top", "kcqb", 100), end, bank), "right", "read by the face's provider id");
  assert.equal(betAt(Q[2], bet("top", "bufqb", 100), end, bank), "wrong");
  assert.equal(betAt(Q[1], bet("margin", "7-13", 50, true, 50), end), "right", "the engine's verdict wins");
  assert.equal(betAt({ ...Q[1], off: true }, bet("margin", "1-6", 50), end), null, "called off: the stake back, never counted");
  assert.equal(betAt(Q[1], bet("margin", "1-6", 0), end), null, "a stake of 0 isn't a bet");
});

test("each seat's bank at your moment: the start plus what its settled bets did; held before your final", () => {
  assert.deepEqual(banksAt(bank, at([10, 7], false, LINES)), { alex: 500, jordan: 500 }, "behind, mid-game: nothing settled");
  assert.deepEqual(banksAt(bank, at([27, 24], true, LINES)), { alex: 550, jordan: 750 }, "Under lost 100, margin won 50, top won 100");
});

test("the words: riding before anything settles, then the bank, then up or down", () => {
  const mine = (moment) => seatBetsAt(bank, bank.seats[0].bets, moment).map((b) => ({ stake: b.bet.stake, state: b.state, net: b.net }));
  assert.deepEqual(bankWords(mine(at([10, 7], false, LINES)), 500), { chip: "250 riding", fact: "250 riding on 3 bets", balance: 500, settled: 0 });
  assert.deepEqual(bankWords(mine(at([27, 24], false, LINES)), 500), { chip: "Bank 400", fact: "Bank 400 · 2 bets open", balance: 400, settled: 1 }, "the Under lost the moment the Over came in");
  assert.deepEqual(bankWords(mine(at([27, 24], true, LINES)), 500), { chip: "Bank 550", fact: "Bank 550 · up 50", balance: 550, settled: 3 });
  assert.equal(bankWords([{ stake: 100, state: "wrong", net: -100 }], 500).fact, "Bank 400 · down 100");
  assert.equal(bankWords([{ stake: 100, state: "right", net: 1200 }], 1500).fact, "Bank 2,700 · up 1,200", "numbers in num's format");
  assert.deepEqual(bankWords([], 500), { chip: "–", fact: "No bets on it", balance: 500, settled: 0 });
  assert.equal(bankWords([{ stake: 40, state: null, net: 0 }], 500).fact, "40 riding on 1 bet");
});

const { bankPush } = jiti("../src/lib/sports/game-push.ts");

test("the bell at a Betting pool's final: who won, then your bank, never one bet as the game's pick", () => {
  const game = "the Betting pool on Bills at Chiefs";
  const seats = [
    { name: "Jordan", place: 1, you: false, points: 750 },
    { name: "Alex", place: 2, you: true, points: 550 },
    { name: "Riley", place: 2, you: false, points: 550 },
  ];
  assert.deepEqual(bankPush({ game, start: 500, seats }).result, { title: "Jordan won the Betting pool on Bills at Chiefs", body: "Your bank 550 · up 50 · tied 2nd of 3" });
  const jordan = seats.map((s) => ({ ...s, you: s.name === "Jordan" }));
  assert.deepEqual(bankPush({ game, start: 500, seats: jordan }).result, { title: "You won the Betting pool on Bills at Chiefs", body: "Your bank 750 · up 250 · Alex and Riley 550" });
  const down = [{ name: "Sam", place: 1, you: false, points: 1200 }, { name: "Alex", place: 2, you: true, points: 380 }];
  assert.equal(bankPush({ game, start: 500, seats: down }).result.body, "Your bank 380 · down 120 · 2nd of 2");
  assert.deepEqual(bankPush({ game, start: 500, seats }).held, { title: "Results ready: the Betting pool on Bills at Chiefs", body: "Your bank is hidden" });
  const level = seats.map((s) => ({ ...s, place: 1, points: 500 }));
  assert.equal(bankPush({ game, start: 500, seats: level }).result.title, "Everyone tied the Betting pool on Bills at Chiefs");
});

const { sportGlance } = jiti("../src/lib/sports/game-glance.ts");

test("a Betting pool's row says your bets, then your bank, never one bet as the game's pick", () => {
  const base = (game, o = {}) => ({ events: ["bk"], games: [{ id: "bk", final: false, live: false, sides: [], ...game }], picks: [{ answer: "overUnder", event: "bk", mine: "under", outcome: "wrong", q: "total", line: 47.5 }], asks: true, over: false, players: 3, you: { points: 500, place: null }, winners: [], held: () => false, bank: { start: 500, bets: 3, staked: 250 }, ...o });
  assert.equal(sportGlance(base({})).line, "3 bets · 250 riding", "before the start");
  assert.equal(sportGlance(base({})).chip, "250 riding");
  assert.equal(sportGlance(base({ live: true })).line, "3 bets · 250 riding · under way");
  assert.equal(sportGlance(base({ live: true }, { held: () => true })).line, "3 bets · 250 riding · score hidden");
  const seats = [{ name: "Jordan", points: 750, place: 1, you: false }, { name: "Alex", points: 550, place: 2, you: true }, { name: "Riley", points: 550, place: 2, you: false }];
  const over = sportGlance(base({ final: true }, { over: true, seats, you: { points: 550, place: 2 } }));
  assert.equal(over.line, "Bank 550 · up 50 · tied 2nd");
  assert.equal(over.chip, "Bank 550");
  // Played alone there are no places: it said "settling" for good (found on a copy, 2026-12-24, three weeks after its game).
  const alone = (o) => sportGlance(base({ final: true }, { over: true, players: 1, seats: [], you: { points: 0, place: null }, bank: { start: 500, bets: 3, staked: 500 }, ...o })).line;
  assert.equal(alone({}), "Bank 0 · down 500");
  assert.equal(alone({ picks: [{ answer: "person", event: "bk", mine: "c1", outcome: "waiting", q: "top" }] }), "3 bets · 500 riding · settling", "a bet still to be told");
  assert.equal(sportGlance(base({ final: true }, { over: true, seats: [] })).line, "3 bets · 250 riding · settling", "several of us, nobody placed yet");
  assert.equal(sportGlance(base({}, { bank: { start: 500, bets: 0, staked: 0 } })), null, "no bets before the start: the move says it");
  assert.equal(sportGlance(base({ final: true }, { bank: { start: 500, bets: 0, staked: 0 } })).line, "No bets");
});

const { athleteWords } = jiti("../src/lib/sports/game-glance.ts");

test("an athlete in a row is surname and number, never the full name", () => {
  assert.equal(athleteWords("Patrick Mahomes", "15"), "Mahomes #15");
  assert.equal(athleteWords("James Cook III", "4"), "Cook III #4", "a suffix stays with the surname (matchup-game.ts surname)");
  assert.equal(athleteWords("Josh Allen", null), "Allen", "no number on the roster: the surname alone");
  const few = { events: ["bk"], games: [{ id: "bk", final: false, live: false, sides: [] }], asks: true, over: false, players: 3, you: { points: 0, place: null }, winners: [], held: () => false, picks: [["a", "Travis Kelce", "87"], ["b", "James Cook III", "4"]].map(([mine, name, number]) => ({ q: "few", answer: "person", event: null, mine, name, number, outcome: "waiting" })) };
  assert.equal(sportGlance(few).line, "Your picks: Kelce #87, Cook III #4");
});

test("an athlete's surname is the roster's last name where the read carries it (lane 6 part 56: the string-only sites)", () => {
  // A two-word first name: without the roster's last name the surname would start at its second word.
  assert.equal(athleteWords("J. Michael Sturdivant", "17"), "Michael Sturdivant #17", "the string alone can't tell");
  assert.equal(athleteWords("J. Michael Sturdivant", "17", "Sturdivant"), "Sturdivant #17");
  assert.equal(athleteWords("Amon-Ra St. Brown", "14", "St. Brown"), "St. Brown #14");
  const few = { events: ["bk"], games: [{ id: "bk", final: false, live: false, sides: [] }], asks: true, over: false, players: 3, you: { points: 0, place: null }, winners: [], held: () => false, picks: [{ q: "few", answer: "person", event: null, mine: "a", name: "J. Michael Sturdivant", number: "17", last: "Sturdivant", outcome: "waiting" }] };
  assert.equal(sportGlance(few).line, "Your pick: Sturdivant #17");
});
