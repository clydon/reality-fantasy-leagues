// Dev-only: a whole evening on a recording by the watch along's drawn clock (src/new/dev/watch-lab/world.ts; docs/design-round/watch-along-one-spec.md, "The clock"), for somebody who never says they skipped
// the ads, somebody who says so at every break, and somebody who forgets; then every mix there is of sitting through a break, skipping it and saying so, and skipping it and remembering later. Says how late
// each is after every break, and fails if any evening ever puts our clock ahead of their television. Then 20,000 made-up nights for each length of episode whose breaks nobody's shown us, only how much ads there is
// in an hour: one tap a break, one they weren't sure of, one they forgot; and fails if a tap a break is ever further ahead than the talk's own minute. No browser, no server.
//   node scripts/dev-test/watch-lab-clock.mjs
import { ADS_OF, BREAKS, breakOf, clock, onTv, reading, rightBy, skipAds, skipBlind, USUAL } from "../../src/new/dev/watch-lab/world.ts";

const endOf = (copy) => reading(copy).end;
/** Seconds it takes to get past a break with the remote. */
const REMOTE = 25;
const starts = (i) => onTv(BREAKS[i][0], "rec");
/** `did(i)`: what they did at each break: sit, or skip; and how often they tapped then. `scores`: they scored immunity, as somebody else had. */
function evening({ did = () => "skip", taps, scores = false }) {
  let spot = { n: 0, told: [] }, tv = 0, least = Infinity;
  const late = [];
  const until = (x) => { spot = { ...spot, n: spot.n + x - tv }; tv = x; };
  for (let i = 0; i <= BREAKS.length; i++) {
    const next = i < BREAKS.length ? starts(i) : endOf("rec"), won = onTv(38 * 60 + 12, "rec");
    if (scores && tv < won && won <= next) {
      until(won);
      const was = tv - spot.n;
      spot = rightBy("jelly-loblack:immunity", spot, "rec") ?? spot;
      late.push(`scored immunity, ${was} late, then ${tv - spot.n}`);
    }
    until(next);
    if (i === BREAKS.length) break;
    tv += BREAKS[i][1];
    spot = { ...spot, n: spot.n + (did(i) === "sit" ? BREAKS[i][1] : REMOTE) };
    for (let k = taps(i); k > 0; k--) least = Math.min(least, tv - (spot = skipAds(spot)).n);
    late.push(tv - spot.n);
  }
  return { late, least, end: `${clock(spot.n)} of ${clock(endOf("rec"))}` };
}
const say = (who, x) => ((r) => console.log(`${who}\n  late after each break, in seconds: ${r.late.join(", ")}\n  when it's over, ours says ${r.end}`))(evening(x));
say("Never says", { taps: () => 0 });
say("Never says, and scores immunity", { taps: () => 0, scores: true });
say("Says so at every break", { taps: () => 1 });
say("Forgets two, then remembers", { taps: (i) => [1, 0, 0, 3][i] ?? 1 });
say("Taps twice every time", { taps: () => 2 });
let least = Infinity;
for (let m = 0; m < 3 ** BREAKS.length; m++) {
  const what = BREAKS.map((_, i) => Math.floor(m / 3 ** i) % 3);
  let owed = 0;
  const taps = (i) => (what[i] === 1 ? ((x) => ((owed = 0), x + 1))(owed) : (what[i] === 2 && owed++, 0));
  least = Math.min(least, evening({ did: (i) => (what[i] ? "skip" : "sit"), taps }).least);
}
console.log(`${3 ** BREAKS.length} evenings: ${least < -1 ? `WRONG, ${-least} sec ahead in one of them` : "never ahead of their television"}`);

/* ---- Breaks nobody's shown us ---- */
let seed = 7;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
/** So many shares that come to a total, none under `min`. */
const shares = (n, total, min, flat) => { const w = Array.from({ length: n }, () => flat + rnd()), k = (total - min * n) / w.reduce((a, b) => a + b, 0); return w.map((x) => min + x * k); };
/** A night of `mins` on a channel whose usual break is `usual`: how far ahead of their television our clock ever gets, and how far behind it ends. `taps(break, the one in question)`. */
function night(mins, usual, worth, taps) {
  const len = mins * 60, ads = len * ADS_OF, n = Math.round(ads / usual), one = Math.floor(rnd() * (n - 1));
  const breaks = shares(n, ads, usual * 0.55, 0.35), parts = shares(n + 1, len - ads, 0, 0.5);
  let tv = 0, spot = { n: 0, told: [] }, ahead = -Infinity;
  const on = (secs, ours = secs) => { tv += secs; spot = { ...spot, n: spot.n + ours }; };
  for (let i = 0; i < n; i++) {
    on(parts[i]);
    on(breaks[i], REMOTE);
    for (let k = taps(i, one); k > 0; k--) spot = skipBlind(spot, worth, len);
    ahead = Math.max(ahead, spot.n - tv);
  }
  return { ahead, late: tv - spot.n };
}
const NIGHTS = 20000, WAYS = { "one tap a break": () => 1, "twice at one of them, to be sure": (i, one) => (i === one ? 2 : 1), "twice at every one": () => 2, "one forgotten, then two": (i, one) => (i === one ? 0 : i === one + 1 ? 2 : 1), "never": () => 0 };
let bad = 0;
console.log(`\nBreaks nobody's shown us, ${NIGHTS} made-up nights each: ${Math.round(ADS_OF * 60)} minutes of ads in an hour, each tap ${clock(breakOf(USUAL))} from where the break began`);
function tell(words, mins, usual, worth, taps, must) {
  const all = Array.from({ length: NIGHTS }, () => night(mins, usual, worth, taps)), over = all.filter((x) => x.ahead > 60).length, late = all.map((x) => x.late).sort((a, b) => a - b)[NIGHTS / 2];
  if (must && over) bad++;
  console.log(`  ${words}: over a minute ahead ${((100 * over) / NIGHTS).toFixed(1)}%${over && over < NIGHTS / 2000 ? ` (${over})` : ""}, the furthest ${(Math.max(...all.map((x) => x.ahead)) / 60).toFixed(1)} min; at the end ${(late / 60).toFixed(1)} min late`);
}
for (const mins of [60, 90, 120]) for (const [words, taps] of Object.entries(WAYS)) tell(`${mins} min, ${words}`, mins, USUAL, breakOf(USUAL), taps, words === "one tap a break");
for (const usual of [150, 180, 240]) tell(`another channel, its usual break ${clock(usual)}, 60 min, one tap a break`, 60, usual, breakOf(usual), () => 1, true);
for (const usual of [150, 218]) tell(`a channel we know nothing of (it's ${clock(usual)}), 60 min, one tap a break`, 60, usual, breakOf(null), () => 1, true);
if (bad) console.log("WRONG: a tap a break got ahead of the talk's own minute");
process.exit(least < -1 || bad ? 1 : 0);
