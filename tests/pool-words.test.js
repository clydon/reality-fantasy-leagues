// A survival pool in its own terms (round e3p: src/lib/game/pool-words.ts): who lasts, never points; one place rule and one
// champion rule for every surface. Made-up table rows, no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const W = jiti("../src/lib/game/pool-words.ts");

const row = (name, o = {}) => ({ playerId: name, userId: null, name, you: false, bot: false, rank: "1", place: 1, total: 0, week: 0, points: 0, team: [], last: [], picks: [], lives: 2, outAt: null, calls: 0, record: null, ...o });
const picks = (n, wrong = []) => Array.from({ length: n }, (_, i) => ({ episode: i + 1, castawayId: `c${i}`, correct: !wrong.includes(i + 1) }));

test("a seat: lasted, right picks, the buyback, out or still in", () => {
  const s = W.poolSeat(row("Fan", { outAt: 6, lives: 0, total: 3, picks: [...picks(5, [2]), { episode: 6, castawayId: "c6", correct: false, boughtBack: 6 }] }), 1, 9);
  assert.equal(s.out, 6);
  assert.equal(s.lasted, 5, "out in Ep 6: lasted Eps 1 to 5");
  assert.equal(s.made, 6);
  assert.equal(s.right, 4);
  assert.equal(s.boughtBack, 6);
  assert.equal(W.standingWords(s), "Out Ep 6");
  assert.equal(W.lastedWords(s, 13), "lasted 5 of 13 · right on 4 of 6 picks");
  const inn = W.poolSeat(row("Tink", { lives: 1, total: 4, week: 2, picks: picks(9, [3]) }), 1, 9);
  assert.equal(inn.lasted, 9);
  assert.equal(W.standingWords(inn), "Still in");
});

test("places as a fan says them, and a computer player named whole", () => {
  assert.equal(W.placeWords("T1"), "Tied 1st");
  assert.equal(W.placeWords("2"), "2nd");
  assert.equal(W.placeWords("12"), "12th");
  assert.equal(W.whoWords({ name: "Ada", you: false, bot: true }), "Ada, the computer player");
  assert.equal(W.whoWords({ name: "Fan", you: true, bot: false }), "You");
});

test("how it was won: one left, several lasting the season, everyone out (the last to go, a tie said)", () => {
  const seats = (rows) => rows.map((r) => W.poolSeat(r, 1, 13));
  const one = W.howWonWords(seats([row("Fan", { lives: 1 }), row("Tink", { outAt: 9, lives: 0 })]), false);
  assert.equal(one.line, "Last one standing: Fan · 1 life left");
  assert.equal(W.howWonWords(seats([row("Fan"), row("Tink")]), false), null, "not decided before the end");
  assert.equal(W.howWonWords(seats([row("Fan"), row("Tink")]), true).line, "Fan and Tink lasted the season");
  const allOut = W.howWonWords(seats([row("Drive", { outAt: 13, lives: 0 }), row("Forg", { outAt: 13, lives: 0 }), row("Fan", { outAt: 12, lives: 0 })]), true);
  assert.equal(allOut.line, "Drive and Forg went out last, in Ep 13 · tied");
  assert.deepEqual(allOut.winners.map((w) => w.name), ["Drive", "Forg"]);
  assert.equal(W.howWonWords(seats([row("Ada", { bot: true, lives: 2 }), row("You", { you: true, outAt: 6, lives: 0 })]), true).line, "Last one standing: Ada, the computer player · 2 lives left");
});

test("your own finish: won, a tie, or out with whoever lasted just longer", () => {
  const ss = [row("Drive", { outAt: 13, lives: 0 }), row("Fan", { outAt: 9, lives: 0 }), row("Me", { you: true, outAt: 6, lives: 0 })].map((r) => W.poolSeat(r, 1, 13));
  const won = W.howWonWords(ss, true);
  assert.equal(W.finishWords(ss[2], ss, won.winners), "You went out in Ep 6 · Fan lasted to Ep 9");
  assert.equal(W.finishWords(ss[0], ss, won.winners), "You won · last one standing");
  assert.equal(W.headerWords(ss[2], 13, null, false), "Out Ep 6");
  assert.equal(W.headerWords(ss[2], 13, null, true), "Lasted 5 of 13");
});
