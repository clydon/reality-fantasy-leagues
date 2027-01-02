// Somebody else's minute on your own clock, where your copies aren't the same length (note 1208; src/lib/game/two-copies.ts): nothing anybody says reaches
// you before you've passed it, whatever the breaks were, and two on the same kind of copy go by the minute as they always have.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { createJiti } = require("jiti");
const jiti = createJiti(__filename, { alias: { "@": path.join(__dirname, "../src") } });
const { placeFor, latestOf, copyOf, nearFor, joinAt, sureAt, lateAt } = jiti("../src/lib/game/two-copies.ts");
const { guessCopyMs, placeAt } = jiti("../src/lib/game/watch-along.ts");

const MIN = 60_000;
const SLOT = 60 * MIN;
const at = (m) => Math.round(m * MIN);
const v = (o) => ({ at: 0, copy: null, aired: null, slot: SLOT, ...o });

test("told us how many of the ads are behind them: what somebody on the airing said has gone by sooner, and never by more than that many", () => {
  const live = { at: at(30), aired: at(30) }, none = { at: at(25), copy: at(44) };
  assert.equal(placeFor(live, v(none)), at((37 * 44) / 60), "the ads spread over it, and seven minutes");
  assert.equal(placeFor(live, v({ ...none, by: { at: at(20), ads: at(6) } })), at(25), "six of them behind, and a minute: 30 on the airing is 24 of theirs");
  assert.equal(placeFor(live, v({ ...none, by: { at: at(26), ads: at(6) } })), at(26), "said at 26: from then on, and not before");
  assert.equal(placeFor(live, v({ ...none, by: { at: at(20), ads: at(1) } })), placeFor(live, v(none)), "never later than it was");
  for (const t of [{ at: at(24), copy: at(44) }, { at: at(24), copy: guessCopyMs(SLOT) }]) assert.equal(placeFor(t, v({ ...none, by: { at: at(20), ads: at(6) } })), at(24), "one like their own goes by the minute");
  assert.equal(placeFor(live, v({ at: at(40), copy: SLOT, by: { at: at(20), ads: at(6) } })), at(30), "and it says nothing of a copy that has them");
});

test("not known, it's at its own minute, whoever's reading", () => {
  for (const who of [v({}), v({ copy: SLOT }), v({ copy: at(46) }), v({ at: at(30), aired: at(44) })]) assert.equal(placeFor({ at: at(24) }, who), at(24));
});

test("the same kind of copy goes by the minute", () => {
  assert.equal(placeFor({ at: at(24), copy: SLOT }, v({ copy: SLOT })), at(24));
  assert.equal(placeFor({ at: at(24), copy: at(46) }, v({ copy: at(46) })), at(24));
  assert.equal(placeFor({ at: at(24), copy: at(46) }, v({ copy: at(47) })), at(24), "a minute's rounding");
  assert.equal(placeFor({ at: at(24), copy: guessCopyMs(SLOT) }, v({ copy: at(43) })), at(24), "one guessed, one typed");
  assert.equal(placeFor({ at: at(24), copy: at(43) }, v({ copy: guessCopyMs(SLOT) })), at(28), "theirs typed and shorter than your guess: it may be a cut of it");
  assert.equal(placeFor({ at: at(24), copy: guessCopyMs(SLOT) }, v({ copy: guessCopyMs(SLOT) })), at(24));
  assert.equal(placeFor({ at: at(24), copy: at(42) }, v({ copy: at(46) })), at(28), "a longer cut may have all four before it");
  assert.equal(placeFor({ at: at(24), copy: at(46) }, v({ copy: at(42) })), at(24));
});

test("a stream with no ads at 40:00 is a recording's 54:00", () => {
  const place = placeFor({ at: at(40), copy: at(46) }, v({ copy: SLOT }));
  assert.ok(place >= at(52) && place <= at(54), `${place / MIN}`);
  assert.equal(placeFor({ at: at(40), copy: at(46) }, v({})), place, "nor is somebody who hasn't said taken to have none");
});

test("the airing itself: both by how long it's been on, whatever their clocks say", () => {
  const live = v({ at: at(33), aired: at(48) });
  assert.equal(placeFor({ at: at(35), aired: at(50) }, live), at(35));
  assert.equal(placeFor({ at: at(31), aired: at(45) }, live), at(30));
  // Somebody who joined live at 50 minutes in has a clock that says 35: a recording hears it at 50.
  assert.equal(placeFor({ at: at(35), aired: at(50) }, v({ copy: SLOT })), at(50));
});

test("what a phone says of its copy", () => {
  assert.equal(copyOf(undefined, SLOT), null);
  assert.equal(copyOf("", SLOT), null);
  assert.equal(copyOf(at(20), SLOT), null, "a slip");
  assert.equal(copyOf(String(at(46)), SLOT), at(46));
  assert.equal(copyOf(at(59), SLOT), SLOT);
  assert.equal(copyOf(at(75), SLOT), SLOT);
});

/** A slot with its breaks where they might fall, as scripts/dev-test/ads-hold.js makes them: how long the show is, and where each moment of it was on the airing. */
function airing(rand, slot, ads) {
  const len = slot - ads;
  const n = Math.max(2, Math.round(ads / MIN / (2.5 + rand() * 1.7)));
  const share = (xs, of) => xs.map((x) => (x / xs.reduce((a, b) => a + b)) * of);
  const breaks = share(Array.from({ length: n }, () => 0.7 + rand() * 0.6), ads);
  const first = Math.min((8 + rand() * 10) * MIN, len * 0.35);
  const gaps = share(Array.from({ length: n }, () => 0.4 + rand() * 1.2), len - first);
  const starts = gaps.slice(0, -1).reduce((a, g) => [...a, a[a.length - 1] + g], [first]);
  return { copy: Math.floor(len), aired: (x) => x + starts.reduce((a, t, i) => a + (t < x ? breaks[i] : 0), 0) };
}
function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}

for (const [minutes, lo, hi] of [[60, 12, 18], [90, 18, 26], [120, 25, 36]])
  test(`over 3,000 made-up airings of ${minutes} minutes, said on one kind of copy it reaches the other after the moment`, () => {
    const rand = seeded(1208);
    const slot = minutes * MIN;
    const to = (o) => v({ ...o, slot });
    const ways = {
      "no ads, to a recording": (own, aired, copy) => [placeFor({ at: own, copy }, to({ copy: slot })), aired],
      "no ads, its length not typed, to a recording": (own, aired) => [placeFor({ at: own, copy: guessCopyMs(slot) }, to({ copy: slot })), aired],
      "a recording, to no ads": (own, aired, copy) => [placeFor({ at: aired, copy: slot }, to({ copy })), own],
      "a recording, to no ads, its length not typed": (own, aired) => [placeFor({ at: aired, copy: slot }, to({ copy: guessCopyMs(slot) })), own],
      "the airing, to no ads": (own, aired, copy) => [placeFor({ at: own, aired }, to({ copy })), own],
    };
    const early = Object.fromEntries(Object.keys(ways).map((k) => [k, 0]));
    for (let i = 0; i < 3000; i++) {
      const a = airing(rand, slot, (lo + rand() * (hi - lo)) * MIN);
      const any = new Set();
      for (let m = 1; m < a.copy / MIN; m++) {
        const own = at(m);
        // (With the thirty seconds everything waits.)
        for (const [k, f] of Object.entries(ways)) {
          const [place, real] = f(own, Math.round(a.aired(own)), a.copy);
          if (place + 30_000 < real) any.add(k);
        }
      }
      for (const k of any) early[k]++;
    }
    for (const [k, n] of Object.entries(early)) assert.ok(n / 3000 <= 0.01, `${k}: early somewhere in ${n} of 3000`);
    if (process.env.SHOW) console.log(minutes, early);
  });

test("past the end of a copy with no ads it's past the airing's, and it all reaches whoever's finished", () => {
  const copy = at(46);
  assert.equal(latestOf({ at: placeAt(copy, copy, SLOT), copy }, SLOT), SLOT);
  for (const m of [1, 20, 45, 60]) {
    for (const t of [{ at: at(m), copy: SLOT }, { at: placeAt(at(Math.min(m, 46)), copy, SLOT), copy }, { at: at(m * 0.7), aired: at(m) }]) {
      assert.ok(placeFor(t, v({ copy })) <= placeAt(copy, copy, SLOT), JSON.stringify(t));
      assert.ok(placeFor(t, v({ copy: SLOT })) <= SLOT, JSON.stringify(t));
    }
  }
});

test("what's unsure of either clock: as far on as whoever spoke could be, and that much later for whoever's reading", () => {
  const none = v({ copy: at(46) }), rec = v({ copy: SLOT });
  assert.equal(placeFor({ at: at(24), copy: at(46), late: at(4) }, none), at(28));
  assert.equal(placeFor({ at: at(24), copy: SLOT, late: at(4) }, rec), at(28));
  assert.equal(placeFor({ at: at(24), late: at(4) }, none), at(28), "with nothing known of their copy either");
  assert.equal(placeFor({ at: at(24), aired: at(30), late: at(4) }, rec), at(34));
  assert.equal(placeFor({ at: at(58), copy: SLOT, late: at(20) }, rec), SLOT, "never past the end for it");
  assert.equal(placeFor({ at: at(24), copy: at(46) }, { ...none, hold: at(2) }), at(26));
  assert.equal(placeFor({ at: at(24), copy: at(46) }, { ...none, at: SLOT, hold: at(2) }), at(24), "finished, there's nothing to wait for");
  assert.equal(nearFor({ at: at(24), copy: at(46), late: at(4) }, { ...none, hold: at(2) }), at(24), "and how far apart they are is where they say");
});

test("somebody skipping the ads in a recording: how much of the show they've seen is a stream's own minute", () => {
  const none = v({ copy: at(46) }), rec = v({ copy: SLOT });
  // Half an hour of watching, and nobody knows which breaks they've been through: up to 46 on a recording, and half an hour on a stream with none.
  const said = { at: at(30), copy: SLOT, late: at(16) };
  assert.ok(placeFor(said, none) > at(38), "by the airing alone it's a good while after");
  assert.equal(placeFor({ ...said, show: at(30) }, none), at(30));
  assert.equal(placeFor({ ...said, show: at(30) }, { ...none, hold: at(2) }), at(32), "with what's unsure of whoever's reading on top");
  assert.equal(placeFor({ ...said, show: at(30) }, v({ copy: at(52) })), at(35), "a copy five minutes longer than the show should be: all of that may be before it");
  assert.equal(placeFor({ ...said, show: at(30) }, rec), at(46), "a recording's own clock has the ads in it, so it's as far on as they could be");
  // And how far apart they are is by what they've both seen of it, whether they've said they skipped them or not.
  for (const n of [30, 38]) assert.equal(nearFor({ at: at(n), copy: SLOT, show: at(28) }, v({ at: at(30), copy: at(46) })), at(28));
  assert.equal(nearFor({ at: at(28), copy: at(46) }, v({ at: at(33), copy: SLOT, show: at(30) })), at(31));
});

test("a recording's never ahead of it being on", () => {
  assert.equal(lateAt(at(9), at(30), at(70)), at(9), "aired long ago: what's unsure is what it was");
  assert.equal(lateAt(at(9), at(30), at(34)), at(4));
  assert.equal(lateAt(at(9), at(30), at(29)), 0, "caught up with it");
  assert.equal(lateAt(at(9), at(30), at(20)), at(9), "on something that was out before it aired");
  assert.equal(lateAt(at(9), at(30), null), at(9));
});

test("how far apart two people are goes by the airing", () => {
  // Side by side, one on a stream with none: nobody's fourteen minutes behind.
  const near = nearFor({ at: at(40), copy: at(46) }, v({ at: at(52), copy: SLOT }));
  assert.ok(Math.abs(near - at(52.2)) < at(0.1), `${near / MIN}`);
  assert.equal(nearFor({ at: at(40), copy: at(46) }, v({ copy: at(46) })), at(40));
  assert.equal(nearFor({ at: at(35), aired: at(50) }, v({ at: at(31), aired: at(48) })), at(33));
});

test("joining somebody never starts you past them", () => {
  const rand = seeded(7);
  for (let i = 0; i < 500; i++) {
    const a = airing(rand, SLOT, (12 + rand() * 6) * MIN);
    for (let m = 6; m < a.copy / MIN; m += 5) {
      const own = at(m);
      const aired = Math.round(a.aired(own));
      assert.ok(joinAt({ at: own, copy: a.copy }, v({ copy: SLOT })) <= aired + at(1.5));
      assert.ok(joinAt({ at: aired, copy: SLOT }, v({ copy: a.copy })) <= own + at(1.5));
      assert.ok(joinAt({ at: own, copy: a.copy }, v({})) <= own);
    }
  }
});

test("who's sure of their clock says where yours was, and the first of them", () => {
  const rec = v({ at: at(39), copy: SLOT });
  assert.equal(sureAt([{ at: at(38), aired: at(52) }, { at: at(40), aired: at(54) }], rec), at(52), "on the airing: a recording's own minute");
  assert.equal(sureAt([{ at: at(45), copy: SLOT }], rec), null, "another recording's clock is a guess");
  assert.equal(sureAt([{ at: at(30), copy: at(46), late: at(1) }], rec), null, "and so's one that stops for ads");
  assert.equal(sureAt([{ at: at(45) }], rec), null);
  const stream = sureAt([{ at: at(38), copy: at(46) }], rec);
  assert.ok(stream > at(38) && stream <= Math.floor((38 * SLOT) / 46), `${stream / MIN}`);
});
