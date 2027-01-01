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
const of = (x) => Number(String(x).replace("−", "-").replace(/,/g, ""));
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
  for (const n of nights) for (const people of [2, 6, 7, 12]) for (const id of ["fantasy", "cap"]) for (const captain of [false, true]) {
    const c = card(n, id, { people, captain });
    for (const col of c.cols) if (!col.none) assert.equal(of(col.top), sum([...col.slices, ...(col.under ?? [])].map((s) => of(s.worth))), `Episode ${n}, ${id}, ${col.who.name}`);
    assert.match(c.headline, new RegExp(`^${c.cols[0].top} points`));
  }
});

test("nobody counts twice unless the league has a captain, and then one of each person's does, and never in Salary cap", () => {
  const marks = (c) => c.cols.map((x) => [...x.slices, ...(x.under ?? [])].filter((s) => s.tag).length);
  for (const n of nights) {
    assert.ok(marks(card(n, "fantasy")).every((k) => k === 0));
    assert.ok(marks(card(n, "fantasy", { captain: true })).every((k) => k === 1));
    for (const captain of [false, true]) assert.ok(marks(card(n, "cap", { captain })).every((k) => k === 0));
    for (const r of KEPT.nights[n].games.fantasy) assert.equal(card(n, "fantasy").cols.find((x) => x.who.id === r.who).who.total, M.num(r.total));
  }
});

test("Salary cap is three people each, nobody twice, all of them counted", () => {
  for (const n of nights) for (const people of [2, 6, 12]) for (const c of card(n, "cap", { people }).cols) {
    const names = [...c.slices, ...(c.under ?? [])].map((s) => s.name);
    assert.equal(names.length, 3, `Episode ${n}, ${c.who.name}`);
    assert.equal(new Set(names).size, 3);
    assert.deepEqual(c.lines.map((l) => l.name).sort(), [...names].sort(), "nobody in reserve");
  }
});

test("Secret Traitors is only there for one that's still being played", () => {
  for (const n of nights) {
    assert.equal(card(n, "traitors"), undefined);
    assert.ok(card(n, "traitors", { traitors: true }).secret);
  }
});

const pools = nights.flatMap((n) => [2, 6, 12].flatMap((people) => [undefined, 1, 3, 14, 30].map((season) => [`Episode ${n}, ${people} people, ${season ?? "its own"}`, card(n, "pool", { people, season }), season ?? n])));
test("the survival pool is an episode a row, the latest on top, the same rows for everybody, and nothing where there was no pick", () => {
  for (const [what, c, long] of pools) {
    assert.deepEqual(c.rows.map((r) => r.ask), Array.from({ length: long }, (_, i) => `${long - i}`), what);
    for (const x of c.cols) assert.equal(x.cells.length, long, what);
  }
  for (const n of nights) for (const r of KEPT.nights[n].games.pool) assert.deepEqual(card(n, "pool").cols.find((x) => x.who.id === r.who).cells.map((x) => x?.name ?? null), [...r.picks].reverse().map((x) => (x ? KEPT.cast[x].name : null)));
  assert.ok(pools.some(([, c]) => c.cols.some((x) => x.cells.includes(null))), "somebody missed one");
});

test("the number under somebody in the survival pool is faces you can count, and it's only in a row while the run's still going", () => {
  for (const [what, c] of pools) for (const x of c.cols) {
    const right = x.cells.map((y) => y?.state === "right"), runs = right.map((y) => (y ? "x" : " ")).join("").split(" ").map((y) => y.length);
    assert.equal(of(x.who.total), Math.max(...runs), `${what}, ${x.who.name}`);
    assert.equal(x.who.unit, runs[0] === Math.max(...runs) ? "in a row" : "best run", `${what}, ${x.who.name}`);
  }
  for (const n of nights) for (const r of KEPT.nights[n].games.pool) assert.equal(card(n, "pool").cols.find((x) => x.who.id === r.who).who.total, `${r.total}`, "as the engine has it");
  for (const [what, c] of pools) {
    const said = /(\d+) in a row/.exec(c.headline), right = c.cols[0].cells.map((y) => y?.state === "right"), from = right[0] ? 0 : 1;
    if (said) assert.equal(Number(said[1]), right.slice(from).concat(false).indexOf(false), `${what}: ${c.headline}`);
  }
});

test("the survival pool counted in points: nobody picks anybody twice, and the number is the faces' points", () => {
  for (const n of nights) for (const x of card(n, "pool", { points: true }).cols) {
    assert.equal(new Set(x.cells.map((y) => y.name)).size, n, `Episode ${n}, ${x.who.name}`);
    assert.equal(of(x.who.total), sum(x.cells.map((y) => of(y.worth))));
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
    const is = { "Who goes home?": t.out, "Who wins immunity?": t.immunity };
    const bank = card(n, "bank");
    bank.rows.forEach((r, q) => { for (const s of bank.cols.flatMap((c) => c.bets[q])) assert.equal(s.state, r.was === "Didn’t count" ? undefined : (is[r.ask]?.some((x) => KEPT.cast[x].name === s.name) ?? s.name === (t.idol ? "Yes" : "No")) ? "right" : "wrong", `${r.ask} ${s.name}`); });
    for (const col of card(n, "pool").cols) if (col.cells[0]?.state === "right") assert.ok(!t.out.some((x) => KEPT.cast[x].name === col.cells[0].name));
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

test("a yes or a no with no question over it says to what", () => {
  for (const n of nights) for (const asks of [undefined, 4]) for (const s of [card(n, "bank", { asks }), ...card(n, "bank", { asks }).cols.flatMap((c) => c.lines ?? [])]) assert.doesNotMatch(s.name ?? s.headline, /^(yes|no)( |$)(?!idol|bets)/i);
});

const banks = nights.flatMap((n) => [2, 6, 7, 12].flatMap((people) => [undefined, 1, 2, 4].map((asks) => [`Episode ${n}, ${people} people, ${asks ?? "its own"} questions`, card(n, "bank", { people, asks })])));
test("a row a question somebody bet on, and everybody's rows add up to what they came away with, the free chips counted", () => {
  for (const [what, c] of banks) {
    assert.ok(c.rows.length, what);
    c.rows.forEach((r, q) => assert.ok(c.cols.some((x) => x.bets[q].length), `${what}: nobody's on "${r.ask}"`));
    for (const x of c.cols) {
      assert.equal(x.bets.length, c.rows.length);
      const nets = x.bets.flat().map((b) => (b.state === "right" ? of(b.worth) : b.state === "wrong" ? -of(b.worth) : 0));
      if (x.none) assert.equal(nets.length, 0);
      else {
        assert.equal(of(x.top), sum(nets) + Math.min(M.FREE, -sum(nets.filter((y) => y < 0))), `${what}, ${x.who.name}`);
        assert.equal(of(x.top), sum(x.lines.map((l) => l.p)), `${what}, ${x.who.name}, line by line`);
      }
    }
  }
});

test("every bet is drawn on one scale: the same stake the same height in any row, more always taller, and none too short for a face and its name", () => {
  for (const [what, c] of banks) for (const room of [110, 160, 230, 400, 900]) {
    const rows = c.rows.map((_, q) => c.cols.map((x) => x.bets[q]));
    const b = M.barsOf(rows, room, 40, 52), all = rows.flat(2).sort((x, y) => x.size - y.size);
    for (const [i, x] of all.entries()) {
      assert.ok(b.of(x.size) >= (x.tag ? 52 : 40) - 0.01, `${what}, ${room}: ${x.size} is ${b.of(x.size)}`);
      if (i) assert.ok(x.size === all[i - 1].size || b.of(x.size) > b.of(all[i - 1].size), `${what}, ${room}`);
    }
    rows.forEach((cols, q) => assert.equal(b.rows[q], Math.max(...cols.map((l) => sum(l.map((x) => b.of(x.size)))))));
    if (b.fits) assert.ok(sum(b.rows) <= room + 0.5, what);
  }
  // With the room for it, twice the stake is twice as tall.
  const wide = M.barsOf([[[{ size: 100 }], [{ size: 200 }]], [[{ size: 50 }, { size: 50 }]]], 300, 20, 30);
  assert.ok(Math.abs(wide.of(200) - 2 * wide.of(100)) < 0.01);
  assert.ok(Math.abs(wide.rows[1] - wide.of(100)) < 0.01);
});

test("every picture of faces says what they were picked for", () => {
  for (const n of nights) for (const c of M.nightOf(n).cards) if (["bets", "rank", "grid", "weeks"].includes(c.kind)) assert.ok(c.ask?.ask || c.rows?.[0]?.ask, `Episode ${n}, ${c.id}`);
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
