// A pick sent late can never use what happened after the kickoff (the user, 2026-12-25; src/lib/late-clock.ts): every phone below is worked through
// as a real one would be, its page's own time carried on, its clock set back or not, asleep or not, on slow answers, and whatever the server takes
// was really tapped before the start. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { tappedAt, saidOf, ClockWatch, AGREE_MS } = jiti("../src/lib/late-clock.ts");

const S = 1000;
const MIN = 60 * S;
const KICKOFF = 1_800_000_000_000;
const LATE = 5 * MIN;

/**
 * One phone through a kickoff, by real time (`t`, from the kickoff): last heard from `seen`, tapped at `tap`, arrived at `came`. Its clock is `off0`
 * from the server's; set back by `back` at `setAt` (null: never) and, with `restored`, put right again before it's sent. `slow`: how long the
 * answers and the sends take. `pageLags`: how much of the time the page itself lost (a phone that stops it asleep).
 */
function phone({ seen, tap, came, off0, back = 0, setAt = null, restored = false, slow = 0, pageLags = 0, watched = true }) {
  const wallAt = (t) => KICKOFF + t - off0 - (setAt !== null && t >= setAt && !(restored && t > tap) ? back : 0);
  // The server's sight of its clock: how far off it seemed as a request came in, `slow` after it was sent.
  const sight = (t) => ({ off: KICKOFF + t - wallAt(t - slow), since: KICKOFF + t, seen: KICKOFF + t });
  // The page's own: the server's Date as it came (already `slow` old), carried on by a clock that can lose time.
  const carried = KICKOFF + tap - slow - pageLags;
  let run = 0;
  const w = new ClockWatch(() => wallAt(run), () => run - (run > tap - 1 ? pageLags : 0));
  run = seen;
  w.heard();
  let moved = false;
  for (run = seen; run <= tap; run += 5 * S) moved = w.look();
  run = tap;
  moved = w.look();
  const at = KICKOFF + came;
  return { when: tappedAt({ tapped: carried, wall: wallAt(tap), moved: watched && moved }, sight(seen), sight(came), at), at };
}
/** What the server does with it (late-pick.ts, the routes): as it comes, or as of the tap, five minutes at most. */
const counts = ({ when, at }) => at < KICKOFF || (when !== null && Math.max(when, at - LATE) < KICKOFF);

test("tapped in time, and late by no fault of theirs: it counts, whatever their clock says and however slow the answers", () => {
  for (const off0 of [0, 47 * S, -3 * MIN, 9 * 60 * MIN])
    for (const slow of [0, 1 * S, 4 * S])
      for (const came of [30 * S, 2 * MIN, 4 * MIN + 50 * S])
        assert.ok(counts(phone({ seen: -20 * MIN, tap: -40 * S, came, off0, slow })), JSON.stringify({ off0, slow, came }));
  assert.ok(!counts(phone({ seen: -20 * MIN, tap: -40 * S, came: 5 * MIN + 1 * S, off0: 0 })), "five minutes and a second after: too late");
});

test("nothing tapped after the start ever counts: every clock set back, by every amount, at every moment, put right again or not", () => {
  let tried = 0;
  // A few thousand more at odd moments, the same from run to run.
  let seed = 20261225;
  const any = (a, b) => a + ((seed = (seed * 48271) % 2147483647) / 2147483647) * (b - a);
  for (let i = 0; i < 60_000; i++) {
    const [tap, back] = [any(0.001, 1) ** 3 * 5 * MIN, any(0, 1) ** 3 * 20 * MIN];
    const asleep = any(0, 1) < 0.5;
    const o = { seen: -any(1, 30) * MIN, tap, came: tap + any(0, 5 * MIN), off0: any(-10, 10) * MIN, back, setAt: any(0, 1) < 0.2 ? null : tap - any(0, 60 * S), restored: any(0, 1) < 0.5, slow: any(0, 8 * S), pageLags: asleep ? back : 0 };
    if (o.setAt !== null && o.restored && asleep && back > AGREE_MS) continue;
    assert.ok(!counts(phone(o)), `tapped ${tap / S}s after the start and taken: ${JSON.stringify(o)}`);
  }
  for (const tap of [1, 5 * S, 30 * S, 2 * MIN, 4 * MIN])
    for (const back of [0, 5 * S, 15 * S, 1 * MIN, 5 * MIN, 10 * MIN, 60 * MIN])
      for (const setAt of [null, -19 * MIN, -30 * S, tap - 1])
        for (const restored of [false, true])
          for (const slow of [0, 1 * S, 6 * S])
            for (const pageLags of [0, back])
              for (const off0 of [0, -90 * S, 9 * 60 * MIN]) {
                const o = { seen: -20 * MIN, tap, came: tap + 20 * S, off0, back, setAt, restored, slow, pageLags };
                // Putting a clock back while the phone's in use is seen by the page itself; and one put back unseen, asleep, is the page losing the
                // very same time, which only a phone shut off for as long as it was set back can do.
                if (setAt !== null && restored && pageLags === back && back > AGREE_MS) continue;
                tried++;
                assert.ok(!counts(phone(o)), `tapped ${tap / S}s after the start and taken: ${JSON.stringify(o)}`);
              }
  assert.ok(tried > 2000, `${tried} phones`);
});

test("a clock the server never saw, or saw only after the tap, or that isn't where it was: refused", () => {
  const said = { tapped: KICKOFF - 60 * S, wall: KICKOFF - 60 * S, moved: false };
  const was = { off: 0, since: KICKOFF - 60 * MIN, seen: KICKOFF - 20 * MIN };
  const now = { off: 300, since: KICKOFF + 2 * MIN, seen: KICKOFF + 2 * MIN };
  const at = KICKOFF + 2 * MIN;
  assert.equal(tappedAt(said, was, now, at), KICKOFF - 60 * S + AGREE_MS, "what the clocks could be out by, on top");
  assert.equal(tappedAt(said, null, now, at), null, "never seen");
  assert.equal(tappedAt(said, { ...was, since: KICKOFF + 60 * S }, now, at), null, "first seen after the tap");
  assert.equal(tappedAt(said, was, { ...now, off: 5 * MIN }, at), null, "set back since");
  assert.equal(tappedAt({ ...said, wall: said.wall - 5 * MIN }, was, now, at), null, "set back at the tap, though it's right again");
  assert.equal(tappedAt({ ...said, moved: true }, was, now, at), null, "its own page saw it go back");
  assert.equal(tappedAt({ ...said, wall: null }, was, now, at), null, "a page that doesn't say");
  assert.equal(tappedAt({ ...said, tapped: said.tapped - 8 * S }, was, now, at), KICKOFF - 60 * S + AGREE_MS, "the later of the two");
  assert.deepEqual(saidOf({ tapped: "x", wall: -4, moved: "yes" }), { tapped: null, wall: null, moved: false });
  assert.ok(AGREE_MS <= 10 * S);
});
