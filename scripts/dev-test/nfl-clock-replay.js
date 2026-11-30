// Replays a live game's recorded feed (nfl-clock-live.js --raw: ESPN's clock and last play every 2 s) through ways of running the
// NFL's clock between ESPN's updates, as the app sees the feed (an answer every --every seconds, 5 as the app asks), and scores
// each against ESPN's clock at every change (the jump a viewer would see). So a rule is chosen on a whole game, not tuned live
// play by play. Variants:
//   shipped   src/lib/sports/nfl-clock.ts as it is
//   rules     from the app's answer, the last play's rule alone (runs unless the play stops it; to the play clock after the play)
//   change    from when ESPN's clock last changed, the last play's rule alone
//   still     ESPN's clock not seen to change for --still seconds (default 20) holds it, else the shipped way
//   frozen    no estimate: ESPN's clock as it last was (the baseline)
//
//   node scripts/dev-test/nfl-clock-replay.js --raw=<file.jsonl> [--every=5] [--still=20]
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const C = jiti("../../src/lib/sports/nfl-clock.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const EVERY = Number(arg("every", "5")) * 1000;
const STILL = Number(arg("still", "20")) * 1000;
const rows = fs.readFileSync(arg("raw"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((r) => r.state === "in" && r.clock != null && r.quarter);

/** The play-rule run from an anchor: held after a play that stops it, else on to the play clock after the play. */
const byRule = (clock, at, play, quarter, now) => {
  if (play && C.clockStopsAfter(play.text, quarter, play.clock)) return clock;
  const room = Math.max(0, (play ? play.at : at) + C.PLAY_CLOCK_MS - at);
  return Math.max(0, clock - Math.min(Math.max(0, now - at), play ? room : C.PLAY_CLOCK_MS) / 1000);
};

const variants = {
  shipped: (v, now) => C.estimateNflClock({ clock: v.clock, at: v.changedAt, quarter: v.quarter, play: v.play }, now),
  rules: (v, now) => byRule(v.clock, v.asOf, v.play, v.quarter, now),
  change: (v, now) => byRule(v.clock, v.changedAt, v.play, v.quarter, now),
  still: (v, now) => (now - v.changedAt >= STILL && v.asOf - v.changedAt >= STILL - EVERY ? v.clock : C.estimateNflClock({ clock: v.clock, at: v.changedAt, quarter: v.quarter, play: v.play }, now)),
  frozen: (v) => v.clock,
};

// The app's view: what it knew at its last answer (every EVERY ms), checked at each change of ESPN's clock in the 2 s feed.
const err = Object.fromEntries(Object.keys(variants).map((k) => [k, []]));
let view = null;
let nextAsk = 0;
let truth = null;
for (const r of rows) {
  if (truth && truth.quarter === r.quarter && r.clock !== truth.clock && view && view.quarter === r.quarter) {
    for (const [k, f] of Object.entries(variants)) err[k].push(f(view, r.t) - r.clock);
  }
  truth = r;
  if (r.t >= nextAsk) {
    const changed = !view || view.clock !== r.clock || view.quarter !== r.quarter;
    view = { clock: r.clock, quarter: r.quarter, play: r.play && r.play.clock != null ? r.play : null, asOf: r.t, changedAt: changed ? r.t : view.changedAt };
    nextAsk = r.t + EVERY;
  }
}
const line = (xs) => {
  const e = xs.map(Math.abs).sort((a, b) => a - b);
  if (!e.length) return "no changes";
  const w = (s) => Math.round((100 * e.filter((x) => x <= s).length) / e.length);
  return `within 2 s ${w(2)}%, 5 s ${w(5)}%, 10 s ${w(10)}% · p50 ${e[Math.floor((e.length - 1) * 0.5)].toFixed(1)} s, p90 ${e[Math.floor((e.length - 1) * 0.9)].toFixed(1)} s`;
};
console.log(`${rows.length} reads, ${err.frozen.length} clock changes, answers every ${EVERY / 1000} s`);
for (const k of Object.keys(variants)) console.log(`  ${k.padEnd(8)} ${line(err[k])}`);
