/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-unused-expressions -- CommonJS, like the other tests */
// A table of chips (src/lib/game/chips.ts): what's shown, what's sent and what the server has never come apart, whichever way the chips go. Every way to lose count: all in and back, a pile taken
// across, two phones, the clock running out with chips on, no connection, a no from the server. No server, no database, no screen.
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src") } })("../src/lib/game/chips.ts");

const ASKS = [
  { id: "boot", piles: 2, cap: null, open: true },
  { id: "imm", piles: 2, cap: null, open: true },
  { id: "idol", piles: 1, cap: null, open: true },
  { id: "both", piles: 1, cap: null, open: true, ticket: true },
];
const PURSE = { free: 100, one: null, bank: 450 };
const sum = (t) => ASKS.reduce((n, a) => n + C.onIt(t.on(a.id)), 0);
/** A table whose sends wait till they're told how they went. */
function table(mine = {}, purse = PURSE, asks = ASKS) {
  const out = { sends: [], refused: [], runs: [] };
  const t = new C.BetTable({
    send: (values) => new Promise((yes, no) => out.sends.push({ values, yes, no })),
    refused: (e) => out.refused.push(e.message),
    later: (run) => (out.runs.push(run), () => (out.runs = out.runs.filter((x) => x !== run))),
  });
  t.heard(asks, purse, mine);
  const go = async () => { const all = out.runs; out.runs = []; all.forEach((r) => r()); await new Promise((r) => setImmediate(r)); };
  return Object.assign(out, { t, go });
}
const rest = () => new Promise((r) => setImmediate(r));

test("what's left is the bank as it's shown, and what's free, less what's down", () => {
  const free = { free: 100, one: 50, bank: 2186, up: 1 }; // (Bank 2,187: 2,186.5 of it)
  assert.deepEqual(C.leftIn(free, [50, 20]), { left: 2187 + 100 - 70, free: 30 });
  assert.deepEqual(C.leftIn({ free: 0, one: null, bank: 400.5 }, [100]), { left: 401 - 100, free: 0 });
  assert.deepEqual(C.leftIn({ free: 0, one: null, bank: 400.4 }, [100]), { left: 400 - 100, free: 0 });
  // (All of it down: half a chip can't be bet, so nothing's left.)
  assert.deepEqual(C.leftIn({ free: 0, one: null, bank: 400.5 }, [400]), { left: 0, free: 0 });
});

test("one tap is a bet of 10, and every chip after it adds", () => {
  const { t } = table();
  assert.deepEqual(t.tap("boot", "mike"), { on: "mike", short: null });
  assert.deepEqual(t.on("boot"), { mike: [10] });
  assert.equal(t.chip("boot", "mike", 20), null);
  assert.equal(t.chip("boot", "mike", 20), null);
  assert.deepEqual(t.on("boot"), { mike: [10, 20, 20] });
  assert.deepEqual(t.left(), { left: 500, free: 50 });
  // Tapped again it's only the one the next chip goes on.
  t.tap("boot", "mike");
  assert.equal(C.onIt(t.on("boot")), 50);
  t.back("boot", "mike");
  assert.deepEqual(t.on("boot"), { mike: [10, 20] });
});

test("two people on one question are two piles, a third is refused; a yes or no's pile goes across", () => {
  const { t } = table();
  t.tap("boot", "mike"), t.chip("boot", "mike", 50), t.tap("boot", "rose");
  assert.deepEqual(t.on("boot"), { mike: [10, 50], rose: [10] });
  assert.equal(t.tap("boot", "dev").short, "piles");
  assert.deepEqual(Object.keys(t.on("boot")), ["mike", "rose"]);
  assert.deepEqual(t.values().boot, { answer: ["mike", "rose"], stake: 70, each: [60, 10] });
  t.back("boot", "rose");
  assert.deepEqual(t.values().boot, { answer: "mike", stake: 60 });
  t.tap("idol", "yes"), t.chip("idol", "yes", 20), t.tap("idol", "no");
  assert.deepEqual(t.on("idol"), { no: [10, 20] });
});

test("a chip that's too big puts down what fits, and says why", () => {
  const capped = table({}, PURSE, [{ id: "boot", piles: 2, cap: 40, open: true }]).t;
  capped.tap("boot", "mike"), capped.chip("boot", "mike", 20);
  assert.equal(capped.chip("boot", "mike", 20), "most");
  assert.deepEqual(capped.on("boot"), { mike: [10, 20, 10] });
  assert.equal(capped.tap("boot", "rose").short, "most", "nothing more can go on this one");
  const few = table({}, { free: 0, one: null, bank: 25 }).t;
  few.tap("boot", "mike");
  assert.equal(few.chip("boot", "mike", 20), "left");
  assert.equal(C.onIt(few.on("boot")), 25);
  assert.equal(few.tap("imm", "rose").short, "left");
  assert.deepEqual(few.on("imm"), {});
});

test("all in is one chip: a tap on it takes all of it back", () => {
  const { t } = table();
  t.tap("imm", "ana");
  t.tap("boot", "mike");
  t.all("boot", "mike");
  assert.deepEqual(t.left(), { left: 0, free: 0 });
  assert.equal(sum(t), 550);
  assert.equal(t.chip("imm", "ana", 20), "left");
  assert.equal(sum(t), 550);
  t.back("boot", "mike");
  assert.deepEqual(t.left(), { left: 530, free: 80 });
});

test("the free ones go first; so many of them on one bet where the game says", () => {
  const { t } = table({}, { free: 100, one: 50, bank: 100 });
  assert.equal(t.more("boot"), 150);
  t.tap("boot", "mike"), t.chip("boot", "mike", 100);
  assert.deepEqual(t.left(), { left: 90, free: 50 }, "50 of the free ones on it, 60 of the bank");
  assert.equal(t.more("imm"), 90);
  t.all("imm", "ana");
  assert.deepEqual(t.left(), { left: 0, free: 0 });
});

test("taking the last chip off a bet takes off the one that stood on it too", () => {
  const { t } = table();
  t.tap("boot", "mike"), t.tap("imm", "ana"), t.tap("both", C.comboKey(["imm", "boot"]));
  assert.deepEqual(t.values().both, { legs: ["boot", "imm"], stake: 10 });
  t.back("imm", "ana");
  assert.equal(t.dropped, true);
  assert.deepEqual(t.values(), { boot: { answer: "mike", stake: 10 }, imm: null, idol: null, both: null });
});

test("what's saved comes back as the chips it is, and an older split as its two halves", () => {
  for (const v of [{ answer: "mike", stake: 130 }, { answer: ["mike", "rose"], stake: 60, each: [40, 20] }]) assert.deepEqual(C.answerOf(C.pilesOf(v)), v);
  assert.deepEqual(C.pilesOf({ answer: ["mike", "rose"], stake: 60 }), { mike: [20, 10], rose: [20, 10] });
  assert.deepEqual(C.pilesOf({ legs: ["imm", "boot"], stake: 25 }), { "boot+imm": [20, 5] });
  for (const v of [null, undefined, { answer: "mike", stake: 0 }, "mike"]) assert.deepEqual(C.pilesOf(v), {});
});

test("sent a moment after the last tap, all that's changed at once", async () => {
  const x = table();
  x.t.tap("boot", "mike"), x.t.chip("boot", "mike", 20), x.t.tap("imm", "ana");
  assert.equal(x.sends.length, 0);
  await x.go();
  assert.deepEqual(x.sends.map((s) => s.values), [{ boot: { answer: "mike", stake: 30 }, imm: { answer: "ana", stake: 10 } }]);
  x.sends[0].yes({});
  await rest();
  assert.equal(x.t.busy(), false);
  // And nothing's sent again when nothing's changed.
  await x.t.flush();
  assert.equal(x.sends.length, 1);
});

test("tapped on while the one before is on its way: the older one's answer changes nothing", async () => {
  const x = table();
  x.t.tap("boot", "mike");
  await x.go();
  x.t.chip("boot", "mike", 50);
  x.sends[0].yes({});
  await rest();
  // (A page read meanwhile has the 10.)
  x.t.heard(ASKS, PURSE, { boot: { answer: "mike", stake: 10 } });
  assert.equal(C.onIt(x.t.on("boot")), 60);
  await x.go();
  assert.deepEqual(x.sends[1].values, { boot: { answer: "mike", stake: 60 } });
  x.sends[1].no(new Error("no"));
  await rest();
  assert.deepEqual(x.t.on("boot"), { mike: [10] }, "back to what got in");
  assert.deepEqual(x.refused, ["no"]);
});

test("the older one refused as the newer one's on its way: it's the newer one's answer that's heard", async () => {
  const x = table();
  x.t.tap("boot", "mike");
  await x.go();
  x.t.tap("imm", "ana");
  await x.go();
  x.sends[0].no(new Error("changed before it was sent"));
  await rest();
  assert.deepEqual(x.refused, []);
  assert.deepEqual(x.sends[1].values, { boot: { answer: "mike", stake: 10 }, imm: { answer: "ana", stake: 10 } }, "it has both");
  x.sends[1].yes({});
  await rest();
  assert.equal(sum(x.t), 20);
});

test("another phone's bets come in where nothing's been touched here, and what's left is right", () => {
  const { t } = table();
  t.tap("boot", "mike");
  t.heard(ASKS, PURSE, { imm: { answer: "ana", stake: 400 } });
  assert.deepEqual(t.left(), { left: 140, free: 0 });
  assert.equal(C.onIt(t.on("boot")), 10);
  assert.equal(C.onIt(t.on("imm")), 400);
  // More than there is, put down in two places: nothing more goes on, and never less than nothing.
  t.heard(ASKS, { free: 100, one: null, bank: 0 }, { imm: { answer: "ana", stake: 100 } });
  assert.deepEqual(t.left(), { left: 0, free: 0 });
  assert.equal(t.more("boot"), 0);
});

test("the clock runs out with chips on: what got in stays, what hadn't goes back", async () => {
  const x = table({ boot: { answer: "mike", stake: 30 } });
  x.t.chip("boot", "mike", 50);
  x.t.heard(ASKS.map((a) => ({ ...a, open: false })), PURSE, { boot: { answer: "mike", stake: 30 } });
  assert.equal(C.onIt(x.t.on("boot")), 30);
  x.t.tap("imm", "ana"), x.t.chip("boot", "mike", 20), x.t.back("boot", "mike");
  assert.equal(sum(x.t), 30);
  await x.go();
  assert.equal(x.sends.length, 0);
});

test("whatever's tapped, in whatever order, the chips add up", async () => {
  // A few hundred taps, the server answering or refusing as it goes: what's on the table and what's left is always what there was.
  let seed = 7;
  const r = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  const x = table();
  const people = ["mike", "rose", "ana", "dev"];
  let server = {};
  for (let i = 0; i < 600; i++) {
    const q = ["boot", "imm", "idol"][r(3)];
    const a = q === "idol" ? ["yes", "no"][r(2)] : people[r(4)];
    const k = r(8);
    if (k < 3) x.t.tap(q, a);
    else if (k < 5) x.t.chip(q, Object.keys(x.t.on(q))[0] ?? a, C.TRAY[r(3)]);
    else if (k === 5) x.t.all(q, Object.keys(x.t.on(q))[0] ?? a);
    else if (k === 6) x.t.back(q, Object.keys(x.t.on(q))[0] ?? a);
    else if (C.onIt(x.t.on("boot")) && C.onIt(x.t.on("imm"))) x.t.tap("both", "boot+imm");
    assert.equal(sum(x.t) + x.t.left().left, 550, `after ${i}`);
    for (const v of Object.values(x.t.values())) if (v?.each) assert.equal(C.answerOf(C.pilesOf(v)).stake, v.stake);
    if (r(4) === 0) {
      await x.go();
      const s = x.sends.at(-1);
      if (s && !s.done) {
        s.done = true;
        if (r(5)) (server = { ...server, ...s.values }), s.yes({});
        else s.no(new Error("no"));
        await rest();
        if (!x.t.busy()) for (const [id, v] of Object.entries(x.t.values())) assert.deepEqual(v, server[id] ?? null, `${id} after ${i}`);
      }
    }
  }
});

test("two phones at once: the second is held to what's left after what the first wrote, and a settled bet stays settled", () => {
  const bet = (question, episode, stake) => ({ question, episode, answer: { answer: "x", stake } });
  const mine = (q) => q !== "fun";
  // Read: 100 on last week's, settled since (not in `held`), and 30 on tonight's.
  const was = [bet("boot", 7, 100), bet("boot", 8, 30)];
  const held = new Map([["boot|8", 30]]);
  // The other phone wrote 200 on immunity, and took tonight's first bet back, and answered something that's no bet.
  const now = [bet("boot", 7, 100), bet("imm", 8, 200), bet("fun", 8, 9)];
  assert.deepEqual([...C.heldAfter(held, was, now, mine)], [["boot|8", 0], ["imm|8", 200]]);
  assert.deepEqual([...held], [["boot|8", 30]], "what was read isn't touched");
  assert.deepEqual([...C.heldAfter(held, was, was, mine)], [["boot|8", 30]], "nothing written since: as it was");
});
