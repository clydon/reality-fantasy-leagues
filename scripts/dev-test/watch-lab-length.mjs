// Dev-only: how long they say theirs is, and what the watch along's drawn clock makes of it (src/new/dev/watch-lab/world.ts `reading`; docs/design-round/watch-along-one-spec.md, "How long is it?"). Made-up nights of a
// 66-minute episode that was on for 90, its breaks anywhere and any length: each answer, by somebody whose television is what they said and by somebody whose isn't, with the length typed right, three minutes off either way,
// and the other kind altogether. For each: how far the talk ever gets ahead of their television (the talk's own wait taken off, so over 0 is a spoiler), how many nights that is, and how late the clock ends. Twice: where
// somebody's shown us the breaks, and where nobody has (then Reddit's own time, the airing's, is worked out from the length alone, as the app does now: src/lib/game/watch-along.ts broadcastAt). Then what's typed in the two
// boxes. No browser, no server.
//   node scripts/dev-test/watch-lab-length.mjs [--nights=4000] [--blind]      --blind: only the nights nobody's shown us the breaks of
import { AIRED, boxed, BREAKS, carry, fromTv, LENGTH, long, onTv, reading, skipAds, skipBlind, skipFewer, slip, typedIn } from "../../src/new/dev/watch-lab/world.ts";

const NIGHTS = Number((process.argv.find((a) => a.startsWith("--nights=")) ?? "").slice(9)) || 4000, M = 60, REMOTE = 25;
let seed = 11;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const between = (a, b) => a + rnd() * (b - a);
/** So many shares that come to a total, none under `min`. */
const shares = (n, total, min, flat) => { const w = Array.from({ length: n }, () => flat + rnd()), k = (total - min * n) / w.reduce((a, b) => a + b, 0); return w.map((x) => min + x * k); };
/** Tonight's breaks, in the episode's own time. */
function breaks() {
  const n = 6 + Math.floor(rnd() * 3), each = shares(n, AIRED - LENGTH, 110, 0.35), parts = shares(n + 1, LENGTH, 0, 0.5);
  let at = 0;
  BREAKS.splice(0, BREAKS.length, ...each.map((secs, i) => [Math.round((at += parts[i])), Math.round(secs)]));
}
/** What their television does, a stretch at a time: [seconds gone by, what its number moves, what the episode moves, a tap]. `tv`: none; stops (the number stops for the ads); box (counts them, no way past); rec. */
function evening({ tv, counts = AIRED, taps = "every", front = 0 }) {
  const out = front ? [[front, front, 0]] : [];
  const share = (Math.min(counts, AIRED) - LENGTH) / (AIRED - LENGTH);
  // Fewer ads than it was on with: every break that much shorter, or some of them gone.
  const whole = share < 1 && rnd() < 0.5, kept = new Set();
  if (whole) for (let sum = 0, all = BREAKS.map((_, i) => i).sort(() => rnd() - 0.5); all.length && sum < share * (AIRED - LENGTH) - 60; ) ((i) => (kept.add(i), (sum += BREAKS[i][1])))(all.pop());
  const own = tv === "stops" ? ((per) => ((n) => ({ at: shares(n + 1, LENGTH, 0, 0.5), each: shares(n, (LENGTH / 60) * per, 20, 0.35) }))(Math.max(2, Math.round(per / 1.6))))(between(3, 9)) : null;
  let at = 0;
  if (own) return own.at.flatMap((d, i) => [[d, d, d], ...(i < own.each.length ? [[own.each[i], 0, 0]] : [])]);
  for (const [i, [from, secs]] of BREAKS.entries()) {
    out.push([from - at, from - at, from - at]);
    at = from;
    const ad = tv === "none" ? 0 : whole ? (kept.has(i) ? secs : 0) : secs * share;
    if (!ad) continue;
    const sat = tv === "box" || (taps === "some" && rnd() < 0.3);
    out.push(sat ? [ad, ad, 0] : [REMOTE, ad, 0, taps !== "never" && (taps !== "some" || rnd() < 0.7)]);
  }
  out.push([LENGTH - at, LENGTH - at, LENGTH - at]);
  return out;
}
function night({ copy, typed, known, ...tv }) {
  breaks();
  const how = reading(copy, typed), wait = (how.pace < 1 ? 150 : 60) + how.hold;
  // Where nobody's shown us the breaks: their place in the airing, by how much shorter theirs is than it was, spread evenly and six minutes held back.
  const aired = (n) => (how.ads === 1 ? n : Math.max(n, (n * AIRED) / Math.min(AIRED, Math.max(LENGTH, how.end)) - 360));
  const talk = known ? (n) => fromTv(n, how) - wait : (n) => fromTv(Math.max(0, aired(n) - wait), "rec");
  let spot = { n: 0, told: [] }, show = 0, ahead = -Infinity;
  for (const [secs, , ofShow, tap] of evening(tv)) {
    for (let left = secs; left > 0; left -= 15) {
      const d = Math.min(15, left);
      spot = { ...spot, n: Math.min(how.end, spot.n + d * how.pace) };
      show += (d / secs) * ofShow;
      ahead = Math.max(ahead, talk(spot.n) - show);
    }
    if (tap && how.skips) spot = how.ads < 1 ? skipFewer(spot, how) : known ? skipAds(spot) : skipBlind(spot);
    ahead = Math.max(ahead, talk(spot.n) - show);
  }
  return { ahead, late: show - fromTv(spot.n, how) };
}
const m = (x) => x * M, off = (x) => [["right", x], ["3 min short", x - m(3)], ["3 min long", x + m(3)]];
const WHO = [
  ["None, and there are none", "stream", { tv: "none" }, [...off(LENGTH), ["the other kind", AIRED]]],
  ["None, and it's a recording with ads, skipped", "stream", { tv: "rec" }, off(AIRED)],
  ["None, and it's a box that counts them and can't pass them", "stream", { tv: "box" }, off(AIRED)],
  ["I have to watch them: it stops for them", "ads", { tv: "stops" }, [...off(LENGTH), ["the other kind", AIRED]]],
  ["I have to watch them: a box that counts them", "ads", { tv: "box" }, [...off(AIRED), ["the other kind, or never looked", LENGTH]]],
  ["I have to watch them: a box, with half the ads", "ads", { tv: "box", counts: m(78) }, off(m(78))],
  ["I can skip them: told at every break", "rec", { tv: "rec" }, [...off(AIRED), ["the other kind", LENGTH]]],
  ["I can skip them: some told, some sat through", "rec", { tv: "rec", taps: "some" }, off(AIRED)],
  ["I can skip them: never told", "rec", { tv: "rec", taps: "never" }, off(AIRED)],
  ["I can skip them: 5 spare minutes, some at the front", "rec", { tv: "rec", spare: m(5) }, off(AIRED + m(5))],
  ["I can skip them: half the ads, told at every break", "rec", { tv: "rec", counts: m(78) }, off(m(78))],
  ["I can skip them, and there are none", "rec", { tv: "none" }, [["right", LENGTH], ["the other kind", AIRED]]],
];
let bad = 0;
const wrong = (...x) => { bad++; console.log("WRONG ", ...x); };
for (const known of process.argv.includes("--blind") ? [false] : [true, false]) {
  console.log(`\n${known ? "Where somebody's shown us the breaks" : "Where nobody has"}, ${NIGHTS} made-up nights each. Minutes ahead of their television at the furthest (under 0: never), nights it's ahead at all, minutes late at the end (half the nights)`);
  for (const [who, copy, tv, lengths] of WHO) {
    console.log(`  ${who}`);
    for (const [words, typed] of lengths) {
      const all = Array.from({ length: NIGHTS }, () => night({ copy, typed, known, ...tv, front: tv.spare ? between(0, tv.spare) : 0 }));
      const most = Math.max(...all.map((x) => x.ahead)) / M, over = all.filter((x) => x.ahead > 1).length, late = all.map((x) => x.late).sort((a, b) => a - b)[NIGHTS / 2] / M;
      if (words === "right" && most > 0.1 && over > NIGHTS / 100) bad++;
      console.log(`    ${`${long(typed)}, ${words}`.padEnd(48)} ${most.toFixed(1).padStart(6)}   ${`${((100 * over) / NIGHTS).toFixed(1)}%`.padStart(7)}   ${late.toFixed(1).padStart(6)}`);
    }
  }
}

/* ---- The two boxes ---- */
/** Typed a key at a time, as a phone's number pad does, starting under hours; "|": the other box tapped. */
const typed = (keys) => {
  let at = { h: "", m: "", next: "h" };
  for (const k of keys) at = k === "|" ? { ...at, next: "m" } : typedIn(at, at.next, at[at.next] + k);
  return at;
};
const wants = { 66: 66, "1|6": 66, "1|06": 66, 106: 66, 130: 90, 127: 87, 100: 100, 175: 175, "1|46": 106, 90: 90, "1|30": 90, "1:06": 66, "1:06:12": 66, "01|06": 66, "0106": 66, "010612": 66, 10612: 66, 13000: 90, "1": 60, "2|5": 125, 45: 45, "|66": 66, "|106": 106 };
for (const [keys, mins] of Object.entries(wants)) if (boxed(typed(keys)) !== mins * M) wrong(`${keys}: ${long(boxed(typed(keys)) ?? 0)}, not ${long(mins * M)}`);
for (const [paste, mins] of [["1h 6m", 66], ["1 hr 6 min", 66], ["66 min", 66], ["1:06:12", 66], ["106 min", 106], ["130", 90]]) if (boxed(typedIn({ h: "", m: "" }, "h", paste)) !== mins * M) wrong(`pasted ${paste}`, typedIn({ h: "", m: "" }, "h", paste));
console.log(`\nTyped: ${Object.keys(wants).length + 6} ways of saying how long it is${bad ? "" : ", every one what it says"}. Slips: ${[6, 53, 54, 270, 271].map((x) => `${long(x * M)} ${slip(x * M) ?? "counts"}`).join(", ")}`);
// Said again, or the length typed, halfway: never further on in the episode than they were, unless their own number already says so.
for (const a of ["stream", "ads", "rec", "live"]) for (const la of [null, 78 * M, AIRED]) for (const b of ["stream", "ads", "rec"]) for (const lb of [null, 78 * M, AIRED, 96 * M]) for (let n = 0; n < 60 * M; n += 97) {
  const from = reading(a, la), to = reading(b, lb), x = carry(n, from, to);
  if (fromTv(x, to) > fromTv(n, from) + 1 && !(from.ads && to.ads)) wrong(`${a} ${la} to ${b} ${lb} at ${n}: on by ${fromTv(x, to) - fromTv(n, from)}`);
}
void onTv;
console.log(bad ? `${bad} wrong` : "every length right");
process.exit(bad ? 1 : 0);
