// Lane 6 part 8 (docs/design-round/l6-p6-s3-shape.md's live state): a Season league's week while it's played. The page's state line
// says who leads and how many of yours are still to play once the week is counted for you (GameView.weekLive), and, while it's
// held for you (the shield, your own pace), only that it's under way (GameView.weekBegun): never a score. Run: node --test tests/sports-week-live.test.js
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { thisWeek } = jiti("../src/new/show/this-week.ts");

const row = (playerId, name, you) => ({ playerId, userId: null, name, you, rank: you ? "1" : "2", place: you ? 1 : 2, total: 0, points: 0, weeks: [], team: [], record: { wins: 8, losses: 1, ties: 0, for: 0, against: 0, seed: null, alive: true, champion: false } });

function game(o = {}) {
  const you = row("a", "Tinkerer", true), them = row("b", "Forgetter", false);
  return {
    you,
    table: [you, them],
    players: 2,
    solo: null,
    from: 1,
    to: 17,
    through: 9,
    over: false,
    drafting: false,
    catchUp: null,
    revealFirst: null,
    pace: null,
    plays: { kind: "result", rows: {} },
    matchups: { next: { episode: 10, opponent: "b", round: null, stand: null }, last: null, playoffs: null, record: you.record },
    lineup: { episode: 10, starters: ["x", "y", "z"], slots: 3, set: true, games: { x: { vs: null, at: "2026-12-20T18:00:00Z", locked: true, bye: false }, y: { vs: null, at: "2026-12-20T18:00:00Z", locked: true, bye: false }, z: { vs: null, at: "2026-12-22T01:15:00Z", locked: false, bye: false } } },
    weekLive: null,
    weekBegun: null,
    cast: [],
    ...o,
  };
}
const ctx = { words: { episode: "Week", ep: "Wk" }, next: { number: 10, when: null }, move: { kind: "lineup", due: false }, seen: 9, locked: null, reveal: null, aired: 9, sport: true };
const players = (z) => ({ x: { state: "final", at: null, points: 20 }, y: { state: "final", at: null, points: 10 }, z, p: { state: "final", at: null, points: 12 } });

test("a week counted as it's played: who leads, by how much, and how many of yours are still to play", () => {
  // A lineup that needs you says why on its strip, and never "You're set" over it (lane 6 part 58).
  assert.match(thisWeek(game({}), ctx).state, /^You're set/);
  const due = thisWeek(game({ lineupDue: { episode: 10, needs: [{ kind: "out", id: "out-x", castawayId: "x", name: "Kareem Hunt", code: "O", lock: 1 }] } }), ctx);
  assert.deepEqual([due.state, due.tone], ["", "due"]);
  const w = thisWeek(game({ weekLive: { episode: 10, you: 30, them: 12, players: players({ state: "pre", at: "2026-12-22T01:15:00Z", points: null }) } }), ctx);
  // Lane 6 part 9: they've all played and 18 is more than one man of yours could lose: clinched.
  assert.equal(w.state, "You've clinched it · up 18.0 · 1 of yours to come");
  assert.equal(w.tone, "live");
  assert.deepEqual(w.score, { you: "30", them: "12", early: true });
});

test("behind, level, and a starter whose game is on is on now, not to come", () => {
  const live = { state: "live", at: "2026-12-22T01:15:00Z", points: 4 };
  assert.equal(thisWeek(game({ weekLive: { episode: 10, you: 34, them: 40, players: players(live) } }), ctx).state, "Forgetter leads by 6.0 · you need 6.1 more · 1 of yours on now");
  assert.equal(thisWeek(game({ weekLive: { episode: 10, you: 34, them: 34, players: players(live) } }), ctx).state, "Level · you need 0.1 more · 1 of yours on now");
});

test("every starter's game over before the week's final: the score so far, final once the box scores are in", () => {
  const w = thisWeek(game({ weekLive: { episode: 10, you: 36.5, them: 12, players: players({ state: "final", at: null, points: 6.5 }) } }), ctx);
  assert.equal(w.state, "You're up 36.5 to 12.0 · final once the box scores are in");
});

test("a starter named in the line is the roster's last name where the read carries it (lane 6 part 56)", () => {
  const live = { state: "live", at: "2026-12-22T01:15:00Z", points: 4 };
  const cast = [{ id: "z", name: "J. Michael Sturdivant", photo: null, tribe: null, last: "Sturdivant" }];
  assert.match(thisWeek(game({ cast, weekLive: { episode: 10, you: 34, them: 40, players: players(live) } }), ctx).state, /· Sturdivant on now$/);
  // Without it, everything after the first name, as before.
  assert.match(thisWeek(game({ cast: [{ ...cast[0], last: undefined }], weekLive: { episode: 10, you: 34, them: 40, players: players(live) } }), ctx).state, /· Michael Sturdivant on now$/);
});

test("held for you: under way, how many still to kick off, never a score", () => {
  const w = thisWeek(game({ weekBegun: { episode: 10, events: ["e1"] } }), ctx);
  assert.equal(w.state, "Under way · 1 of your 3 still to play · Wk 10's scores hidden");
  assert.equal(w.score, null);
  const all = game({ weekBegun: { episode: 10, events: ["e1", "e2"] } });
  all.lineup.games.z.locked = true;
  assert.equal(thisWeek(all, ctx).state, "Under way · Wk 10's scores hidden");
});

test("the stamp carries a week in progress's game states, and takes them off with the rest", () => {
  const S = require("../src/lib/game/state-logic.js");
  const s = { castaways: [{ id: "c1" }], episodes: [{ number: 10 }, { number: 11 }] };
  S.StatsLogic.stamp(s, { lines: { 10: { c1: { PYDS: 100 } } }, early: [10], states: { 10: { e1: "final", e2: "in", e3: "pre" } } });
  assert.deepEqual(s.episodes[0].statGameStates, { e1: "final", e2: "in", e3: "pre" });
  assert.equal(s.episodes[1].statGameStates, undefined);
  assert.ok(S.StatsLogic.stampedKeys().includes("statGameStates"));
  S.StatsLogic.unstamp(s);
  assert.equal(s.episodes[0].statGameStates, undefined);
});

test("their side all played while yours plays on: said", () => {
  const w = thisWeek(game({ cast: [{ id: "z", name: "Josh Jacobs" }], weekLive: { episode: 10, you: 34, them: 12, players: players({ state: "live", at: null, points: 4 }) } }), ctx);
  assert.equal(w.state, "You've clinched it · up 22.0 · Jacobs on now");
});

test("a lead a bad game could still take, and a side all played with the other still on", () => {
  const close = thisWeek(game({ weekLive: { episode: 10, you: 30, them: 22, players: players({ state: "live", at: null, points: 0 }) } }), ctx);
  assert.equal(close.state, "You lead by 8.0 · 1 of yours on now · Forgetter's all played");
  const theirsOn = { x: { state: "final", at: null, points: 20 }, y: { state: "final", at: null, points: 10 }, z: { state: "final", at: null, points: 0 }, p: { state: "live", at: null, points: 22 } };
  assert.equal(thisWeek(game({ weekLive: { episode: 10, you: 30, them: 22, players: theirsOn } }), ctx).state, "You lead by 8.0 · you're all played · Forgetter needs 8.1 more");
  assert.equal(thisWeek(game({ weekLive: { episode: 10, you: 30, them: 52, players: { ...theirsOn, p: { state: "live", at: null, points: 52 } } } }), ctx).state, "Forgetter has clinched it · down 22.0 · you're all played");
});

test("starters kept secret till the lock: each of theirs shows at his own kickoff, the rest by count (lane 6 part 9)", () => {
  const { lockedMatchup } = jiti("../src/lib/game/week-view.ts");
  const now = Date.parse("2026-12-20T20:00:00Z");
  const view = {
    settings: { hideStartersUntilLock: true },
    castaways: [{ id: "c1" }, { id: "c2" }, { id: "c3" }],
    episodes: [{
      id: "e10", number: 10, airsAt: "2026-12-22T01:15:00Z",
      gameStarts: { g1: { at: "2026-12-20T18:00:00Z", until: "2026-12-21T05:00:00Z" }, g2: { at: "2026-12-22T01:15:00Z", until: "2026-12-22T05:00:00Z" } },
      holdingGames: { c1: ["g1"], c2: ["g2"], c3: ["g1"] },
      lineups: { a: ["c3"], b: ["c1", "c2"] },
    }],
  };
  const lm = lockedMatchup(view, "a", { episode: 10, opponent: "b" }, now);
  assert.deepEqual(lm.theirs, ["c1"]);
  assert.equal(lm.hidden, 1);
  assert.equal(lm.open, true);
  // Before any of theirs has kicked off: nothing of theirs.
  assert.equal(lockedMatchup(view, "a", { episode: 10, opponent: "b" }, Date.parse("2026-12-20T12:00:00Z")), null);
});

test("a game of yours begun but still held for you is hidden, not on now (lane 6 part 9's check)", () => {
  const w = thisWeek(game({ cast: [{ id: "z", name: "Broncos D/ST" }], weekLive: { episode: 10, you: 30, them: 12, players: players({ state: "held", at: null, points: null }) } }), ctx);
  assert.equal(w.state, "You've clinched it · up 18.0 · Broncos D/ST hidden");
});

test("a one-game game's plate names its own game, never the season's next (lane 6 part 36: IND @ LAC, not the Lakers on Monday)", () => {
  // The Pacers' season: game 28 at the Clippers (the draft's one game, played), game 29 at the Lakers next. Two teams of one city.
  const names = { 28: { long: "Pacers at Clippers", short: "Pacers at Clippers", tag: "IND @ LAC", col: "@LAC" }, 29: { long: "Pacers at Lakers", short: "Pacers at Lakers", tag: "IND @ LAL", col: "@LAL" } };
  const g = game({ from: 28, to: 28, through: 28, matchups: null, lineup: null, players: 2, plays: { kind: "points", rows: {} } });
  const w = thisWeek(g, { ...ctx, words: { episode: "Game", ep: "G", names }, next: { number: 29, when: "Mon 10:00 PM" }, aired: 28, seen: 28 });
  assert.equal(w.label, "IND @ LAC");
  // Before it's played the plate names it and its time, as ever.
  const before = thisWeek({ ...g, through: 27 }, { ...ctx, words: { episode: "Game", ep: "G", names }, next: { number: 28, when: "Sun 10:00 PM" }, aired: 27, seen: 27 });
  assert.match(before.label, /^IND @ LAC · /);
});
