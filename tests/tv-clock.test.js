// Where somebody's television is, from what they've told us of it (src/lib/game/tv-clock.ts; docs/design-round/watch-along-one-spec.md, "The clock"). Late is safe and early is a spoiler: what isn't known is the later of what it
// could be. Whole evenings of it, by the thousand: scripts/dev-test/tv-clock-nights.js.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { createJiti } = require("jiti");
const jiti = createJiti(__filename, { alias: { "@": path.join(__dirname, "../src") } });
const C = jiti("../src/lib/game/tv-clock.ts");
const W = jiti("../src/lib/game/watch-along.ts");

const SEC = 1000, MIN = 60_000, HR = 60 * MIN;
const SHOW = C.lengthFor(90 * MIN, "CBS"); // 90 minutes on, about 70 without its ads
const OWN = C.lengthFor(60 * MIN, "Netflix"); // none of its own
const ODD = C.lengthFor(60 * MIN, null); // nobody knows
/** Run on by this much of the night. */
const on = (r, n, night) => n + night * r.pace;

test("what a channel's episode is: with its ads, and about how long without", () => {
  assert.deepEqual(SHOW, { length: 70 * MIN, aired: 90 * MIN, sure: true, rest: 180 * SEC });
  assert.deepEqual(OWN, { length: 60 * MIN, aired: 60 * MIN, sure: true, rest: 120 * SEC });
  assert.deepEqual(ODD, { length: 60 * MIN, aired: 60 * MIN, sure: false, rest: 120 * SEC });
});

test("Any ads in it?", () => {
  const live = C.reading("live", null, SHOW), none = C.reading("stream", null, SHOW), have = C.reading("ads", null, SHOW), rec = C.reading("rec", null, SHOW);
  assert.deepEqual([live.ads, live.pace, live.skips, live.end], [1, 1, false, 90 * MIN]);
  assert.deepEqual([none.ads, none.pace, none.skips, none.end, none.hold], [0, 1, false, 70 * MIN, 0]);
  assert.deepEqual([have.ads, have.pace, have.skips, have.end, have.hold], [0, C.SLOW, false, 70 * MIN, 105 * SEC], "its number stops for them, so ours is slow all evening");
  assert.deepEqual([rec.ads, rec.pace, rec.skips, rec.end, rec.hold], [1, 1, true, 90 * MIN, 0]);
  assert.equal(C.copyMsOf(live, SHOW, null), null);
  assert.equal(C.copyMsOf(none, SHOW, null), 70 * MIN);
  assert.equal(C.copyMsOf(rec, SHOW, null), 90 * MIN);
  assert.equal(C.copyMsOf(C.reading("stream", null, ODD), ODD, null), null, "a channel nobody knows: nothing's said of it");
  assert.equal(C.copyMsOf(C.reading("rec", null, ODD), ODD, null), 60 * MIN);
});

test("How long is it?, typed, can go against the answer, and the later of the two is taken", () => {
  const long = C.reading("stream", 90 * MIN, SHOW);
  assert.deepEqual([long.odd, long.ads, long.pace, long.skips], ["ads", 1, 1, false], "that long, it has ads in it");
  const short = C.reading("rec", 69 * MIN, SHOW);
  assert.deepEqual([short.odd, short.ads, short.skips, short.pace], ["none", 0, false, C.SLOW], "that's with no ads in it");
  const some = C.reading("rec", 80 * MIN, SHOW);
  assert.ok(some.ads > 0.4 && some.ads < 0.6 && some.hold === 180 * SEC && some.rest < SHOW.rest, "half of them, and nobody knows which");
  assert.equal(C.reading("rec", 94 * MIN, SHOW).hold, 4 * MIN, "spare minutes, which could all be at the front");
  const box = C.reading("ads", 90 * MIN, SHOW);
  assert.deepEqual([box.pace, box.ads, box.hold, box.box], [1, 1, 105 * SEC, false]);
  assert.deepEqual([C.slip(40 * MIN, SHOW), C.slip(66 * MIN, SHOW), C.slip(280 * MIN, SHOW)], ["short", null, "long"]);
});

test("what they say is kept as late as they could be", () => {
  const ads = C.reading("ads", null, SHOW), rec = C.reading("rec", null, SHOW), none = C.reading("stream", null, SHOW);
  assert.equal(C.furtherBy(none, C.spotAt(0), 40 * MIN), 0);
  // An hour and a quarter of the night on a stream we've been slowing down for ads that never came.
  const n = on(ads, 0, 71 * MIN);
  assert.ok(Math.abs(n + C.furtherBy(ads, C.spotAt(0), n) - 71 * MIN) < SEC);
  // A recording, every break skipped and never said: 40 minutes of the night is 40 of the show, and up to 56 on its bar.
  const far = 40 * MIN + C.furtherBy(rec, C.spotAt(0), 40 * MIN);
  assert.ok(far >= 56 * MIN && far <= 64 * MIN, `${far / MIN}`);
  assert.ok(C.furtherBy(rec, C.spotAt(40 * MIN), 41 * MIN) < 6 * MIN, "they've just told us: a long break, at the most");
});

test("nobody's seen more of the show than they've been watching for, whichever breaks they've told us of", () => {
  const rec = C.reading("rec", null, SHOW), from = C.spotAt(0);
  assert.equal(C.shownBy(rec, from, 40 * MIN, SHOW), 40 * MIN);
  const told = C.skipAds(rec, from, 40 * MIN);
  assert.ok(told.n > 42 * MIN);
  assert.equal(C.shownBy(rec, told.spot, told.n, SHOW), 40 * MIN, "a tap puts the number on, and none of the show");
  const soon = C.tooSoon(rec, from, 40 * MIN);
  assert.equal(C.shownBy(rec, soon.spot, soon.n, SHOW), 40 * MIN, "nor does a step back take any away");
  // Put in by hand, the number has ads in it: at ten it can all have been the show, and at an hour it can't.
  assert.equal(C.shownBy(rec, C.spotAt(10 * MIN), 12 * MIN, SHOW), 12 * MIN);
  assert.ok(C.shownBy(rec, C.spotAt(60 * MIN), 60 * MIN, SHOW) < 51 * MIN);
  for (const copy of ["stream", "ads", "live"]) assert.equal(C.shownBy(C.reading(copy, null, SHOW), from, 40 * MIN, SHOW), null, `${copy}: their number says it`);
  assert.equal(C.shownBy(rec, from, 90 * MIN, SHOW), null, "over, it's all been seen");
});

test("Skipped ads: on by what's left of a break, and a second tap only where there could have been two", () => {
  const r = C.reading("rec", null, SHOW);
  const one = C.skipAds(r, C.spotAt(0), 13 * MIN);
  assert.equal(one.n, 15.5 * MIN);
  assert.equal(C.skipAds(r, one.spot, one.n + 20 * SEC), null, "the same one, tapped again by somebody who isn't sure");
  const late = C.skipAds(r, C.spotAt(0), 40 * MIN);
  assert.ok(C.skipAds(r, late.spot, late.n + 20 * SEC), "forty minutes in, there could have been");
  let spot = C.spotAt(0), n = 5 * MIN, taps = 0;
  for (let x; taps < 40 && (x = C.skipAds(r, spot, n)); taps++) [n, spot] = [x.n + 5 * MIN, x.spot];
  assert.ok(taps * SHOW.rest <= 90 * MIN * C.ADS_OF + MIN, `never past the night's whole total (${taps})`);
});

test("a box that counts the ads it plays gives itself away by the number they put in", () => {
  const r = C.reading("ads", null, SHOW);
  const n = on(r, 0, 25 * MIN);
  assert.deepEqual(C.putAt(r, C.spotAt(0), n, 25 * MIN), { spot: { ...C.spotAt(25 * MIN) }, counts: true });
  // Ten minutes in nobody can tell: it's kept back by as much as there is between the two till they can.
  const early = C.putAt(r, C.spotAt(0), on(r, 0, 12 * MIN), 12 * MIN);
  assert.equal(early.counts, false);
  assert.ok(Math.abs(C.holdOf(r, early.spot) - (105 * SEC + 12 * MIN * (1 - C.SLOW) * 1.5)) < SEC);
  const again = C.putAt(r, early.spot, on(r, 12 * MIN, 12 * MIN), 24 * MIN);
  assert.equal(again.counts, true, "twelve minutes, and twelve more");
  // One whose number stops for them.
  const stream = C.putAt(r, C.spotAt(0), n, 22 * MIN);
  assert.deepEqual([stream.counts, stream.spot.slowed], [false, 0]);
  assert.equal(C.putAt(r, early.spot, on(r, 12 * MIN, 12 * MIN), 21.5 * MIN).spot.slowed, 0, "and it isn't kept back any more");
  // Put in again and again, a little at a time, it comes to the same.
  let [spot, at, counts] = [C.spotAt(0), 0, false];
  for (let k = 1; k <= 24 && !counts; k++) ({ spot, counts } = C.putAt(r, spot, on(r, at, MIN), (at = k * MIN)));
  assert.equal(counts, true);
  [spot, at, counts] = [C.spotAt(0), 0, false];
  for (let k = 1; k <= 24; k++) ({ spot, counts } = C.putAt(r, spot, on(r, at, MIN), (at += k % 8 ? MIN : 15 * SEC)));
  assert.equal(counts, false, "one that stops for three quarters of a minute every eight");
  // They've said how long it is: there's nothing to give away.
  const typed = C.reading("ads", 66 * MIN, SHOW);
  assert.equal(C.putAt(typed, C.spotAt(0), n, 25 * MIN).counts, false);
  // Found out, it's read as what it is, till they say how long it is themselves.
  const box = C.reading("ads", null, SHOW, true);
  assert.deepEqual([box.ads, box.pace, box.end, box.hold], [1, 1, 90 * MIN, 105 * SEC]);
  assert.equal(C.reading("ads", 66 * MIN, SHOW, true).pace, C.SLOW);
  assert.equal(C.reading("stream", null, SHOW, true).pace, 1);
});

test("and by Too soon?, twice in one episode", () => {
  const r = C.reading("ads", null, SHOW);
  const n = on(r, 0, 25 * MIN);
  const one = C.tooSoon(r, C.spotAt(0), n);
  assert.deepEqual([one.n, one.counts], [n - 30 * SEC, false]);
  const two = C.tooSoon(r, one.spot, one.n);
  assert.equal(two.counts, true);
  assert.ok(Math.abs(two.n - 25 * MIN) < SEC, "where its number is");
  const soon = C.tooSoon(r, C.spotAt(0), 2 * MIN);
  assert.equal(C.tooSoon(r, soon.spot, soon.n).counts, false, "before there's been a break, nothing's known by it");
  const none = C.reading("stream", null, SHOW);
  const a = C.tooSoon(none, C.spotAt(0), 30 * MIN), b = C.tooSoon(none, a.spot, a.n);
  assert.deepEqual([b.n, b.counts, C.furtherBy(none, b.spot, b.n)], [29 * MIN, false, MIN], "anybody else goes back, and may be as far on as they were");
});

test("what they score puts a recording right, and nothing else does", () => {
  const rec = C.reading("rec", null, SHOW), spot = C.spotAt(0), n = 39 * MIN + 20 * SEC;
  const right = C.scoredAt(rec, spot, n, 51 * MIN + 52 * SEC);
  assert.equal(right.n, 51 * MIN + 52 * SEC, "twelve minutes of breaks nobody'd said");
  assert.deepEqual([right.spot.told, right.spot.taps.length], [right.n, 0], "everything before it's settled");
  assert.equal(C.scoredAt(rec, spot, n, 30 * MIN), null, "scored late: nothing's taken away");
  assert.equal(C.scoredAt(rec, spot, n, n + 10 * SEC), null);
  assert.equal(C.scoredAt(rec, spot, n, 80 * MIN), null, "a hunch, half an hour early");
  assert.equal(C.scoredAt(rec, C.spotAt(n), n, n + 9 * MIN), null, "they've just put their number in");
  const ads = C.reading("ads", null, SHOW);
  assert.equal(C.scoredAt(ads, spot, 40 * MIN, 43 * MIN).n, 43 * MIN);
  assert.equal(C.scoredAt(ads, spot, 40 * MIN, 46 * MIN), null, "a stream with ads, four minutes at the most");
  assert.equal(C.scoredAt(C.reading("stream", null, SHOW), spot, 40 * MIN, 42 * MIN), null, "no ads in it: theirs was never wrong");
});

test("Too late?: none in theirs, and what comes by the airing's clock a minute closer each time, as far as is likely", () => {
  const slot = 90 * MIN, copy = 69 * MIN, n = 30 * MIN, far = (s, at = n, c = copy) => W.broadcastAt(at, slot, c, s.by) / MIN;
  const late = (s, at = n) => Math.round(C.lateBy(s, at, slot, copy) / MIN) || 0;
  assert.equal(late(C.spotAt(0)), 6);
  let s = C.spotAt(0);
  const went = [];
  for (let was = far(s); ; was = far(s)) {
    const next = C.tooLate(s, n, slot, copy);
    if (!next) break;
    assert.ok(far(next) - was > 0.99 && far(next) - was < 2.01, "two minutes at the most");
    went.push(late((s = next)));
  }
  assert.deepEqual(went, [4, 2, 1, 0, -1], "two or three taps and it's about there; two minutes past the ads spread evenly over it, and there it stops");
  // Kept for the rest of it: so many are behind them, and it never goes back to what it was, or backwards.
  const four = [1, 2].reduce((x) => C.tooLate(x, n, slot, copy), C.spotAt(0));
  for (let at = n, was = 0; at <= copy; at += 15 * SEC) {
    assert.ok(far(four, at) >= far(C.spotAt(0), at) && far(four, at) >= was && far(four, at) - at / MIN >= four.by.ads / MIN - 1e-6, `at ${at / MIN}`);
    was = far(four, at);
  }
  assert.ok(far(four, 36 * MIN) - far(C.spotAt(0), 36 * MIN) > 2, "six minutes on it's still closer");
  assert.equal(far(four, 20 * MIN), far(C.spotAt(0), 20 * MIN), "wound back to before they said so, it isn't known");
  // There and back.
  for (let at = 0; at <= copy; at += 15 * SEC) assert.ok(W.copyAt(W.broadcastAt(at, slot, copy, four.by), slot, copy, four.by) <= at + 2, `back to ${at / MIN}`);
  // And a minute of the airing is never all at one moment of theirs: what's held a minute longer is told from what isn't by it.
  for (let m = 1; m < 80; m++) assert.ok(W.copyAt((m + 1) * MIN, slot, copy, four.by) - W.copyAt(m * MIN, slot, copy, four.by) > 20 * SEC, `a minute at ${m}`);
  // Something early: that minute goes back first, a minute at a time, and then there's none of it left.
  let b = four, times = 0;
  for (let next = C.laterAgain(b, n, slot, copy); next; next = C.laterAgain(b, n, slot, copy)) {
    assert.ok(far(next) < far(b));
    b = next;
    times++;
  }
  assert.deepEqual([times, b.by, far(b)], [4, undefined, far(C.spotAt(0))]);
  // Their number put further on is so many fewer ads behind them; put back, it's only ever later.
  const none = C.reading("stream", 69 * MIN, SHOW);
  assert.equal(C.putAt(none, four, n, n + 2 * MIN).spot.by.ads, four.by.ads - 2 * MIN);
  assert.equal(C.putAt(none, four, n, n + 20 * MIN).spot.by, undefined);
  assert.deepEqual(C.putAt(none, four, n, n - 2 * MIN).spot.by, four.by);
});
test("Too late? is only where something's held: not in the first minutes, and not for a copy with the ads in it or whose channel has none", () => {
  const ask = (n, copy, slot = 90 * MIN) => C.tooLate(C.spotAt(0), n * MIN, slot, copy);
  assert.equal(ask(2, 69 * MIN), null);
  assert.ok(ask(6, 69 * MIN));
  assert.deepEqual([ask(40, null), ask(40, 90 * MIN), C.lateBy(C.spotAt(0), 40 * MIN, 90 * MIN, 90 * MIN)], [null, null, null]);
  assert.ok(C.lateBy(C.spotAt(0), 69 * MIN, 90 * MIN, 69 * MIN) < 2 * MIN, "and by the end of it there's next to nothing left to give");
});

test("the answer said again: never further on", () => {
  const r = (c, t = null) => C.reading(c, t, SHOW);
  assert.equal(C.carry(45 * MIN, r("rec"), r("stream"), SHOW), 35 * MIN, "45 of 90 with them is 35 of 70 without");
  assert.equal(C.carry(35 * MIN, r("stream"), r("rec"), SHOW), 35 * MIN, "one we'd thought had none says what it says");
  assert.equal(C.carry(85 * MIN, r("rec"), r("rec", 80 * MIN), SHOW), 80 * MIN);
});

test("how long it is, in two boxes, whichever way their player says it", () => {
  const type = (...keys) => keys.reduce((b, [box, v]) => C.typedIn(b, box, v, SHOW), { h: "", m: "" });
  const said = (b) => C.boxed(b) / MIN;
  assert.equal(said(type(["h", "1"], ["m", "6"])), 66);
  assert.equal(said(type(["h", "6"], ["m", "66"])), 66, "minutes typed under hours");
  assert.equal(said(type(["h", "90"])), 90);
  assert.equal(said(type(["h", "130"])), 90, "1:30, this episode being what it is");
  assert.equal(said(type(["h", "1:06:12"])), 66);
  assert.equal(said(type(["h", "1h 6m"])), 66);
  assert.equal(said(type(["h", "66 min"])), 66);
  assert.equal(said(type(["h", "10612"])), 66);
  assert.equal(C.boxed({ h: "", m: "" }), null);
});

test("in words", () => {
  assert.deepEqual([66, 60, 47, 130].map((m) => C.long(m * MIN)), ["1 hr 6 min", "1 hr", "47 min", "2 hr 10 min"]);
  assert.deepEqual([10, 30, 150, 180, 185].map((s) => C.span(s * SEC)), ["30 sec", "30 sec", "2½ min", "3 min", "3 min"]);
  assert.deepEqual([C.far(40 * SEC), C.far(20 * MIN), C.far(HR + 5 * MIN)], ["40 sec", "20 min", "1 hr 5 min"]);
});

test("an episode listed by how long it is without its ads: that's its length, known, and not our guess", () => {
  const e = C.lengthFor(90 * MIN, "Network 10", 68 * MIN), copyOf = (x) => C.copyMsOf(C.reading("stream", null, x), x, null);
  assert.deepEqual([e.length, e.aired], [68 * MIN, 90 * MIN]);
  assert.equal(copyOf(e), 68 * MIN);
  // Somebody watched one voted out at 1:03:38. The crowd's first word of it was at 85:38 on television, and reached them never: it's with them before it ends, and not before they've seen it.
  const reaches = (x) => Array.from({ length: 68 * 60 }, (_, s) => s * 1000).find((at) => W.broadcastAt(at, 90 * MIN, copyOf(x)) - MIN >= 85.63 * MIN);
  const late = (reaches(e) - 63.63 * MIN) / MIN;
  assert.ok(late > 0 && late < 4, `${late}`);
  assert.equal(reaches(C.lengthFor(90 * MIN, "Network 10")), undefined, "by our guess it was still to come as it ended");
  assert.equal(C.lengthFor(60 * MIN, "Netflix", 47 * MIN).length, 60 * MIN, "a channel with none: it's as long as it was on");
});
