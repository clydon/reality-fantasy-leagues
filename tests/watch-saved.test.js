// What a phone kept of a watch along, old and new (src/lib/game/watch-saved.ts): an answer, a place, and what's asked on the way back in.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const jiti = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "../src") } });
const S = jiti("../src/lib/game/watch-saved.ts");
const { clockAt } = jiti("../src/lib/game/watch-along.ts");
const min = (n) => n * 60_000;

test("the old question's answer is the new one's, and a typed length stays", () => {
  assert.deepEqual(S.answerIn({ none: true, said: true, lengths: { 9: min(66) } }), { copy: "stream", lengths: { 9: min(66) }, counts: false });
  assert.equal(S.answerIn({ none: false }).copy, "ads");
  assert.equal(S.answerIn(null).copy, null, "never asked");
  assert.deepEqual(S.answerIn({ lengths: { 3: "x", 4: min(50) } }).lengths, { 4: min(50) });
  assert.deepEqual(S.answerIn({ copy: "ads", lengths: {}, counts: true }), { copy: "ads", lengths: {}, counts: true });
  assert.equal(S.answerIn({ copy: "rec", counts: true }).counts, false, "only a box that plays them");
  assert.equal(S.unsaid(true), "ads");
  assert.equal(S.unsaid(null), "ads");
  assert.equal(S.unsaid(false), "stream");
});

test("somebody in the middle as the site changes stays where they were", () => {
  const was = { at: min(24), mode: "stream", clock: { at: 0, since: 1000 }, runtimeMs: min(66), savedAt: 1000 + min(24), lagMs: 0, told: true };
  const now = S.savedIn(was);
  assert.equal(now.at, min(24));
  assert.equal(clockAt(now.clock, was.savedAt), min(24));
  assert.equal(now.behind, undefined);
  assert.equal(S.savedIn({ ...was, clock: { at: min(24), since: null } }).clock.since, null, "paused, still paused");
  assert.equal(S.savedIn({ at: min(3), mode: "stream" }).clock.at, min(3), "one with no clock at all");
  assert.equal(S.savedIn({ at: "x", mode: "stream" }), null);
  assert.equal(S.savedIn(null), null);
});

test("live, their clock was the show's: now it's the airing's, as far behind it as they were", () => {
  const airAt = 10_000_000, savedAt = airAt + min(40);
  const s = S.savedIn({ at: min(29), mode: "live", clock: { at: min(20), since: savedAt - min(9) }, savedAt, lagMs: min(2) });
  const l = S.liveSince(s, airAt);
  assert.equal(l.at, min(38));
  assert.equal(clockAt(l.clock, savedAt + min(5)), min(43));
  assert.equal(l.behind, undefined);
  const ad = S.liveSince(S.savedIn({ at: min(29), mode: "live", ad: true, clock: { at: min(29), since: null }, savedAt }), airAt);
  assert.equal(clockAt(ad.clock, savedAt + min(3)), min(43), "an ad break stood their clock still, and not the airing");
  const stopped = S.liveSince(S.savedIn({ at: min(29), mode: "live", clock: { at: min(29), since: null }, savedAt }), airAt);
  assert.equal(stopped.clock.since, null);
  assert.equal(S.liveSince(l, airAt + 1), l, "once");
});

test("back after a while", () => {
  assert.equal(S.backAfter(min(1.9), true), "on");
  assert.equal(S.backAfter(min(2), true), "gone");
  assert.equal(S.backAfter(min(19.9), true), "gone");
  assert.equal(S.backAfter(min(20), true), "away");
  assert.equal(S.backAfter(min(600), false), "on", "stopped is where they stopped");
});

test("the bar and the button, from outside it: the clock while they've only stepped out, then where they were last here, the next evening too", () => {
  const MIN = 60_000, T = 1_800_000_000_000, v = { clock: { at: 20 * MIN, since: T }, at: 24 * MIN, savedAt: T + 4 * MIN };
  assert.deepEqual(S.leftAt(v, T + 5 * MIN), { at: 25 * MIN, state: "running", over: false });
  assert.deepEqual(S.leftAt(v, T + 7 * MIN), { at: 24 * MIN, state: "left", over: false });
  // Asleep through the end of it: still there, where they were.
  assert.deepEqual(S.leftAt(v, T + 24 * 60 * MIN), { at: 24 * MIN, state: "left", over: false });
  assert.equal(S.leftAt(v, T + 40 * 60 * MIN).over, true);
  // Paused is where they paused it. One written before `at` was kept is where its clock was then.
  assert.deepEqual(S.leftAt({ clock: { at: 9 * MIN, since: null }, savedAt: T }, T + 60 * MIN), { at: 9 * MIN, state: "paused", over: false });
  assert.equal(S.leftAt({ clock: { at: 20 * MIN, since: T }, savedAt: T + 3 * MIN }, T + 60 * MIN).at, 23 * MIN);
});

test("what's kept has what the release before this one reads, should the site go back to it: no ads or some, and how far behind live", () => {
  const a = { copy: "stream", lengths: { 9: min(66) }, counts: false };
  assert.equal(S.answerKept(a).none, true);
  assert.equal(S.answerKept({ ...a, copy: "rec" }).none, false);
  assert.ok(!("none" in S.answerKept({ ...a, copy: null })), "never asked");
  assert.deepEqual(S.answerIn(S.answerKept(a)), a, "and here it's read as it was");
  const airAt = 10_000_000, savedAt = airAt + min(40);
  const s = { at: min(30), savedAt, mode: "live", clock: { at: min(30), since: null }, spot: { from: 0, to: 0 }, runtimeMs: min(90), told: true };
  assert.equal(S.savedKept(s, airAt).lagMs, min(10), "stopped for ten minutes, they're ten behind");
  assert.equal(S.savedIn(S.savedKept(s, airAt)).at, min(30));
  assert.ok(!("lagMs" in S.savedKept({ ...s, mode: "stream" }, airAt)));
  assert.ok(!("lagMs" in S.savedKept(s, null)), "not known when it went on");
});
