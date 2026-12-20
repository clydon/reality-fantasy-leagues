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
  const w = thisWeek(game({ weekLive: { episode: 10, you: 30, them: 12, players: players({ state: "pre", at: "2026-12-22T01:15:00Z", points: null }) } }), ctx);
  assert.equal(w.state, "You lead by 18.0 · 1 of yours to come · Forgetter's all played");
  assert.equal(w.tone, "live");
  assert.deepEqual(w.score, { you: "30", them: "12", early: true });
});

test("behind, level, and a starter whose game is on is on now, not to come", () => {
  const live = { state: "live", at: "2026-12-22T01:15:00Z", points: 4 };
  assert.equal(thisWeek(game({ weekLive: { episode: 10, you: 34, them: 40, players: players(live) } }), ctx).state, "Forgetter leads by 6.0 · 1 of yours on now · Forgetter's all played");
  assert.equal(thisWeek(game({ weekLive: { episode: 10, you: 34, them: 34, players: players(live) } }), ctx).state, "Level · 1 of yours on now · Forgetter's all played");
});

test("every starter's game over before the week's final: the score so far, final once the box scores are in", () => {
  const w = thisWeek(game({ weekLive: { episode: 10, you: 36.5, them: 12, players: players({ state: "final", at: null, points: 6.5 }) } }), ctx);
  assert.equal(w.state, "You're up 36.5 to 12.0 · final once the box scores are in");
});

test("held for you: under way, how many still to kick off, never a score", () => {
  const w = thisWeek(game({ weekBegun: { episode: 10, events: ["e1"] } }), ctx);
  assert.equal(w.state, "Under way · 1 of your 3 still to play · scores hidden");
  assert.equal(w.score, null);
  const all = game({ weekBegun: { episode: 10, events: ["e1", "e2"] } });
  all.lineup.games.z.locked = true;
  assert.equal(thisWeek(all, ctx).state, "Under way · scores hidden");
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
  assert.equal(w.state, "You lead by 22.0 · Jacobs on now · Forgetter's all played");
});
