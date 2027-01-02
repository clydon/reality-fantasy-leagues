// Dev-only: made-up evenings of one episode, watched on every kind of copy there is, by the watch along's clock (src/lib/game/tv-clock.ts, two-copies.ts; docs/design-round/watch-along-one-spec.md,
// "The clock"). Where the ads fell, how long each was and how many a stream plays are made up each night, and no clock knows any of it. Two things are worked out:
//   the table      what somebody on one kind of copy says, and when it reaches somebody on another: how early at the worst (it must never be), and how late in the middle of them, in minutes of the episode
//   skipping       the same for somebody with a recording who skips the ads, by whether they tell us: every time, half the time, never, or only by putting their number in every quarter of an hour; started whenever, and started twenty minutes into the airing (a recording's never
//                  ahead of it, which the server holds `late` to: whose-copy.ts keptOf). Usually, and nine times in ten
//   the box        one that plays every ad and counts them in the time it shows, whose owner said "I have to watch them" and never how long it is. They see something before it's happened to them, and put their
//                  number in, or tap Too soon?: found out before anything's two minutes early. And hardly anybody whose number stops for the ads is taken for one, however often they put theirs in (and then it's only later for them)
// In this process: no server, no database, no browser.
//   node scripts/dev-test/tv-clock-nights.js [--nights=150] [--slot=90] [--seed=1]
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
const path = require("path");
const jiti = require("jiti").createJiti(__filename, { alias: { "@": path.join(__dirname, "../../src") } });
const C = jiti("../../src/lib/game/tv-clock.ts");
const { placeFor } = jiti("../../src/lib/game/two-copies.ts");
const { LATE_MS, placeAt, lengthOn } = jiti("../../src/lib/game/watch-along.ts");

const arg = (k, d) => Number((process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3)) || d;
const [NIGHTS, SEC, MIN] = [arg("nights", 150), 1000, 60_000];
const SLOT = arg("slot", 90) * MIN;
const STEP = 15 * SEC;
let s = arg("seed", 1) * 7919;
const R = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
const share = (xs, of) => xs.map((x) => (x / xs.reduce((a, b) => a + b)) * of);

/** An airing: how long the show is by itself, and its breaks (where in the show, and how long). A longer first part, then uneven gaps. */
function airing() {
  const ads = SLOT * (0.255 + R() * 0.045), len = SLOT - ads;
  const n = Math.max(2, Math.round(ads / MIN / (3.2 + R() * 0.8)));
  const first = Math.min((8 + R() * 6) * MIN, len * 0.35);
  const at = share(Array.from({ length: n }, () => 0.5 + R()), len - first).slice(0, -1).reduce((a, g) => [...a, a.at(-1) + g], [first]);
  const secs = share(Array.from({ length: n }, () => 0.75 + R() * 0.5), ads);
  return { len, breaks: at.map((c, i) => ({ c, ms: secs[i] })) };
}
/** The night as one television plays it: (content, its number) at every step. `plays`: how long each break holds it up; `counts`: what its number goes on by through one. */
function tv(air, { front = 0, plays, counts }) {
  const out = [];
  let c = 0, num = 0, wait = front, i = 0, past = null;
  while (c < air.len) {
    out.push({ c, num, past });
    past = null;
    for (let left = STEP; left > 0; ) {
      if (wait > 0) {
        const d = Math.min(wait, left);
        num += d * counts(d);
        wait -= d;
        left -= d;
        continue;
      }
      const next = air.breaks[i];
      const d = Math.min(left, next ? next.c - c : Infinity);
      c += d;
      num += d;
      left -= d;
      if (next && c >= next.c - 1e-6) {
        const p = plays(next, i);
        wait = p.ms;
        num += p.jump ?? 0;
        past = p.jump ? i : past;
        i++;
      }
    }
  }
  out.push({ c: air.len, num, past });
  return out;
}
const e = C.lengthFor(SLOT, "CBS");
/** Ours, all evening, for somebody on that television: what they do is `does`, a step at a time. */
function clock(copy, steps, does = () => null, { typed = null } = {}) {
  let counts = false, n = 0, spot = C.spotAt(0);
  const out = [];
  steps.forEach((x, k) => {
    const r = C.reading(copy, typed, e, counts);
    if (k) n = Math.min(r.end, n + STEP * r.pace);
    out.push(seen(x, n, r, spot, typed));
    const did = does(x, out.at(-1), k);
    if (!did) return;
    if (did === "skip") {
      const to = C.skipAds(r, spot, n);
      if (to) ({ n, spot } = to);
    } else if (did === "soon") {
      const to = C.tooSoon(r, spot, n);
      ({ n, spot } = to);
      counts ||= to.counts;
    } else {
      const to = C.putAt(r, spot, n, did.put);
      [n, spot] = [did.put, to.spot];
      counts ||= to.counts;
    }
    out[out.length - 1] = { ...seen(x, n, C.reading(copy, typed, e, counts), spot, typed), counts };
  });
  return out.map((x) => ({ counts, ...x }));
}
const seen = (x, n, r, spot, typed) => {
  const copy = C.copyMsOf(r, e, typed);
  return { c: x.c, n, says: { at: n, copy, late: C.furtherBy(r, spot, n), show: C.shownBy(r, spot, n, e) }, where: { at: placeAt(n, typed === null ? SLOT : lengthOn(SLOT, typed) + MIN, SLOT), copy, slot: SLOT, hold: C.holdOf(r, spot) } };
};
const live = (steps) => steps.map((x) => ({ c: x.c, n: x.num, says: { at: x.num, aired: x.num, late: 0 }, where: { at: x.num, aired: x.num, slot: SLOT, hold: 0 } }));
/** Put in by hand: read off the screen, and a few seconds out. */
const thumb = (ms) => Math.max(0, Math.round(ms / SEC + (R() - 0.5) * 10) * SEC);
const reached = (t, w) => placeFor(t, w) + LATE_MS <= w.at;

const box = (air) => tv(air, { plays: (b) => ({ ms: b.ms }), counts: () => 1 });
/** A stream that stops for its ads: `hour` minutes of them an hour, at the show's own breaks, and some of it before a word. */
const stops = (air, hour) => {
  const all = ((air.len / MIN) * hour) / 60 * MIN, front = Math.min(R() * 90 * SEC, all * 0.3), each = share(air.breaks.map(() => 0.6 + R() * 0.8), all - front);
  return tv(air, { front, plays: (_, i) => ({ ms: each[i] }), counts: () => 0 });
};
const recording = (air) => tv(air, { plays: (b) => ({ ms: (18 + R() * 20) * SEC, jump: b.ms }), counts: () => 0 });

const KINDS = {
  live: (air) => live(box(air)),
  "no ads": (air) => clock("stream", tv(air, { plays: () => ({ ms: 0 }), counts: () => 0 })),
  "no ads, typed": (air) => clock("stream", tv(air, { plays: () => ({ ms: 0 }), counts: () => 0 }), undefined, { typed: Math.round(air.len / MIN) * MIN }),
  "ads, few": (air) => clock("ads", stops(air, 2.4)),
  "ads, many": (air) => clock("ads", stops(air, 9)),
  recording: (air) => clock("rec", box(air)),
  "skips, says so": (air) => clock("rec", recording(air), (x) => (x.past !== null ? "skip" : null)),
  "skips, half said": (air) => clock("rec", recording(air), (x) => (x.past !== null && x.past % 2 ? "skip" : null)),
  "skips, never": (air) => clock("rec", recording(air)),
  "skips, sets it": (air) => clock("rec", recording(air), (x, w, k) => (k && k % 60 === 0 ? { put: thumb(Math.min(SLOT, airedAt(air, x.c))) } : null)),
  "box, typed": (air) => clock("ads", box(air), undefined, { typed: SLOT }),
};
const names = Object.keys(KINDS);
const early = Object.fromEntries(names.map((a) => [a, Object.fromEntries(names.map((b) => [b, { worst: -Infinity, late: [] }]))]));
const airedAt = (air, c) => c + air.breaks.reduce((a, b) => a + (b.c < c ? b.ms : 0), 0);
/** The same things said, by somebody who pressed play `after` ms into the airing. (Nothing once they've caught up with it: there are no ads to skip then, and this one goes on skipping them.) */
const begun = (air, steps, after) => steps.map((x, k) => ({ ...x, caught: airedAt(air, x.c) > after + k * STEP, says: { ...x.says, late: Math.min(x.says.late, Math.max(0, after + k * STEP - x.says.at)) } }));
const SAYS = { "every time": "skips, says so", "half the time": "skips, half said", never: "skips, never", "never, sets it": "skips, sets it" };
const TO = { "no ads": "no ads", "no ads, typed": "no ads, typed", "ads, can't skip": "ads, many", recording: "recording", "skips too": "skips, says so" };
const skipping = Object.fromEntries(["whenever", "20 min in"].flatMap((w) => Object.keys(SAYS).map((x) => [`${w}, says so ${x}`, Object.fromEntries(Object.keys(TO).map((b) => [b, { worst: -Infinity, late: [] }]))])));
const found = { number: { worst: -Infinity, caught: 0, of: 0, when: [] }, soon: { worst: -Infinity, caught: 0, of: 0, when: [] } };
const taken = { nights: 0, moved: 0, early: -Infinity };

for (let k = 0; k < NIGHTS; k++) {
  const air = airing();
  const all = Object.fromEntries(names.map((x) => [x, KINDS[x](air)]));
  // (`evening`: how long they wait for it, in minutes of their own evening, the ads they sit through too; else in minutes of the show.)
  const time = (cell, from, to, evening = false) => {
    let k = 0, was = 0;
    for (let i = 4; i < from.length - 1; i += 8) {
      const said = from[i];
      if (said.caught) continue;
      while (k < to.length - 1 && !reached(said.says, to[k].where)) k++;
      if (to[k].c >= air.len) continue; // (Once they've finished, it's all there.)
      cell.worst = Math.max(cell.worst, said.c - to[k].c);
      while (evening && was < to.length - 1 && to[was].c < said.c) was++;
      cell.late.push(evening ? (k - was) * STEP : to[k].c - said.c);
    }
  };
  for (const a of names) for (const b of names) time(early[a][b], all[a], all[b]);
  for (const [x, kind] of Object.entries(SAYS)) for (const [b, to] of Object.entries(TO)) {
    time(skipping[`whenever, says so ${x}`][b], all[kind], all[to], true);
    time(skipping[`20 min in, says so ${x}`][b], begun(air, all[kind], 20 * MIN), all[to], true);
  }
  // The box: its owner sees something from a friend with no ads, or one watching live, before it's happened to them, and does something about it.
  const friends = [all["no ads"], all.live];
  const ahead = (w) => Math.max(...friends.map((f) => { let to = -Infinity; for (const x of f) { if (!reached(x.says, w.where)) break; to = x.c; } return to; })) - w.c;
  for (const way of ["number", "soon"]) {
    const f = found[way];
    let when = null, worst = -Infinity;
    const night = clock("ads", box(air), (x, w, i) => {
      if (w.c >= air.len) return null;
      const by = ahead(w);
      worst = Math.max(worst, by);
      if (by <= 5 * SEC || i % 2) return null;
      when ??= i;
      return way === "soon" ? "soon" : { put: thumb(x.num) };
    });
    f.of++;
    if (night.at(-1).counts) f.caught++;
    if (when !== null) f.when.push((when * STEP) / MIN);
    f.worst = Math.max(f.worst, worst);
  }
  // And everybody else whose ads can't be skipped, putting theirs in whenever they like.
  for (const hour of [2.4, 4, 6, 9]) {
    const t = stops(air, hour), every = 3 + Math.floor(R() * 24) * 4;
    const night = clock("ads", t, (x, w, i) => (i && i % every === 0 ? { put: thumb(x.num) } : null));
    taken.nights++;
    if (night.at(-1).counts) taken.moved++;
    for (const w of night) if (w.c < air.len) taken.early = Math.max(taken.early, ahead(w));
  }
}
const m = (ms) => (ms / MIN).toFixed(1);
const mid = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
console.log(`${NIGHTS} nights of ${SLOT / MIN} minutes. Said on a copy down the side, heard on one along the top: minutes late, in the middle of them (and the worst early, where there was any)\n`);
console.log("".padEnd(18) + names.map((x) => x.padStart(18)).join(""));
let bad = 0;
for (const a of names) {
  console.log(a.padEnd(18) + names.map((b) => { const c = early[a][b]; if (c.worst > 0) bad++; return `${m(mid(c.late))}${c.worst > 0 ? ` (${m(c.worst)} early)` : ""}`.padStart(18); }).join(""));
}
const most = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * 0.9)] ?? 0;
console.log("\nSomebody who skips the ads in a recording, heard by: usually / nine times in ten, minutes late, by the clock on their wall\n");
console.log("started".padEnd(36) + Object.keys(TO).map((x) => x.padStart(17)).join(""));
for (const [a, row] of Object.entries(skipping)) console.log(a.padEnd(36) + Object.values(row).map((c) => { if (c.worst > 0) bad++; return `${m(mid(c.late))} / ${m(most(c.late))}${c.worst > 0 ? " EARLY" : ""}`.padStart(17); }).join(""));
console.log(`\nThe box, by the number they put in: found out ${found.number.caught} nights of ${found.number.of}, and never more than ${m(found.number.worst)} minutes early (from ${mid(found.number.when).toFixed(0)} minutes in)`);
console.log(`The box, by Too soon?:              found out ${found.soon.caught} nights of ${found.soon.of}, and never more than ${m(found.soon.worst)} minutes early`);
console.log(`Streams that stop for their ads:    taken for one ${taken.moved} nights of ${taken.nights}; ${taken.early > 0 ? `${m(taken.early)} minutes early at the worst` : "nothing early"}`);
const ok = !bad && found.number.worst < 2 * MIN && found.soon.worst < 2 * MIN && taken.moved <= taken.nights / 400 && taken.early <= 0;
console.log(ok ? "\nPASS" : "\nFAIL");
process.exit(ok ? 0 : 1);
