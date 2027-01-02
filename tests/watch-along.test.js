// Watch along's rules (src/lib/game/watch-along.ts, docs/PLAN-new-design.md step 13 part 1): which episode a watch along is for, who
// may watch along which, how far into an episode the couch's reactions may be sent (30 s behind your clock, never past what's aired),
// the clock, and what a GIF or a comment may carry. No database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const W = jiti("../src/lib/game/watch-along.ts");

test("when it went out, by the thread's reads: a corrected time holds, and two reads that don't agree never send it back and forth", () => {
  // The read around each time, as the phone keeps it: one from before it was corrected, one since.
  const kept = { 100: { airAt: 200, of: 2 }, 200: { airAt: 100, of: 1 } };
  let was = W.airSaid(null, 100, 0), turns = 0;
  for (; turns < 25; turns++) {
    const now = W.airSaid(was, kept[was.at].airAt, kept[was.at].of);
    if (now === was) break;
    was = now;
  }
  assert.equal(turns, 1);
  assert.equal(was.at, 200);
  assert.equal(W.airSaid(was, null, 9), was, "one that doesn't say changes nothing");
  assert.equal(W.airSaid(was, 300, 3).at, 300, "corrected again");
});

test("which episode: your next once it's aired, live when it's on, else the next to air", () => {
  assert.deepEqual(W.watchEpisode({ mark: 4, latestAired: 6, next: 7, live: null }), { episode: 5, status: "aired" });
  assert.deepEqual(W.watchEpisode({ mark: 5, latestAired: 6, next: 7, live: 6 }), { episode: 6, status: "live" });
  assert.deepEqual(W.watchEpisode({ mark: 6, latestAired: 6, next: 7, live: null }), { episode: 7, status: "soon" });
  assert.deepEqual(W.watchEpisode({ mark: 0, latestAired: 0, next: 1, live: null }), { episode: 1, status: "soon" });
  assert.equal(W.watchEpisode({ mark: 13, latestAired: 13, next: null, live: null }), null, "season over and seen");
  // Someone who sees everything straight away: what's on, else what's next, else the latest.
  assert.deepEqual(W.watchEpisode({ mark: Infinity, latestAired: 6, next: 7, live: 6 }), { episode: 6, status: "live" });
  assert.deepEqual(W.watchEpisode({ mark: Infinity, latestAired: 6, next: 7, live: null }), { episode: 7, status: "soon" });
  assert.deepEqual(W.watchEpisode({ mark: Infinity, latestAired: 13, next: null, live: null }), { episode: 13, status: "aired" });
});

test("who may watch along what: one you've seen or your next, once it's aired (the next to air is 'soon')", () => {
  const at = { mark: 4, latestAired: 6, next: 7, live: 6 };
  assert.deepEqual(W.mayWatch(5, at), { ok: true, status: "aired" });
  assert.deepEqual(W.mayWatch(2, at), { ok: true, status: "aired" }, "one you've seen, again");
  const ahead = W.mayWatch(6, at);
  assert.equal(ahead.ok, false);
  assert.equal(ahead.status, 403, "past your next one: nothing about it leaves the server");
  assert.match(ahead.error, /Episode 5/);
  assert.deepEqual(W.mayWatch(7, { mark: 6, latestAired: 6, next: 7, live: null }), { ok: true, status: "soon" });
  assert.equal(W.mayWatch(8, { mark: 7, latestAired: 6, next: 7, live: null }).status, 409, "no air time yet");
  assert.deepEqual(W.mayWatch(6, { ...at, mark: Infinity }), { ok: true, status: "live" });
});

test("the couch's reactions: 30 s behind your clock, never past what's aired, nothing before it airs", () => {
  assert.equal(W.LATE_MS, 30_000);
  assert.equal(W.othersThrough(600_000, 3_600_000), 570_000);
  assert.equal(W.othersThrough(20_000, 3_600_000), -1, "under 30 s in: nothing yet");
  assert.equal(W.othersThrough(30_000, 3_600_000), 0);
  // A clock ahead of the airing (live, or a clock gone wrong) is held to what's aired so far.
  assert.equal(W.othersThrough(900_000, 120_000), 90_000);
  assert.equal(W.othersThrough(600_000, null), -1, "not aired");
  assert.equal(W.othersThrough(600_000, -5), -1);
  assert.equal(W.othersThrough(NaN, 3_600_000), -1);
});

test("the clock: runs, stops, moves by and to, never below zero", () => {
  let c = { at: 0, since: null };
  assert.equal(W.clockAt(c, 1000), 0, "stopped stands still");
  c = W.runClock(c, 1000);
  assert.equal(W.clockAt(c, 61_000), 60_000);
  assert.deepEqual(W.runClock(c, 5000), c, "running already");
  c = W.stopClock(c, 61_000);
  assert.deepEqual(c, { at: 60_000, since: null });
  assert.equal(W.clockAt(c, 999_999), 60_000);
  c = W.moveClock(c, 70_000, { byMs: -10_000 });
  assert.deepEqual(c, { at: 50_000, since: null }, "moved while paused stays paused");
  c = W.moveClock(W.runClock(c, 100_000), 105_000, { byMs: 10_000 });
  assert.deepEqual(c, { at: 65_000, since: 105_000 }, "moved while running runs on from there");
  assert.equal(W.moveClock(c, 105_000, { byMs: -999_999 }).at, 0);
  assert.equal(W.moveClock(c, 105_000, { toMs: 1_390_000 }).at, 1_390_000);
});

test("runtimes as people read them, and back", () => {
  assert.equal(W.runtimeText(0), "0:00");
  assert.equal(W.runtimeText(754_900), "12:34");
  assert.equal(W.runtimeText(3_723_000), "1:02:03");
  assert.equal(W.parseRuntime("23:10"), 1_390_000);
  assert.equal(W.parseRuntime(" 12 "), 720_000, "minutes alone");
  assert.equal(W.parseRuntime("1:02:03"), 3_723_000);
  assert.equal(W.parseRuntime("12:75"), null);
  assert.equal(W.parseRuntime("abc"), null);
  assert.equal(W.parseRuntime("999:00"), null, "past six hours");
});

test("a time typed on a number pad: its colons go in by themselves, and it reads back as what was meant", () => {
  const as = (most, ...ds) => ds.map((d) => W.typedTime(d, most));
  assert.deepEqual(as(6, "", "3", "30", "300", "3000", "10215", "123456"), ["", "3", "30", "3:00", "30:00", "1:02:15", "12:34:56"]);
  // A digit at a time, over what the box already made of the ones before; and one taken off the end.
  let v = "";
  for (const d of "10655") v = W.typedTime(v + d);
  assert.equal(v, "1:06:55");
  assert.equal(W.typedTime(v.slice(0, -1)), "10:65");
  assert.equal(W.parseRuntime("10:65"), null, "no such time: it can't be set");
  assert.equal(W.parseRuntime(W.typedTime("3000")), 30 * 60_000);
  assert.deepEqual(as(4, "1114", "11145", "045"), ["11:14", "11:14", "0:45"], "a game's clock has four digits");
  assert.equal(W.typedTime("1:06:00"), "1:06:00", "pasted with them, it's the same");
});

test("what a reaction may carry: KLIPY's own pictures (GIPHY's, sent before) only, a tidy comment", () => {
  const gif = { id: "xT0xeJpnrWC4XWblEk", url: "https://media4.giphy.com/media/xT0xeJpnrWC4XWblEk/200w.webp?cid=1&rid=200w.webp", w: 200, h: 113, title: "  slow   clap " };
  assert.deepEqual(W.cleanGif(gif), { ...gif, title: "slow clap" });
  assert.ok(W.gifUrl("https://i.giphy.com/x.gif"));
  assert.ok(W.gifUrl("https://static.klipy.com/ii/x.gif"));
  assert.equal(W.gifUrl("https://klipy.com.evil.example/x.gif"), false);
  assert.equal(W.cleanGif({ ...gif, url: "http://media4.giphy.com/x.gif" }), null, "https only");
  assert.equal(W.cleanGif({ ...gif, url: "https://evil.example/giphy.com.gif" }), null, "another host");
  assert.equal(W.cleanGif({ ...gif, url: "https://media.giphy.com.evil.example/x.gif" }), null);
  assert.equal(W.cleanGif({ ...gif, id: "../x" }), null);
  assert.equal(W.cleanGif({ ...gif, w: 0 }), null);
  assert.equal(W.cleanGif(null), null);
  assert.equal(W.cleanText("  that   cold open  "), "that cold open");
  assert.equal(W.cleanText("   "), null);
  assert.equal(W.cleanText(5), null);
});

// ---------- who's on now (step 13 part 2) ----------

test("a start by mistake: a minute to take it back, and any time after while nothing about the episode has reached them", () => {
  const S = require("../src/lib/game/state-logic.js");
  const at = Date.parse("2026-01-08T01:00:00Z");
  const locked = () => ({ players: [{ id: "a" }], episodes: [{ id: "e8", number: 8, lockedIn: { a: new Date(at).toISOString() } }] });
  const taken = (o, later) => S.GhostLogic.unlockIn(locked(), "a", 8, at + later, W.undoLockFor({ episode: 8, ...o }));
  assert.equal(taken({ mark: 7, unseen: false }, 30_000), true);
  assert.equal(taken({ mark: 7, unseen: false }, 61_000), false, "something's been shown: only the mis-tap's minute");
  assert.equal(taken({ mark: 7, unseen: true }, 40 * 60_000), true);
  assert.equal(taken({ mark: 7, unseen: true }, 3 * 24 * 3600_000), true);
  assert.equal(taken({ mark: 8, unseen: true }, 61_000), false, "its results are theirs by now, whatever the phone says");
  assert.equal(taken({ mark: null, unseen: true }, 61_000), false, "somebody who sees results as they come");
});

test("someone else's clock: where it's got to since it was read, and how far from yours", () => {
  assert.equal(W.watcherAt({ at: 60_000, running: true }, 4_000), 64_000);
  assert.equal(W.watcherAt({ at: 60_000, running: false }, 4_000), 60_000, "paused: it stays");
  assert.equal(W.watcherAt({ at: 60_000, running: true }, -500), 60_000, "never backwards");
  assert.equal(W.offsetText(40_000), "40s ahead");
  assert.equal(W.offsetText(-80_000), "1:20 behind");
  assert.equal(W.offsetText(2_400), "with you");
  assert.equal(W.offsetText(-3_000), "with you");
  assert.equal(W.offsetText(3_600_000), "1:00:00 ahead");
  assert.equal(W.nowLine(["riley"]), "riley is watching now");
  assert.equal(W.nowLine(["riley", "sam"]), "riley and sam are watching now");
  assert.equal(W.nowLine([]), "");
});

test("watching it live: the clock's the airing's own, less how far behind theirs runs", () => {
  const tenMin = 10 * 60_000;
  assert.equal(W.liveAt(tenMin), tenMin);
  assert.equal(W.liveAt(tenMin, 40_000), tenMin - 40_000);
  assert.equal(W.liveAt(10_000, 40_000), 0);
  assert.equal(W.liveAt(null), null, "not aired yet");
  assert.equal(W.liveAt(-1), null);
});

test("a clock at its own pace: run, stopped, moved and started again, it keeps it", () => {
  const c = W.paceClock({ at: 60_000, since: 1000 }, 1000, 60 / 71);
  assert.equal(W.clockAt(c, 72_000), 120_000, "71 seconds of the night, a minute of theirs");
  assert.deepEqual(W.stopClock(c, 72_000), { at: 120_000, since: null, pace: 60 / 71 });
  assert.equal(W.clockAt(W.runClock(W.stopClock(c, 72_000), 100_000), 171_000), 180_000);
  assert.equal(W.clockAt(W.moveClock(c, 72_000, { byMs: -30_000 }), 143_000), 150_000);
  assert.deepEqual(W.paceClock(c, 72_000, 1), { at: 120_000, since: 72_000 }, "and back to one, nothing's kept of it");
  assert.equal(W.watcherAt({ at: 60_000, running: true, pace: 60 / 71 }, 71_000), 120_000, "a friend's too");
});

test("Live TV paused: behind by the pause, held while it lasts, caught up by moving on", () => {
  const paused = { ms: 0, since: 1000 };
  assert.equal(W.lagAt(W.NO_LAG, 5000), 0);
  assert.equal(W.lagAt(paused, 61_000), 60_000);
  assert.equal(61_000 - W.lagAt(paused, 61_000), 5_000 - W.lagAt(paused, 5_000), "your moment stands still");
  assert.deepEqual(W.moveLag({ ms: 60_000, since: null }, 0, 20_000), { ms: 40_000, since: null });
  assert.deepEqual(W.moveLag({ ms: 60_000, since: null }, 0, 90_000), { ms: 0, since: null }, "never past live");
  assert.deepEqual(W.moveLag(W.NO_LAG, 0, -30_000), { ms: 30_000, since: null });
});

test("a copy without the ads: further into the airing than its clock, held back so it's never ahead", () => {
  const MIN = 60_000;
  const slot = 90 * MIN;
  assert.equal(W.guessCopyMs(slot), 70 * MIN);
  assert.equal(W.guessCopyMs(60 * MIN), 47 * MIN);
  const at = (m, copy = 70 * MIN, s = slot) => Math.round(W.broadcastAt(m * MIN, s, copy) / MIN);
  assert.deepEqual([0, 10, 20, 40, 55, 70].map((m) => at(m)), [0, 10, 20, 46, 65, 85]);
  assert.equal(at(40, null), 40, "with the ads: your clock is the airing's");
  assert.equal(at(40, 90 * MIN), 40, "as long as the slot: there were none");
  assert.equal(at(40, 100 * MIN), 40, "longer than the slot: never behind your own clock");
  assert.equal(at(40, 20 * MIN), 40, "a slip of a length says nothing");
  assert.ok(W.copyTooShort(50 * MIN, slot) && !W.copyTooShort(60 * MIN, slot));
  assert.equal(at(80, 94 * MIN, 120 * MIN), 96, "a longer slot holds six and a half back");
  // A length that's known: what's left of it says how much has to have gone by, so as it ends they're all but where the airing was.
  assert.deepEqual([20, 40, 55, 63, 66, 69].map((m) => at(m, 69 * MIN)), [20, 46, 66, 76, 83, 88]);
  // There and back: a comment let in at a moment is placed at that moment or before it, and time only goes forward.
  for (const copy of [70 * MIN, 69 * MIN, 66 * MIN + 12_345]) {
    let was = -1;
    for (let m = 0; m <= 75; m += 0.25) {
      const b = W.broadcastAt(m * MIN, slot, copy);
      assert.ok(b >= was && b >= m * MIN, `never back at ${m}`);
      const c = W.copyAt(b, slot, copy);
      assert.ok(c <= m * MIN + 2 && c >= m * MIN - 2, `back to ${m} of ${copy / MIN}: ${c / MIN}`);
      was = b;
    }
  }
});

test("how a night ends: somebody's out, a last short break, the goodbyes. The crowd names who it is after they've seen it, and never before", () => {
  const MIN = 60_000;
  // Two of Survivor's, timed by hand against their threads: how long it is without its ads, when the deciding vote's read on it, and when the thread first says who (into the airing).
  for (const [long, vote, said] of [[64 + 35 / 60, 62.5, 86.25], [64 + 43 / 60, 62.65, 87]]) {
    const first = (copy) => Array.from({ length: Math.floor(long * 60) }, (_, s) => s / 60).find((m) => W.broadcastAt(m * MIN, 90 * MIN, copy * MIN) / MIN - 1 >= said);
    const after = first(64) - vote;
    assert.ok(after > 0.5 && after < 1.5, `${after * 60} s after it's read`);
    assert.ok(first(65) > vote && first(63) > vote - 0.1, "a minute out either way, and it still isn't there before it");
  }
  // And any last break there's been, of a length typed in whole minutes.
  for (const gone of [1.2, 2, 3, 3.6]) for (const some of [0, 0.5, 0.9]) {
    const long = 64 + some, vote = long - 2.07, said = vote + (90 - long - gone) + 0.25;
    assert.ok(W.broadcastAt(vote * MIN, 90 * MIN, 64 * MIN) / MIN - 1 < said, `a break of ${gone}, ${long} long`);
  }
});

test("how long it is on their own clock: what they've said, the TV's till then, and never a slip", () => {
  const min = (m) => m * 60_000;
  assert.equal(W.lengthOn(min(90), null), min(90));
  assert.equal(W.lengthOn(min(90), min(66)), min(66));
  assert.equal(W.lengthOn(min(67), min(66)), min(66), "a minute off the TV's is still theirs");
  assert.equal(W.lengthOn(min(67), min(72)), min(72), "longer than it was listed");
  assert.equal(W.lengthOn(min(90), min(20)), min(90), "too short to be it");
});

test("past the end of their own copy, everything timed to the end of the airing has reached them", () => {
  const min = (m) => m * 60_000;
  assert.equal(W.placeAt(min(42), min(43), min(60)), min(42), "till then their clock's their place");
  assert.equal(W.placeAt(min(43), min(43), min(60)), min(60), "43 minutes with no ads in it: the hour's end");
  assert.equal(W.placeAt(min(45), min(43), min(60)), min(62), "and it goes on from there, so what's said after comes too");
  assert.equal(W.placeAt(min(61), min(60), min(60)), min(61));
  assert.equal(W.placeAt(min(70), min(70), min(67)), min(70), "longer than it was listed: its own end");
});

test("which channels had ads: known, known not to, and not known (nothing guessed)", () => {
  for (const n of ["10", "Network 10", "CBS", "NBC", "ABC", "Peacock Channel", "Bravo", "ITV1", "Nine Network"]) assert.equal(W.airedWithAds(n), true, n);
  for (const n of ["BBC One", "Netflix", "Paramount+", "Disney+", "HBO", "PBS", "Peacock", "ABC TV", "Prime Video", "BBC iPlayer"]) assert.equal(W.airedWithAds(n), false, n);
  for (const n of [null, undefined, "", " "]) assert.equal(W.airedWithAds(n), null);
});

test("watching together: what the last change says, for everyone in it", () => {
  assert.equal(W.changeLine({ what: "pause", by: "riley", mine: false, at: 0 }), "riley paused for everyone");
  assert.equal(W.changeLine({ what: "pause", by: "riley", mine: true, at: 0 }), "You paused for everyone");
  assert.equal(W.changeLine({ what: "start", by: "sam", mine: false, at: 0 }), "sam started it for everyone");
  assert.equal(W.changeLine({ what: "resume", by: "jordan", mine: false, at: 0 }), "jordan resumed it for everyone");
  assert.equal(W.changeLine({ what: "ad", by: "alex", mine: false, at: 0 }), "alex started an ad break for everyone");
  assert.equal(W.changeLine({ what: "show", by: "alex", mine: false, at: 0 }), "alex ended the ad break for everyone");
  assert.equal(W.changeLine({ what: "move", by: "riley", mine: false, at: 750_000 }), "riley moved everyone to 12:30");
  assert.equal(W.changeLine({ what: "pause", by: null, mine: false, at: 0 }), "It stopped when everyone left", "the last one out stopped it");
  assert.deepEqual(W.TOGETHER_CHANGES, ["start", "pause", "resume", "ad", "show", "move"]);
});

test("watching together: the session's clock becomes yours, unless yours is within a beat of it", () => {
  const now = 1_000_000;
  assert.deepEqual(W.adoptClock(null, { at: 90_000, running: false, startsInMs: 0 }, now), { at: 90_000, since: null }, "stopped: where it stopped");
  assert.deepEqual(W.adoptClock(null, { at: 0, running: true, startsInMs: 4_000 }, now), { at: 0, since: now + 4_000 }, "a 3, 2, 1: it starts when it ends");
  assert.equal(W.clockAt(W.adoptClock(null, { at: 0, running: true, startsInMs: 4_000 }, now), now + 2_000), 0, "and holds at 0:00 until then");
  const mine = { at: 60_000, since: now - 30_000 };
  assert.equal(W.adoptClock(mine, { at: 91_000, running: true, startsInMs: 0 }, now), mine, "running within a second and a half of it: yours stays (no nudge for nothing)");
  assert.deepEqual(W.adoptClock(mine, { at: 95_000, running: true, startsInMs: 0 }, now), { at: 95_000, since: now }, "further apart: the session's");
  assert.deepEqual(W.adoptClock({ at: 60_000, since: null }, { at: 61_000, running: true, startsInMs: 0 }, now), { at: 61_000, since: now }, "paused here, running there: running");
  assert.ok(W.COUNTDOWN_MS >= 3_000 && W.START_EARLY_MS === 15 * 60_000, "a countdown long enough to see; a shared start opens 15 minutes early");
  assert.ok(W.TOGETHER_POLL_MS <= 5_000 && W.TOGETHER_SLOW_MS > W.TOGETHER_POLL_MS && W.TOGETHER_STOP_AFTER_MS > W.TOGETHER_SLOW_AFTER_MS, "it asks often, then slower, then not at all");
});

test("a watch along you left is over once you've said you've seen its episode, its clock running or not; never one put on again", () => {
  const running = { at: 90_000, since: 1 };
  const paused = { at: 90_000, since: null };
  const mine = (seenThrough, keepUp = "off") => ({ seenThrough, keepUp });
  // The user, 2026-12-22: Ep 5's started and left, its clock running, then the show set to Ep 7.
  assert.equal(W.seenSince({ episode: 5, clock: running, again: false }, mine(7)), true);
  assert.equal(W.seenSince({ episode: 5, clock: paused, again: false }, mine(5)), true);
  assert.equal(W.seenSince({ episode: 5, clock: running, again: false }, mine(4)), false, "still to see");
  assert.equal(W.seenSince({ episode: 5, clock: running, again: true }, mine(7)), false, "put on again");
  assert.equal(W.seenSince({ episode: 5, clock: running, again: false }, mine(5, "auto")), false, "the mark moved as it aired");
  assert.equal(W.seenSince({ episode: 5, clock: running, again: false }, mine(null)), false, "results as they come: no mark to pass");
  assert.equal(W.seenSince({ episode: 5, clock: paused, again: false }, undefined), false, "not one of yours, or not read yet");
  // Kept by an older version: a running one is taken for someone watching.
  assert.equal(W.seenSince({ episode: 5, clock: running }, mine(7)), false);
  assert.equal(W.seenSince({ episode: 5, clock: paused }, mine(7)), true);
});
