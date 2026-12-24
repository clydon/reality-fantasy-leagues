// The wallet (src/lib/game/wallet/index.js; round e3b, the user's rules of 2026-12-11): a seat's money in any game that stakes: a
// balance, bonus bets each period that lapse, and a limit on what one period draws from the balance. Pure arithmetic, every number
// below worked out by hand; it knows nothing of questions, shows or sports (a game of questions' bank reads it through game-spec
// answers.js stakeMost and AnswerLogic.grade: tests/money.test.js). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const W = require("../src/lib/game/wallet/index.js");

const POOL = { start: 500, bonus: 100, most: 100 };
// The betting pool as the user loosened it (2026-12-12): half the bonus bets at most on one bet, the bank on top.
const ONE = { start: 500, bonus: 100, most: 100, one: 50 };
const room = (o) => W.room({ terms: POOL, periods: [], ...o });

test("terms: read the one way, bonus 0, most and one null when they're left out", () => {
  assert.deepEqual(W.terms({ start: 500, bonus: 100, most: 100 }), { start: 500, bonus: 100, most: 100, one: null });
  assert.deepEqual(W.terms({ start: 500 }), { start: 500, bonus: 0, most: null, one: null });
  // game-spec bankOf's read of a spec, as it is.
  assert.deepEqual(W.terms({ start: 500, out: false, bonus: 0, most: null }), { start: 500, bonus: 0, most: null, one: null });
  assert.deepEqual(W.terms({ start: 0, bonus: 50 }), { start: 0, bonus: 50, most: null, one: null });
  for (const none of [null, undefined, 500, "bank", []]) assert.deepEqual(W.terms(none), { start: 0, bonus: 0, most: null, one: null });
  // Nothing that isn't an amount is one.
  assert.deepEqual(W.terms({ start: -5, bonus: NaN, most: 0 }), { start: 0, bonus: 0, most: null, one: null });
  assert.deepEqual(W.terms(W.terms(POOL)), { ...POOL, one: null }, "terms of terms are the same");
  // The most bonus bets on one stake: only beside bonus bets, and only below them (all of them is no limit).
  assert.deepEqual(W.terms(ONE), { start: 500, bonus: 100, most: 100, one: 50 });
  assert.equal(W.terms({ start: 500, one: 50 }).one, null, "no bonus bets, nothing to hold");
  assert.equal(W.terms({ start: 500, bonus: 100, one: 100 }).one, null);
  assert.equal(W.terms({ start: 500, bonus: 100, one: 250 }).one, null);
});

test("exposure: what a period's stakes put of the balance at risk, past what its bonus bets cover", () => {
  assert.equal(W.exposure(0, POOL), 0);
  assert.equal(W.exposure(60, POOL), 0, "all bonus bets");
  assert.equal(W.exposure(100, POOL), 0);
  assert.equal(W.exposure(150, POOL), 50);
  assert.equal(W.exposure(150, { start: 500 }), 150, "no bonus bets: all of it");
  // A period partly settled: its bonus bets have covered 70 already, so 30 of them are left for what's still on the line.
  assert.equal(W.exposure(50, POOL, 70), 20);
  assert.equal(W.exposure(50, POOL, 100), 50, "its bonus bets spent");
  assert.equal(W.exposure(50, POOL, 250), 50, "never more cover than the bonus");
});

test("covered: a period's bonus bets cover its losing stakes first, up to the bonus", () => {
  assert.equal(W.covered(0, POOL), 0);
  assert.equal(W.covered(40, POOL), 40);
  assert.equal(W.covered(100, POOL), 100);
  assert.equal(W.covered(120, POOL), 100);
  assert.equal(W.covered(120, { start: 500 }), 0, "no bonus bets, nothing covered");
  assert.equal(W.covered(-5, POOL), 0);
});

test("room in a period: the bonus bets first, then the balance up to the limit, less what's down there already", () => {
  assert.equal(room({ balance: 500, period: 4 }), 200, "100 bonus bets and 100 from the bank");
  assert.equal(room({ balance: 500, period: 4, periods: [{ period: 4, staked: 150 }] }), 50);
  assert.equal(room({ balance: 500, period: 4, periods: [{ period: 4, staked: 200 }] }), 0);
  assert.equal(room({ balance: 500, period: 4, periods: [{ period: 4, staked: 60 }, { period: 4, staked: 40 }] }), 100, "entries for one period add up");
  // The balance holds it where it's smaller than the limit.
  assert.equal(room({ balance: 30, period: 4 }), 130);
  assert.equal(room({ balance: 0, period: 4 }), 100, "an empty bank still has its bonus bets");
  assert.equal(room({ balance: 0, period: 4, periods: [{ period: 4, staked: 100 }] }), 0);
  assert.equal(room({ balance: -20, period: 4 }), 100, "a balance below nothing takes none of the bonus bets");
  // No limit: all of the balance past the bonus bets.
  assert.equal(W.room({ terms: { start: 500, bonus: 100 }, balance: 500, period: 4, periods: [] }), 600);
  // A limit and no bonus bets.
  assert.equal(W.room({ terms: { start: 500, most: 100 }, balance: 500, period: 4, periods: [{ period: 4, staked: 30 }] }), 70);
  assert.equal(W.room({ terms: { start: 500, most: 100 }, balance: 40, period: 4, periods: [] }), 40);
  // Neither: the balance less what's down, whichever period it's in (what a bank always was).
  assert.equal(W.room({ terms: { start: 500 }, balance: 500, period: 4, periods: [{ period: 4, staked: 30 }, { period: 3, staked: 50 }, { period: null, staked: 20 }] }), 400);
  // Whole numbers: a balance with cents stakes what's whole of it.
  assert.equal(W.room({ terms: { start: 500 }, balance: 8.33, period: 1, periods: [] }), 8);
  assert.equal(room({ balance: 30.5, period: 4 }), 130);
});

test("room: what's still on the line elsewhere is held back, less what its own bonus bets cover", () => {
  // Another period still to settle with 150 down: 50 of the bank is at risk there.
  assert.equal(room({ balance: 500, period: 5, periods: [{ period: 4, staked: 150 }] }), 200, "the limit still holds it: 100 and 100");
  assert.equal(room({ balance: 120, period: 5, periods: [{ period: 4, staked: 150 }] }), 170, "100 bonus bets and the 70 of the bank not at risk in period 4");
  assert.equal(room({ balance: 120, period: 5, periods: [{ period: 4, staked: 80 }] }), 200, "period 4's stakes are all bonus bets: nothing of the bank at risk");
  assert.equal(room({ balance: 40, period: 5, periods: [{ period: 4, staked: 150 }] }), 100, "the bank all at risk: the bonus bets only");
  // Two other periods, each its own bonus bets.
  assert.equal(room({ balance: 120, period: 6, periods: [{ period: 4, staked: 150 }, { period: 5, staked: 130 }] }), 140);
  // A stake outside any period has no bonus bets: all of it is held back.
  assert.equal(room({ balance: 120, period: 5, periods: [{ period: null, staked: 90 }] }), 130);
  // A period partly settled: its bonus bets covered 100 of what it lost already, so what's still down there is all the bank's.
  assert.equal(room({ balance: 120, period: 5, periods: [{ period: 4, staked: 50, covered: 100 }] }), 170);
  assert.equal(room({ balance: 120, period: 5, periods: [{ period: 4, staked: 50, covered: 70 }] }), 200, "30 of its bonus bets left: 20 at risk");
});

test("room outside any period: no bonus bets, no limit a period", () => {
  assert.equal(room({ balance: 500, period: null }), 500);
  assert.equal(room({ balance: 500, period: null, periods: [{ period: null, staked: 120 }] }), 380);
  assert.equal(room({ balance: 500, period: null, periods: [{ period: 4, staked: 150 }, { period: null, staked: 120 }] }), 330, "period 4 puts 50 at risk");
  assert.equal(room({ balance: 500, period: undefined, periods: [{ period: 4, staked: 80 }] }), 500);
});

test("room where a period's stakes settle at different times: the balance is never staked below nothing, the limit counts them all", () => {
  // 100 settled and lost there (covered whole), 0 still down: the bonus bets are spent, 100 may still come from the bank.
  assert.equal(room({ balance: 500, period: 4, periods: [{ period: 4, staked: 0, settled: 100, covered: 100 }] }), 100);
  // 100 settled and won: the limit holds the period's stakes to 200 in all.
  assert.equal(room({ balance: 700, period: 4, periods: [{ period: 4, staked: 0, settled: 100 }] }), 100);
  // 150 settled (120 of it lost, 100 covered): 50 of the limit is left.
  assert.equal(room({ balance: 480, period: 4, periods: [{ period: 4, staked: 0, settled: 150, covered: 100 }] }), 50);
  // An empty bank with its cover spent has nothing.
  assert.equal(room({ balance: 0, period: 4, periods: [{ period: 4, staked: 0, settled: 100, covered: 100 }] }), 0);
});

test("roomParts: what the most is made of, and which limit holds the bank's part", () => {
  const parts = (o) => W.roomParts({ terms: POOL, periods: [], ...o });
  assert.deepEqual(parts({ balance: 500, period: 4 }), { most: 200, bonus: 100, bank: 100, by: "limit" });
  assert.deepEqual(parts({ balance: 500, period: 4, periods: [{ period: 4, staked: 60 }] }), { most: 140, bonus: 40, bank: 100, by: "limit" });
  assert.deepEqual(parts({ balance: 500, period: 4, periods: [{ period: 4, staked: 150 }] }), { most: 50, bonus: 0, bank: 50, by: "limit" });
  assert.deepEqual(parts({ balance: 500, period: 4, periods: [{ period: 4, staked: 200 }] }), { most: 0, bonus: 0, bank: 0, by: "limit" });
  assert.deepEqual(parts({ balance: 30, period: 4 }), { most: 130, bonus: 100, bank: 30, by: "balance" });
  assert.deepEqual(parts({ balance: 0, period: 4 }), { most: 100, bonus: 100, bank: 0, by: "balance" });
  assert.deepEqual(parts({ balance: 0, period: 4, periods: [{ period: 4, staked: 100 }] }), { most: 0, bonus: 0, bank: 0, by: "balance" });
  assert.deepEqual(parts({ balance: 500, period: null }), { most: 500, bonus: 0, bank: 500, by: "balance" });
  assert.deepEqual(W.roomParts({ terms: { start: 500, bonus: 100 }, balance: 500, period: 4, periods: [] }), { most: 600, bonus: 100, bank: 500, by: "balance" });
  // room is its most.
  for (const o of [{ balance: 500, period: 4 }, { balance: 30, period: 4, periods: [{ period: 3, staked: 150 }] }, { balance: 500, period: null }]) assert.equal(room(o), parts(o).most);
});

test("night: a period in numbers", () => {
  const night = (stakes, terms = POOL) => W.night({ terms, stakes });
  // Never bet: every bonus bet lapsed.
  assert.deepEqual(night([]), { staked: 0, bonusUsed: 0, fromBank: 0, lapsed: 100, won: 0, lost: 0, covered: 0, net: 0 });
  // 100 on a who-bet at x3, right: +200, the bonus bets used.
  assert.deepEqual(night([{ stake: 100, net: 200 }]), { staked: 100, bonusUsed: 100, fromBank: 0, lapsed: 0, won: 200, lost: 0, covered: 0, net: 200 });
  // 60 lost: the bonus bets cover it; 40 of them never used.
  assert.deepEqual(night([{ stake: 60, net: -60 }]), { staked: 60, bonusUsed: 60, fromBank: 0, lapsed: 40, won: 0, lost: 60, covered: 60, net: 0 });
  // The spec's own example: 100 bonus, 150 staked, 120 of it lost: -20.
  assert.deepEqual(night([{ stake: 120, net: -120 }, { stake: 30, net: 30 }]), { staked: 150, bonusUsed: 100, fromBank: 50, lapsed: 0, won: 30, lost: 120, covered: 100, net: 10 });
  assert.equal(night([{ stake: 120, net: -120 }, { stake: 30 }]).net, -20, "and with the other 30 still to settle (or void): 120 lost, 100 covered");
  // A great night without a ticket: 200 on a who-bet that hits.
  assert.equal(night([{ stake: 200, net: 400 }]).net, 400);
  // Every stake lost past the bonus bets.
  assert.deepEqual(night([{ stake: 100, net: -100 }, { stake: 100, net: -100 }]), { staked: 200, bonusUsed: 100, fromBank: 100, lapsed: 0, won: 0, lost: 200, covered: 100, net: -100 });
  // No bonus bets: what a bank always did.
  assert.deepEqual(night([{ stake: 40, net: -40 }, { stake: 10, net: 10 }], { start: 500 }), { staked: 50, bonusUsed: 0, fromBank: 50, lapsed: 0, won: 10, lost: 40, covered: 0, net: -30 });
  // To the cent.
  assert.equal(night([{ stake: 3, net: 4.5 }, { stake: 1, net: 0.14 }]).won, 4.64);
});

test("the rules hold together: whatever a seat stakes within its room, losing all of it never takes the balance below nothing", () => {
  // A seeded walk over many nights: stake up to the room in a few bets each period, some periods left to settle later, everything lost.
  // A seeded source (mulberry32): the same bets every run.
  let seed = 7;
  const rand = (n) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
  for (const terms of [POOL, { start: 500, bonus: 100 }, { start: 50, bonus: 100, most: 250 }, { start: 0, bonus: 50 }, { start: 300, most: 60 }, { start: 300 }]) {
    let balance = terms.start;
    const open = new Map();
    for (let period = 1; period <= 40; period++) {
      for (let bet = 0; bet < 3; bet++) {
        const periods = [...open].map(([p, staked]) => ({ period: p, staked }));
        const most = W.room({ terms, balance, period, periods });
        const stake = most ? rand(most + 1) : 0;
        if (stake) open.set(period, (open.get(period) || 0) + stake);
      }
      const total = open.get(period) || 0;
      assert.ok(total <= (terms.bonus || 0) + (terms.most ?? Infinity), `${JSON.stringify(terms)}: period ${period} within its limit`);
      // Settle a period (every stake lost) now, or two periods later.
      for (const [p, staked] of [...open]) {
        if (p === period && rand(3) === 0) continue;
        balance += W.night({ terms, stakes: [{ stake: staked, net: -staked }] }).net;
        open.delete(p);
      }
      assert.ok(balance >= 0, `${JSON.stringify(terms)}: period ${period} left ${balance}`);
    }
  }
});

test("one: a stake uses at most `one` of the bonus bets; the rest of it is the bank's", () => {
  assert.equal(W.share([30, 80, 50], ONE), 130, "30 + 50 + 50");
  assert.equal(W.share(80, POOL), 80, "no `one`: all of it");
  // 150 on one bet: 50 bonus bets, 100 from the bank.
  assert.equal(W.exposure(150, ONE, 0, W.share(150, ONE)), 100);
  // 50 and 50 on two bets: all bonus bets.
  assert.equal(W.exposure(100, ONE, 0, W.share([50, 50], ONE)), 0);
  // 150 on one, lost: the bonus bets cover its 50; the bank loses 100.
  assert.equal(W.covered(150, ONE, W.share(150, ONE)), 50);
  assert.equal(W.covered(200, ONE, W.share([150, 50], ONE)), 100);
  const r = (o) => W.roomParts({ terms: ONE, periods: [], ...o });
  // Nothing down: 50 bonus bets and up to 100 from the bank on one bet.
  assert.deepEqual(r({ balance: 500, period: 4 }), { most: 150, bonus: 50, bank: 100, by: "limit" });
  // 50 down on another bet (all bonus bets): 50 bonus bets left for this one, and the bank's 100.
  assert.deepEqual(r({ balance: 500, period: 4, periods: [{ period: 4, staked: 50, share: 50 }] }), { most: 150, bonus: 50, bank: 100, by: "limit" });
  // 150 down on another (50 bonus, 100 bank): 50 bonus bets left, the bank's limit spent.
  assert.deepEqual(r({ balance: 500, period: 4, periods: [{ period: 4, staked: 150, share: 50 }] }), { most: 50, bonus: 50, bank: 0, by: "limit" });
  // 50 and 50 down (both bonus): no bonus bets left, the bank's 100.
  assert.deepEqual(r({ balance: 500, period: 4, periods: [{ period: 4, staked: 100, share: 100 }] }), { most: 100, bonus: 0, bank: 100, by: "limit" });
  // A bank of 30: 50 bonus bets and 30 from the bank.
  assert.deepEqual(r({ balance: 30, period: 4 }), { most: 80, bonus: 50, bank: 30, by: "balance" });
  // An empty bank: the bonus bets still play, 50 on a bet.
  assert.deepEqual(r({ balance: 0, period: 4 }), { most: 50, bonus: 50, bank: 0, by: "balance" });
  // A night: 150 on the boot (lost), 50 on immunity (won at 2x: +100). The bonus bets cover 50 of the loss; 50 of them lapsed.
  assert.deepEqual(W.night({ terms: ONE, stakes: [{ stake: 150, net: -150 }, { stake: 50, net: 100 }] }), { staked: 200, bonusUsed: 100, fromBank: 100, lapsed: 0, won: 100, lost: 150, covered: 50, net: 0 });
  assert.deepEqual(W.night({ terms: ONE, stakes: [{ stake: 150, net: -150 }] }), { staked: 150, bonusUsed: 50, fromBank: 100, lapsed: 50, won: 0, lost: 150, covered: 50, net: -100 });
  assert.deepEqual(W.night({ terms: ONE, stakes: [{ stake: 150, net: 300 }] }).net, 300, "and right: +300");
});

test("a balance of any size has an answer: past what whole numbers can hold, halving used to go on for good, and the server with it", { timeout: 5000 }, () => {
  for (const balance of [1e9, Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER, 1e18, 1e300, Number.MAX_VALUE])
    for (const terms of [POOL, ONE, { start: 500, bonus: 100 }, { start: 500 }])
      for (const periods of [[], [{ period: 3, staked: 40, settled: 0, covered: 0 }], [{ period: 2, staked: 70, settled: 20, covered: 20 }]]) {
        const { most, bonus, bank } = W.roomParts({ terms, balance, period: 3, periods });
        assert.ok(most > 0 && bonus >= 0 && bonus + bank === most, `${balance}: ${most} = ${bonus} + ${bank}`);
      }
  // What it says is still the limit's: 100 bonus bets and 100 of the balance.
  assert.equal(room({ balance: Number.MAX_SAFE_INTEGER, period: 3 }), 200);
  assert.equal(room({ balance: 1e9, period: 3 }), 200);
});
