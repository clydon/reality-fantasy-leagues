// The reveal and betting drawing's own arithmetic (src/new/dev/reveal-lab/model.ts, bet-model.ts) over its two kept nights: what a card shows adds up to what
// the engine says everybody made, a place is a place, and chips are the bet.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const M = jiti("../src/new/dev/reveal-lab/model.ts");
const B = jiti("../src/new/dev/reveal-lab/bet-model.ts");
const KEPT = require("../src/new/dev/reveal-lab/night.json");
const nights = [7, 8];
const sum = (l) => l.reduce((t, x) => t + x, 0);
const card = (n, id, o) => M.nightOf(n, o).cards.find((c) => c.id === id);

test("what everybody made in the betting pool is their bets by the odds, the free chips lost first", () => {
  for (const n of nights) {
    const t = KEPT.nights[n];
    const is = { boot: t.out, imm: t.immunity, idol: [t.idol ? "yes" : "no"] };
    for (const r of t.games.bank) {
      const nets = Object.entries(r.bets).map(([k, [x, stake]]) => (is[k].length ? M.betNet(is[k].includes(x), stake, k === "idol" ? 2 : 3) : 0));
      const lost = -sum(nets.filter((x) => x < 0));
      assert.equal(r.total - r.was, sum(nets) + Math.min(M.FREE, lost), `Episode ${n}, ${r.who}`);
    }
  }
});

test("a column of points adds up to what the engine scored, before the captain's is doubled", () => {
  for (const n of nights) for (const id of ["fantasy", "cap"]) for (const r of KEPT.nights[n].games[id]) assert.equal(r.total - r.was, sum(r.started.map((x) => x[1])), `Episode ${n}, ${id}, ${r.who}`);
});

test("the number over a column is the sum of what's in it, and your headline says the same", () => {
  for (const n of nights) for (const people of [2, 6, 7, 12]) for (const id of ["fantasy", "cap"]) {
    const c = card(n, id, { people });
    const of = (x) => Number(String(x).replace("−", "-").replace(/,/g, ""));
    for (const col of c.cols) if (!col.none) assert.equal(of(col.top), sum([...col.slices, ...(col.under ?? [])].map((s) => of(s.worth))), `Episode ${n}, ${id}, ${col.who.name}`);
    assert.match(c.headline, new RegExp(`^${c.cols[0].top} points`));
  }
});

test("a place is how many have more, two level share it, and you're always first across", () => {
  assert.deepEqual(M.places([{ total: 5, was: 1 }, { total: 7, was: 1 }, { total: 5, was: 9 }]).map((r) => [r.place, r.placeWas]), [[2, 2], [1, 2], [2, 1]]);
  for (const n of nights) for (const people of [2, 6, 7, 12]) for (const c of M.nightOf(n, { people }).cards) {
    assert.equal(c.cols[0].who.you, true);
    assert.equal(c.cols.length, people);
    const rest = c.cols.slice(1).map((x) => x.who.place);
    assert.deepEqual(rest, [...rest].sort((a, b) => a - b), `${c.id}: the others in order`);
  }
});

test("green is only ever somebody who was right", () => {
  for (const n of nights) {
    const t = KEPT.nights[n];
    for (const s of card(n, "bank").cols.flatMap((c) => c.slices)) if (s.state === "right") assert.ok([...t.out, ...t.immunity].some((x) => KEPT.cast[x].name === s.name) || s.name === (t.idol ? "An idol" : "No idol"), s.name);
    for (const col of card(n, "pool").cols) for (const s of col.slices) if (s.state === "right") assert.ok(!t.out.some((x) => KEPT.cast[x].name === s.name));
  }
});

test("a question nobody could be right about counts for nobody", () => {
  const n = nights.find((x) => !KEPT.nights[x].immunity.length);
  const c = card(n, "sheet");
  assert.equal(c.rows[1].was, "Didn’t count");
  assert.ok(c.cols.every((x) => x.cells[1].state === undefined));
  assert.ok(M.nightOf(n).guesses.find((g) => g.ask === "Who wins immunity?").said.every((s) => s.state === "open" && s.paid === "0"));
});

test("your guesses have every answer you gave, once, with where you gave it", () => {
  for (const n of nights) {
    const l = M.nightOf(n).guesses;
    assert.equal(new Set(l.map((g) => g.ask)).size, l.length);
    for (const g of l) assert.equal(new Set(g.said.map((s) => s.from)).size, g.said.length, g.ask);
  }
});

test("somebody who hasn't watched yet: their place in the row, where they've got to, and nothing of their night", () => {
  for (const n of nights) for (const id of ["fantasy", "cap"]) {
    const all = card(n, id), c = card(n, id, { late: ["kim", "rose"] });
    assert.deepEqual(c.cols.slice(-2).map((x) => x.who.id).sort(), ["kim", "rose"]);
    for (const x of c.cols.slice(-2)) {
      assert.deepEqual([x.none, x.slices, x.under, x.top, x.lines, x.who.place, x.who.upTo], ["Hasn’t watched yet", [], undefined, undefined, undefined, 0, `Ep ${n - 1}`]);
      assert.notEqual(x.who.total, all.cols.find((y) => y.who.id === x.who.id).who.total);
    }
    assert.match(c.headline, /so far$/);
    assert.doesNotMatch(JSON.stringify([c.headline, c.line, c.foot]), /tonight|of 6|Kim|Rose/);
  }
});

test("a yes or a no standing in a column says to what", () => {
  for (const n of nights) for (const s of card(n, "bank").cols.flatMap((c) => [...c.slices, ...(c.lines ?? [])])) assert.doesNotMatch(s.name, /^(yes|no)$/i);
});

const Q = { id: "boot", short: "", ask: "", pays: 3, answers: [] };
test("chips add up: 20 and 20 is 40, and a tap takes the last one back", () => {
  let b = B.put(B.put({}, Q, "a", 20, 500), Q, "a", 20, 500);
  assert.equal(B.addedUp(b.boot.a), 40);
  assert.equal(B.profit(40, 3), 80);
  b = B.back(b, Q, "a");
  assert.equal(B.addedUp(b.boot.a), 20);
  assert.deepEqual(B.back(b, Q, "a").boot, {});
  assert.deepEqual(B.back({}, Q, "a").boot, {});
});

test("two people on one question are two piles of their own", () => {
  const b = B.put(B.put({}, Q, "a", 20, 500), Q, "b", 50, 500);
  assert.deepEqual(b.boot, { a: [20], b: [50] });
  assert.equal(B.staked(b), 70);
});

test("all in is what's left, in one, and one tap takes it back; nobody bets what they haven't got", () => {
  const some = B.put({}, Q, "a", 100, 550);
  const b = B.all(some, Q, "a", 550);
  assert.equal(B.staked(b), 550);
  assert.equal(B.put(b, Q, "a", 20, 550), b);
  assert.equal(B.all(b, Q, "a", 550), b);
  assert.deepEqual(B.back(b, Q, "a"), some);
});

test("a question with a most takes no more than that, over all its answers", () => {
  const live = { ...Q, cap: 40 };
  const b = B.put(B.put({}, live, "a", 20, 500), live, "b", 20, 500);
  assert.equal(B.most(b, live, 500), 0);
  assert.equal(B.put(b, live, "a", 10, 500), b);
});
