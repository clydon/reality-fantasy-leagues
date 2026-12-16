// How far ahead the no-ads estimate could ever run (src/lib/game/watch-along.ts broadcastAt): made-up ad breaks, thousands of them,
// each checked minute by minute against the estimate, with Reddit's own minute's wait taken off (live-view.tsx REDDIT_DELAY). For
// choosing the hold, or checking it after a change. No server, no database; seeded, so a run repeats.
//
//   node scripts/dev-test/ads-hold.js [--runs=20000]
//
// Each slot twice: the copy's real length typed, and the guess (guessCopyMs) whatever the real one is. Fails over 1 episode in 100
// with a comment early, or one more than 3 minutes early.
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const W = jiti("../../src/lib/game/watch-along.ts");
const RUNS = Number((process.argv.find((a) => a.startsWith("--runs=")) || "").slice(7)) || 20000;
const MIN = 60_000;
let s = 7;
const R = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;

/** A slot's show (its length) and where each minute of it fell in the airing: a longer first part, then breaks at uneven gaps. */
function airing(slot, ads) {
  const len = slot - ads;
  const n = Math.max(2, Math.round(ads / (2.5 + R() * 1.7)));
  const w = Array.from({ length: n }, () => 0.7 + R() * 0.6);
  const breaks = w.map((x) => (x / w.reduce((a, b) => a + b)) * ads);
  const first = Math.min(8 + R() * 10, len * 0.35);
  const g = Array.from({ length: n }, () => 0.4 + R() * 1.2);
  const at = [first];
  for (let i = 0; i < n - 1; i++) at.push(at[i] + (g[i] / g.reduce((a, b) => a + b)) * (len - first));
  return { len, aired: (p) => p + at.reduce((a, t, i) => a + (t < p ? breaks[i] : 0), 0) };
}

let failed = 0;
for (const [slot, lo, hi] of [[60, 12, 18], [90, 18, 26], [120, 25, 36]]) {
  for (const how of ["typed", "guess"]) {
    let any = 0;
    let worst = 0;
    const behind = [];
    for (let i = 0; i < RUNS; i++) {
      const a = airing(slot, lo + R() * (hi - lo));
      const copy = how === "typed" ? a.len * MIN : W.guessCopyMs(slot * MIN);
      let early = 0;
      for (let p = 1; p <= a.len; p++) {
        const e = W.broadcastAt(p * MIN, slot * MIN, copy) / MIN - 1 - a.aired(p);
        early = Math.max(early, e);
        if (i % 40 === 0) behind.push(-e);
      }
      if (early > 0) any++;
      worst = Math.max(worst, early);
    }
    behind.sort((x, y) => x - y);
    const ok = any / RUNS <= 0.01 && worst <= 3;
    if (!ok) failed++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${slot}-minute slot, length ${how}: ${((100 * any) / RUNS).toFixed(2)}% of episodes with a comment early, ${worst.toFixed(1)} min at worst; usually ${behind[behind.length >> 1].toFixed(1)} min behind`);
  }
}
process.exitCode = failed ? 1 : 0;
