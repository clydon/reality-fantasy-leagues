// Dev-only: a whole evening on a recording by the watch along's drawn clock (src/new/dev/watch-lab/world.ts; docs/design-round/watch-along-one-spec.md, "The clock"), for somebody who never says they skipped
// the ads, somebody who says so at every break, and somebody who forgets; then every mix there is of sitting through a break, skipping it and saying so, and skipping it and remembering later. Says how late
// each is after every break, and fails if any evening ever puts our clock ahead of their television. No browser, no server.
//   node scripts/dev-test/watch-lab-clock.mjs
import { BREAKS, clock, endOf, onTv, rightBy, skipAds } from "../../src/new/dev/watch-lab/world.ts";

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
process.exit(least < -1 ? 1 : 0);
