/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// A game's clock put where their television is (src/lib/sports/tv-game.ts), on whole recorded games: the button goes to the start of the next thing and shows nothing of it, Too soon? goes back,
// what's typed is the earliest it could be, a copy with no ads passes the breaks by itself, and a stopped clock keeps what it was told. scripts/dev-test/watch-lab-game.js has the words on the button.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "../src") } });
const G = jiti("../src/lib/sports/tv-game.ts");
const C = jiti("../src/lib/sports/clock.ts");
const { sportOf } = jiti("../src/lib/sports/index.ts");

const DIR = path.join(__dirname, "fixtures/espn");
const GAMES = [["nfl", "football/nfl", 4], ["nba", "basketball/nba", 4], ["nhl", "hockey/nhl", 3], ["mlb", "baseball/mlb", 9]].map(([x, league, reg]) => {
  const file = fs.readdirSync(DIR).find((f) => new RegExp(`^${x}-\\d+\\.json$`).test(f));
  const plays = sportOf(league).timeline(JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8"))).filter((p) => !p.final && p.at);
  return { k: G.kindOf(league, reg), plays, t: plays.map((p) => C.playMoment(p)) };
});
const SEC = 1000;

test("the button: to the start of what's next, never showing it, and never leaving one out", () => {
  for (const { k, plays, t } of GAMES)
    for (let m = t[0] - 60 * SEC; m < t.at(-1); m += 37 * SEC) {
      const p = G.onTo(k, plays, m), i = t.findLastIndex((x) => x <= m);
      if (!p) continue;
      assert.ok(p.to > m && p.at < p.to, `${k}: the next one's still to be played`);
      assert.ok(p.to - p.at <= 15 * SEC);
      const a = G.atOf(k, plays, p.at, p.to);
      assert.equal(t[a.go], p.to);
      // Tapped again at once it's the one after, and in between it's shown nothing of the one it was at the start of.
      const q = G.onTo(k, plays, p.at, p.to);
      if (q) assert.ok(q.to > p.to && q.at >= p.to - 15 * SEC);
      assert.ok(G.atOf(k, plays, p.at, p.to).i >= i);
    }
});

test("after a long wait, one tap is past it", () => {
  for (const { k, plays, t } of GAMES)
    for (let i = 0; i + 1 < t.length; i++) if (t[i + 1] - t[i] >= G.WAIT * SEC) {
      const p = G.onTo(k, plays, t[i] + 10 * SEC);
      if (p) assert.ok(p.at >= t[i + 1] - 15 * SEC, `${k}: play ${i}`);
    }
});

test("Too soon?: back to the start of a play before, and far enough to be worth it", () => {
  for (const { k, plays, t } of GAMES)
    for (let m = t[0] + 300 * SEC; m < t.at(-1); m += 41 * SEC) {
      const p = G.backTo(k, plays, m);
      assert.ok(p.at <= m - 20 * SEC, k);
      const q = G.backTo(k, plays, p.at, p.to);
      assert.ok(q.at <= p.at - 20 * SEC, k);
    }
});

test("their television's clock: the earliest it could be, between two plays as far as the clock is, and nothing for what hasn't been played", () => {
  const f = GAMES[0], secs = (c) => c.split(":").map(Number).reduce((a, b) => a * 60 + b, 0);
  for (const p of f.plays.filter((x) => x.clock)) {
    const at = G.putClock("football", f.plays, p.period, p.clock, true), first = f.plays.find((x) => x.period === p.period && x.clock && secs(x.clock) === secs(p.clock));
    assert.ok(at.at <= C.playMoment(first), "never past the first play at that clock");
  }
  assert.equal(G.putClock("football", f.plays.filter((p) => p.period < 3), 4, "10:00", true), null);
  const b = GAMES[3], top3 = G.putInning(b.plays, { inning: 3, half: "top", outs: 0 });
  assert.equal(G.tvSays("baseball", b.plays[G.atOf("baseball", b.plays, top3.at, top3.to).go]), "Top 3rd");
  assert.equal(G.putInning(b.plays.filter((p) => p.period < 4), { inning: 6, half: "top", outs: 0 }), null);
});

test("never told for an hour: the sheet opens near where somebody who skips every break is, and told again it starts from there", () => {
  for (const { k, plays, t } of GAMES) {
    const told = { at: t[2], to: null };
    // Half way in, every long wait taking them half a minute.
    const half = Math.floor(t.length / 2);
    let gone = 0;
    for (let i = 3; i <= half; i++) gone += Math.min(t[i] - t[i - 1], t[i] - t[i - 1] >= G.WAIT * SEC ? 30 * SEC : Infinity);
    const at = G.likelyAt(k, plays, t[2] + gone, told);
    assert.ok(Math.abs(t[at] - t[half]) < 60 * SEC, `${k}: ${(t[at] - t[half]) / SEC} s out`);
  }
});

test("none in it: it runs as their television does, and passes each break by itself, to just short of what's next", () => {
  for (const { k, plays, t } of GAMES) {
    const end = G.withNone(k, plays, t[0], 10 * 3_600_000);
    assert.ok(end > t.at(-1));
    let was = t[0];
    for (let gone = 0; gone < 1_500_000; gone += SEC) {
      const m = G.withNone(k, plays, t[0], gone);
      assert.ok(m >= was && m >= t[0] + gone);
      // A second at a time it's the same as all at once.
      assert.ok(Math.abs(G.withNone(k, plays, was, SEC) - m) <= (gone ? 0 : SEC), `${k} at ${gone / SEC}`);
      if (m - was > SEC) assert.ok(t.some((x) => x > m && x - m <= 15 * SEC), "it stops short of the next");
      was = m;
    }
  }
});

test("a stopped clock keeps what it was told, and what they're watching", () => {
  const w = 1_800_000_000_000, p = { at: w - 3_600_000, to: w - 3_590_000 };
  const c = G.putClockAt({ mode: "synced", at: 0, wall: 0, running: true, copy: "rec" }, p, w);
  assert.deepEqual(C.resume(C.pause(c, w + 4000), w + 90_000), { mode: "synced", at: p.at + 4000, wall: w + 90_000, running: true, copy: "rec", to: p.to, told: p });
  // Live television stopped is still live television, that far behind.
  assert.equal(C.resume(C.pause(C.live(), w), w + 60_000).copy, "live");
  assert.equal(C.nudge(c, w, -30_000).to, undefined);
});

test("left running with nobody there: stopped where they left it, and how it's asked", () => {
  const T = Date.parse("2026-12-27T22:00:00Z"), MIN = 60 * SEC, was = C.startAt(T - 90 * MIN, T - 10 * MIN);
  // Their own clock: on with it under two minutes, the talk waiting under twenty, and covered after that; stopped where it was as they left.
  assert.equal(C.leftSince(was, T - MIN, T), null);
  const gone = C.leftSince(was, T - 5 * MIN, T);
  assert.equal(gone.stand.is, "gone");
  assert.equal(C.momentOf(gone.clock, T), T - 85 * MIN);
  assert.equal(gone.stand.ran, was);
  const older = C.startAt(T - 90 * MIN, T - 40 * MIN), away = C.leftSince(older, T - 30 * MIN, T);
  assert.equal(away.stand.is, "away");
  assert.equal(C.momentOf(away.clock, T + 60 * MIN), T - 80 * MIN);
  // Started since: it's only been running since.
  assert.equal(C.leftSince(was, T - 60 * MIN, T).stand.is, "gone");
  // Live, under twenty minutes goes on, and after that it's covered too, stopped at the minute they left.
  assert.equal(C.leftSince(C.live(), T - 15 * MIN, T), null);
  const slept = C.leftSince(C.live(), T - 25 * MIN, T);
  assert.deepEqual([slept.stand.is, C.momentOf(slept.clock, T), slept.clock.copy], ["away", T - 25 * MIN, "live"]);
  // A stopped one is where they stopped, however long ago.
  assert.equal(C.leftSince(C.pause(was, T - 9 * MIN), T - 8 * 60 * MIN, T), null);
});

// (The screens' words for it: src/new/sports/tv-corner.ts.)
const T = jiti("../src/new/sports/tv-corner.ts");
test("what the corner of their television says, put back in, is never ahead of them by more than the clock can't tell", () => {
  GAMES.forEach(({ k, plays, t }, n) => {
    const [league, reg] = [["football/nfl", 4], ["basketball/nba", 4], ["hockey/nhl", 3], ["baseball/mlb", 9]][n];
    let put = 0;
    for (let m = t[0] + SEC; m < t.at(-1); m += 97 * SEC) {
      const b = T.boardAt(k, league, plays, reg, m), at = T.boardPut(k, league, plays, b)?.at;
      // (A shootout has no clock to put in.)
      if (at === undefined) continue;
      put++;
      const early = t.filter((x) => x > m && x <= at);
      assert.ok(!early.length || at - m <= 12 * SEC, `${league} ${JSON.stringify(b)}: ${(at - m) / SEC} s ahead`);
      if (plays[t.findLastIndex((x) => x <= m)].period < reg) assert.equal(b.parts.length, reg, "overtime's never offered before it");
    }
    assert.ok(put > 60, `${league}: ${put}`);
  });
  // A part's start is where its clock starts.
  const [nfl, , nhl] = GAMES;
  assert.equal(T.startsWith("football/nfl", nfl.plays, 3), "15:00");
  assert.equal(T.startsWith("hockey/nhl", nhl.plays, 2), "20:00");
  assert.equal(T.cornerOf("hockey", "hockey/nhl", { period: 2, clock: "13:44" }), "P2 6:16");
  assert.equal(T.cornerOf("halves", "basketball/mens-college-basketball", { period: 2, clock: "8:00" }), "H2 8:00");
});
