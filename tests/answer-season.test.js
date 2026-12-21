// A question game's season for one seat (src/lib/game/answer-season.ts, lane 7 part 9): the Final and Standings tabs' "Your answers"
// reads it: a row a question asked each episode (right of answered, points, a mark a night, the payoff rule's season, the couch's
// counts), the verdict line in the game's terms, and an order question's slots against who left when. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { answerSeasonOf, orderSlotsOf } = jiti("../src/lib/game/answer-season.ts");

const p = (id, right, earned = 0, you = false) => ({ id, name: id[0].toUpperCase() + id.slice(1), you, right, earned });
const night = (episode, id, more) => ({ episode, id, ask: id === "boot" || id === "pot" ? "Who goes home?" : "Who wins immunity?", mine: true, right: true, off: false, earned: 2, people: [], ...more });

test("rows count right of the settled nights you answered, a mark a night, the best earner first", () => {
  const s = answerSeasonOf(
    [
      night(1, "boot", { people: [p("you", true, 2, true), p("riley", false)] }),
      night(2, "boot", { right: false, earned: 0, people: [p("you", false, 0, true), p("riley", true, 2)] }),
      night(3, "boot", { mine: false, right: null, earned: 0, people: [p("riley", true, 2)] }),
      night(1, "imm", { earned: 6, people: [p("you", true, 6, true)] }),
      night(2, "imm", { off: true, right: null, earned: 0, people: [p("you", null, 0, true)] }),
    ],
    { from: 1, through: 3 }
  );
  assert.deepEqual(s.rows.map((r) => r.id), ["imm", "boot"]);
  const boot = s.rows[1];
  assert.equal(boot.right, 1);
  assert.equal(boot.of, 2);
  assert.deepEqual(boot.cells.map((c) => c.mark), ["right", "wrong", "none"]);
  assert.deepEqual(s.rows[0].cells.map((c) => c.mark), ["right", "off", "none"]);
  assert.deepEqual(boot.couch.map((c) => [c.name, c.right, c.of]), [["Riley", 2, 3], ["You", 1, 2]]);
  assert.equal(s.summary, "2 of 3 right · 8 points");
});

test("a night still to settle is a dot, and mid-season says so far", () => {
  const s = answerSeasonOf([night(1, "boot", {}), night(2, "boot", { right: null, earned: 0 })], { from: 1, through: 2, so: true });
  assert.deepEqual(s.rows[0].cells.map((c) => c.mark), ["right", "waiting"]);
  assert.equal(s.summary, "1 of 1 right · 2 points so far");
});

test("only one right says what it paid you alone and what being right with others paid", () => {
  const only = { share: "only" };
  const s = answerSeasonOf(
    [
      night(1, "imm", { ...only, earned: 3, people: [p("you", true, 3, true), p("riley", false)] }),
      night(2, "imm", { ...only, earned: 0, people: [p("you", true, 0, true), p("riley", true)] }),
      night(3, "imm", { ...only, earned: 3, people: [p("you", true, 3, true), p("riley", false)] }),
    ],
    { from: 1, through: 3 }
  );
  assert.equal(s.rows[0].payoff, "You were the only one right twice (+6) · right with others once, which paid nothing");
});

test("a pot that rolls over counts the nights nobody took it and when you did", () => {
  const roll = { rollover: true };
  const s = answerSeasonOf(
    [
      night(1, "pot", { ...roll, right: false, earned: 0, people: [p("you", false, 0, true), p("riley", false)] }),
      night(2, "pot", { ...roll, right: false, earned: 0, people: [p("you", false, 0, true), p("riley", false)] }),
      night(3, "pot", { ...roll, earned: 9, people: [p("you", true, 9, true), p("riley", false)] }),
    ],
    { from: 1, through: 3 }
  );
  assert.equal(s.rows[0].payoff, "Rolled over twice · you took it in Ep 3 (+9)");
});

test("the majority and a split pot say their rule; a plain question has no payoff line", () => {
  const s = answerSeasonOf(
    [night(1, "herd", { majority: true, ask: "Who will most of us say goes home?" }), night(1, "split", { share: "split", earned: 1.5, ask: "Pot" }), night(1, "boot", {})],
    { from: 1, through: 1 }
  );
  const by = Object.fromEntries(s.rows.map((r) => [r.id, r.payoff]));
  assert.equal(by.herd, "You named what most of the couch said 1 of 1 times");
  assert.equal(by.split, "Split between everyone right · your shares came to 1.5 points");
  assert.equal(by.boot, null);
});

test("the couch's hardest question is marked only where one is harder than another", () => {
  const s = answerSeasonOf(
    [night(1, "boot", { people: [p("you", true, 2, true), p("riley", true)] }), night(1, "imm", { right: false, earned: 0, people: [p("you", false, 0, true), p("riley", false)] })],
    { from: 1, through: 1 }
  );
  assert.deepEqual(s.rows.filter((r) => r.hardest).map((r) => r.id), ["imm"]);
  const even = answerSeasonOf([night(1, "boot", { people: [p("you", true, 2, true)] }), night(1, "imm", { people: [p("you", true, 2, true)] })], { from: 1, through: 1 });
  assert.deepEqual(even.rows.filter((r) => r.hardest), []);
});

test("a bank says bets won and the bank against its start; calls say right alone; nothing answered says so", () => {
  const bank = answerSeasonOf([night(1, "boot", { earned: 50 }), night(2, "boot", { right: false, earned: -20 })], { from: 1, through: 2, unit: "bets", start: 500, now: 1952 });
  assert.equal(bank.summary, "1 of 2 bets won · bank 1,952 from 500");
  assert.equal(bank.lead, "1,952");
  assert.equal(bank.sub, "bank from 500 · 1 of 2 bets won");
  assert.equal(bank.rows[0].points, 30);
  assert.equal(answerSeasonOf([night(1, "out", {})], { from: 1, through: 1, unit: "calls" }).summary, "1 of 1 right");
  assert.equal(answerSeasonOf([night(1, "out", { mine: false, right: null })], { from: 1, through: 1 }).summary, "You didn't answer any");
});

test("an order's slots: who left when against your call, two out on one night interchangeable, the rest to come", () => {
  const cast = [
    { id: "a", out: 1 },
    { id: "b", out: 2 },
    { id: "c", out: 3, place: 3 },
    { id: "d", out: 3, place: 2 },
    { id: "e", out: null },
  ];
  const o = orderSlotsOf(["b", "a", "d", "c", "e"], cast);
  assert.deepEqual(o.slots.map((s) => [s.truth, s.ok]), [["a", false], ["b", false], ["c", true], ["d", true], [null, null]]);
  assert.equal(o.right, 2);
  assert.equal(o.of, 4);
});

test("a rule says nothing of a question that never settled for you; two questions in the same words each say their rule", () => {
  const never = answerSeasonOf([night(1, "imm", { share: "only", off: true, right: null, earned: 0, people: [p("you", null, 0, true)] })], { from: 1, through: 1 });
  assert.equal(never.rows[0].payoff, null);
  const two = answerSeasonOf(
    [night(1, "boot", {}), night(1, "pot", { share: "split", rollover: true, earned: 3, people: [p("you", true, 3, true)] }), night(2, "pot", { share: "split", rollover: true, right: false, earned: 0, people: [p("you", false, 0, true)] })],
    { from: 1, through: 2 }
  );
  assert.deepEqual(two.rows.map((r) => r.ask).sort(), ["Who goes home?", "Who goes home? · the pot"].sort());
  assert.equal(two.rows.find((r) => r.id === "pot").payoff, "Split between everyone right · rolled over once · your shares came to 3 points");
});

test("an order asked of fewer than everyone has only those slots", () => {
  const o = orderSlotsOf(["a", "b"], [{ id: "a", out: 1 }, { id: "b", out: 2 }, { id: "c", out: 3 }]);
  assert.equal(o.slots.length, 2);
  assert.equal(o.right, 2);
  assert.equal(o.of, 2);
});

test("a question that never came up is a line at the foot, not a strip of nothing", () => {
  const s = answerSeasonOf(
    [night(1, "imm", { off: true, right: null, earned: 0, people: [p("you", null, 0, true)] }), night(1, "boot", { earned: 0 })],
    { from: 1, through: 1 }
  );
  assert.deepEqual(s.rows.map((r) => [r.id, r.never]), [["boot", false], ["imm", true]]);
  assert.equal(s.lead, "1 of 1");
  assert.equal(s.sub, "right · 0 points");
});
