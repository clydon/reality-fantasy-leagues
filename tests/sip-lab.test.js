// Take a sip as one list (src/new/dev/sip-lab/model.ts): over the app's own banks and a hundred seeds each, it's short, nothing's on it twice, what comes the
// most is at the top, and there's one rare one at the foot.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const M = jiti("../src/new/dev/sip-lab/model.ts");
const { bankOf } = jiti("../src/lib/game/sip/own.ts");
const BANKS = { show: jiti("../src/new/dev/sip-lab/bank.json").bank, football: bankOf({ kind: "football" }), story: bankOf({ kind: "story", runtimeMin: 50 }) };
const each = (f) => {
  for (const [k, bank] of Object.entries(BANKS)) for (let i = 0; i < 100; i++) f(bank, M.listOf(bank, { seed: String(i) }), `${k} ${i}`);
};

test("six and one rare one, each on one line, nothing twice", () =>
  each((bank, l, at) => {
    assert.equal(l.length, M.USUAL + 1, at);
    assert.equal(l.filter((x) => x.rare).length, 1, at);
    assert.ok(l.at(-1).rare, at);
    assert.equal(new Set(l.map((x) => x.words)).size, l.length, at);
    for (const x of l) assert.ok(x.words.length <= M.LINE_MOST, `${at} ${x.words}`);
    const about = l.map((x) => bank.find((c) => M.short(c.words) === x.words).about).filter(Boolean);
    assert.equal(new Set(about).size, about.length, at);
  }));

test("what comes the most is at the top", () =>
  each((bank, l, at) => {
    const n = l.map((x) => bank.find((c) => M.short(c.words) === x.words).n);
    for (let i = 1; i < n.length; i++) assert.ok(n[i - 1] >= n[i], `${at} ${n}`);
  }));

test("the same seed is the same list, a new one isn't, and a swap is never something that's on it", () =>
  each((bank, l, at) => {
    const seed = at.split(" ")[1];
    assert.deepEqual(M.listOf(bank, { seed }), l);
    const next = M.listOf(bank, { seed: `${seed}b`, not: l.map((x) => x.words) });
    assert.notDeepEqual(next, l, at);
    for (const x of l) for (const o of M.others(bank, l, x, seed)) assert.ok(!l.some((y) => y.words === o));
  }));
