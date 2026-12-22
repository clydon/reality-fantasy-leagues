// Call the finale early (the gallery pass, 2026-12-21; the user, 2026-12-20: "a game that results only come from the finale but
// locks 2-3 episodes before the finale"): a finale call (asked once, closing at the finale) with `early: N` locks as the episode N
// before the finale starts, and the finale still settles it. Its shape and what's refused, where it locks (by the air time, by the
// one answering's own pace never past it), never before the game's first, computer players inside the window, its words. On a
// made-up 13-episode season, as question-opens.test.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const Bots = require("../src/lib/game/bot-logic.js");

const CTX = { moments: [], results: true, winner: true, roles: [], grouped: true, jury: true, phases: [] };
const WINNER = { ...G.finaleQuestions({ top3: 1, winner: 3, from: "any" })[1], early: 2 };
const spec = (ask) => ({ get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask });
const problems = (ask) => G.specProblems(spec(ask), CTX, { league: true }).map((p) => p.at);
const HOUR = 3600 * 1000;
const AL = S.AnswerLogic;
const q = WINNER;

function league(ask, bots = false) {
  const seats = ["ann", "bo"];
  return S.migrateLeagueState({
    settings: { ...G.settingsOf(spec(ask)), showFormat: "survivor", setupComplete: true },
    players: seats.map((id) => ({ id, name: id, color: "#000", ...(bots && id === "bo" ? { automated: true } : {}) })),
    tribes: [{ id: "t1", name: "Toka", color: "#111" }],
    castaways: Array.from({ length: 6 }, (_, i) => ({ id: `c${i}`, name: `C${i}`, status: "active", tribeId: "t1", ownerIds: [], placementOrder: null, exitMethod: null, exitEpisodeId: null })),
    episodes: Array.from({ length: 12 }, (_, i) => ({ id: `e${i + 1}`, number: i + 1, airsAt: new Date(Date.UTC(2026, 8, 24 + 7 * i, 1)).toISOString(), events: [], scoringEvents: [], bets: [], picks: [], lineups: {} })),
  });
}

test("its shape: early N on a finale call, 1 to the window's most; not on one that closes at the start; opening before it locks", () => {
  assert.deepEqual(problems([q]), []);
  assert.ok(problems([{ ...q, early: 0 }]).includes("ask[0].early"));
  assert.ok(problems([{ ...q, early: 1.5 }]).includes("ask[0].early"));
  assert.ok(problems([{ ...q, closes: "start" }]).includes("ask[0].early"));
  assert.ok(problems([{ ...q, opens: { last: 2 } }]).includes("ask[0].early"), "opens for the last 2 but locks 2 before: never open");
  assert.deepEqual(problems([{ ...q, opens: { last: 4 } }]), [], "opens for the last 4, locks 2 before the finale: open for two");
  assert.deepEqual(problems([{ ...q, shrink: { points: 1, per: "episode" }, points: 10 }]), [], "early pays more, up to its lock");
});

test("it locks at the episode N before the finale (the finale settles it); no finale listed: open, as the finale's own lock", () => {
  const s = league([q]);
  assert.equal(AL.closesAt(s, q, 0, 13), 11);
  assert.equal(AL.closesAt(s, { ...q, early: 1 }, 0, 13), 12);
  const plain = { ...q };
  delete plain.early;
  assert.equal(AL.closesAt(s, plain, 0, 13), 13, "without it, the finale as before");
  assert.equal(AL.closesAt(s, q, 0, null), null);
  // Never before the game's first: a game that starts at 10 with a call 5 before a finale at 13 locks as it starts.
  assert.equal(AL.closesAt({ ...s, settings: { ...s.settings, startEpisode: 10 } }, { ...q, early: 5 }, 0, 13), 10);
});

test("by the air time: open until the episode N before the finale starts, closed from then", () => {
  const s = league([q]);
  const airs = Date.parse(s.episodes[10].airsAt);
  assert.equal(AL.closed(s, q, 0, { finale: 13, now: airs - HOUR }), false);
  assert.equal(AL.closed(s, q, 0, { finale: 13, now: airs + HOUR }), true);
  const plain = { ...q };
  delete plain.early;
  assert.equal(AL.closed(s, plain, 0, { finale: 13, now: airs + HOUR }), false, "the finale's own call is still open then");
});

test("computer players answer it inside its window, and not after it locks", () => {
  const s = league([q], true);
  const airs = Date.parse(s.episodes[10].airsAt);
  const winnerOf = (o) => Bots.answers(s, [], o).filter((a) => a.question === "winner");
  assert.equal(winnerOf({ now: airs - HOUR, finale: 13 }).length, 1);
  assert.equal(winnerOf({ now: airs + HOUR, finale: 13 }).length, 0);
});

test("its words say when it locks (the last N+1 episodes start), the finale settling it", () => {
  const words = JSON.stringify(G.describeSpec(spec([q]), CTX));
  assert.match(words, /Before the last three episodes: /);
  assert.match(words, /Change your answers until the last three episodes start/);
  assert.match(JSON.stringify(G.describeSpec(spec([{ ...q, early: 1 }]), CTX)), /Before the last two episodes: /);
});
