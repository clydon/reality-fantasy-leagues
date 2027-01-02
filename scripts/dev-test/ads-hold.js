// How far ahead the no-ads estimate could ever run (src/lib/game/watch-along.ts broadcastAt): made-up ad breaks, thousands of them,
// each checked minute by minute against the estimate, with Reddit's own minute's wait taken off (live-view.tsx REDDIT_DELAY). For
// choosing the hold, or checking it after a change. No server, no database; seeded, so a run repeats.
//
//   node scripts/dev-test/ads-hold.js [--runs=20000]
//
// Each slot twice: the copy's real length typed, and the guess (guessCopyMs) whatever the real one is. Early is told by the show: what's
// said in a break is about what came before it, so it's how much of what they haven't seen had been on by then. Fails over 1 episode in
// 100 with more than a minute of it, or one with more than two. Typed, it's in whole minutes, as a player says it.
// Half of them end as Survivor's do (277 of those, January 2027): somebody's out with two minutes of it left, a last break half a minute
// later, then the goodbyes. "Who's out" is when the crowd's first word of it comes, a quarter of a minute after it: never before they've seen it.
// Then the same evenings with somebody who finds it late and taps Too late? (tv-clock.ts tooLate), somewhere in the middle of it, till what
// they read is of about a minute ago: how early what they gave leaves it for the rest of the evening, and how late.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const W = jiti("../../src/lib/game/watch-along.ts");
const C = jiti("../../src/lib/game/tv-clock.ts");
const RUNS = Number((process.argv.find((a) => a.startsWith("--runs=")) || "").slice(7)) || 20000;
const MIN = 60_000;
let s = 7;
const R = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;

/** A slot's show (its length) and where each minute of it fell in the airing: a longer first part, then breaks at uneven gaps. */
function airing(slot, ads) {
  const len = slot - ads, last = R() < 0.5 ? 1.2 + R() * 2.4 : 0, bye = last ? 0.5 + R() * 0.7 : 0;
  const n = Math.max(2, Math.round((ads - last) / (2.5 + R() * 1.7)));
  const w = Array.from({ length: n }, () => 0.7 + R() * 0.6);
  const breaks = w.map((x) => (x / w.reduce((a, b) => a + b)) * (ads - last));
  const first = Math.min(8 + R() * 10, len * 0.35);
  const g = Array.from({ length: n }, () => 0.4 + R() * 1.2);
  const at = [first];
  for (let i = 0; i < n - 1; i++) at.push(at[i] + (g[i] / g.reduce((a, b) => a + b)) * (len - bye - first));
  if (last) {
    at.push(len - bye);
    breaks.push(last);
  }
  // How much of the show had been on by minute b of the airing: it stands still in a break.
  const shown = (b) => {
    let [c, t] = [0, 0];
    for (let i = 0; i < at.length; i++) {
      if (b <= t + at[i] - c) return c + Math.max(0, b - t);
      t += at[i] - c;
      c = at[i];
      if (b <= t + breaks[i]) return c;
      t += breaks[i];
    }
    return Math.min(len, c + b - t);
  };
  return { len, shown, out: last ? len - 1.6 - bye * 0.6 : null, aired: (p) => p + at.reduce((a, t, i) => a + (t < p ? breaks[i] : 0), 0) };
}

let failed = 0;
for (const [slot, lo, hi] of [[60, 12, 18], [90, 18, 26], [120, 25, 36]]) {
  for (const how of ["typed", "guess"]) {
    let any = 0;
    let worst = 0;
    const behind = [], ending = [], after = [], named = [];
    let [tapped, taps, soon, most] = [0, 0, 0, 0];
    for (let i = 0; i < RUNS; i++) {
      const a = airing(slot, lo + R() * (hi - lo));
      const copy = how === "typed" ? Math.floor(a.len) * MIN : W.guessCopyMs(slot * MIN);
      let early = 0;
      for (let p = 1; p <= a.len; p++) {
        const upTo = W.broadcastAt(p * MIN, slot * MIN, copy) / MIN - 1, e = upTo - a.aired(p);
        early = Math.max(early, a.shown(upTo) - p);
        if (i % 40 === 0) behind.push(-e);
        if (i % 10 === 0 && a.len - p <= 3) ending.push(-e);
      }
      if (early > 1) any++;
      if (a.out !== null) {
        const said = a.aired(a.out) + 0.25;
        let p = a.len - 8;
        while (p < a.len && W.broadcastAt(p * MIN, slot * MIN, copy) / MIN - 1 < said) p += 1 / 30;
        named.push((Math.min(p, a.len) - a.out) * 60);
      }
      worst = Math.max(worst, early);
      const from = Math.round(6 + R() * (a.len * 0.85 - 6)), upTo = (p, by) => W.broadcastAt(p * MIN, slot * MIN, copy, by) / MIN - 1;
      let spot = C.spotAt(0), had = 0;
      while (from - a.shown(upTo(from, spot.by)) > 1) {
        const next = C.tooLate(spot, from * MIN, slot * MIN, copy);
        if (!next) break;
        spot = next;
        had++;
      }
      if (!spot.by) continue;
      let out = 0;
      for (let p = from; p <= a.len; p++) {
        out = Math.max(out, a.shown(upTo(p, spot.by)) - p);
        if (i % 40 === 0) after.push(a.aired(p) - upTo(p, spot.by));
      }
      tapped++;
      taps += had;
      if (out > 1) soon++;
      most = Math.max(most, out);
    }
    for (const of of [behind, ending, after, named]) of.sort((x, y) => x - y);
    const before = named.filter((x) => x < 0).length / named.length, ok = any / RUNS <= 0.01 && worst <= 2 && before <= 0.01, okAfter = soon / tapped <= 0.01 && most <= 2;
    failed += !ok + !okAfter;
    console.log(`${ok ? "PASS" : "FAIL"}  ${slot}-minute slot, length ${how}: ${((100 * any) / RUNS).toFixed(2)}% of episodes with a minute of the show early, ${worst.toFixed(1)} at worst; usually ${behind[behind.length >> 1].toFixed(1)} min behind, and ${ending[ending.length >> 1].toFixed(1)} in its last three minutes; who's out, ${(100 * before).toFixed(2)}% before they've seen it, usually ${Math.round(named[named.length >> 1])} s after`);
    console.log(`${okAfter ? "PASS" : "FAIL"}    and after Too late?, ${(taps / tapped).toFixed(1)} taps in ${((100 * tapped) / RUNS).toFixed(0)}% of them: ${((100 * soon) / tapped).toFixed(2)}% with a minute of the show early, ${most.toFixed(1)} at worst; usually ${after[after.length >> 1].toFixed(1)} min behind for the rest of it`);
  }
}
process.exitCode = failed ? 1 : 0;
