// A call open only for the last episodes before the finale (`opens: { last }`, the user's 2026-12-02 ask for the couch's Outlast:
// "Who wins?" asked only once the episode before the finale has aired). Its shape and what's refused, when it opens for someone by
// their spoiler mark or (no mark) by the air time, that it stays open with no finale listed, and that computer players wait for it
// too. On a made-up 13-episode season. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const Bots = require("../src/lib/game/bot-logic.js");

const CTX = { moments: [], results: true, winner: true, roles: [], grouped: true, jury: true, phases: [] };
const WINNER = { ...G.finaleQuestions({ top3: 1, winner: 3, from: "any" })[1], opens: { last: 1 } };
const spec = (ask) => ({ preset: "outlast", get: { by: "draft", each: 2, order: "snake", own: "exclusive" }, ask, rank: { by: "total" } });
const problems = (ask) => G.specProblems(spec(ask), CTX, { league: true }).map((p) => p.at);
const HOUR = 3600 * 1000;

function league(ask, bots = false) {
  const seats = ["ann", "bo"];
  const s = S.migrateLeagueState({
    settings: { ...G.settingsOf(spec(ask)), showFormat: "survivor", setupComplete: true },
    players: seats.map((id) => ({ id, name: id, color: "#000", ...(bots && id === "bo" ? { automated: true } : {}) })),
    draftOrder: seats.slice(),
    tribes: [{ id: "t1", name: "Toka", color: "#111" }],
    castaways: Array.from({ length: 6 }, (_, i) => ({ id: `c${i}`, name: `C${i}`, status: "active", tribeId: "t1", ownerIds: [], placementOrder: null, exitMethod: null, exitEpisodeId: null })),
    episodes: Array.from({ length: 12 }, (_, i) => ({ id: `e${i + 1}`, number: i + 1, airsAt: new Date(Date.UTC(2026, 8, 24 + 7 * i, 1)).toISOString(), events: [], scoringEvents: [], bets: [], picks: [], lineups: {} })),
  });
  seats.forEach((p, i) => [2 * i, 2 * i + 1].forEach((k) => { s.castaways[k].ownerIds.push(p); s.castaways[k].acquiredVia = "draft"; }));
  return s;
}
const AL = S.AnswerLogic;
const q = WINNER;

test("its shape: { last } on a call asked once that closes at the finale, never with shrink", () => {
  assert.deepEqual(problems([q]), []);
  assert.ok(problems([{ ...q, opens: { last: 0 } }]).includes("ask[0].opens"));
  assert.ok(problems([{ ...q, opens: { last: 1, at: 2 } }]).includes("ask[0].opens.at"));
  assert.ok(problems([{ ...q, closes: "start", opens: { last: 1 } }]).includes("ask[0].opens"));
  assert.ok(problems([{ ...q, shrink: { points: 1, per: "episode" } }]).includes("ask[0].opens"));
});

test("it opens after the finale less `last`; with no finale listed it's open (as it never locks)", () => {
  const s = league([q]);
  assert.equal(AL.opensAfter(s, q, 13), 12);
  assert.equal(AL.opensAfter(s, { ...q, opens: { last: 3 } }, 13), 10);
  assert.equal(AL.opensAfter(s, q, null), null);
  assert.equal(AL.notOpenYet(s, q, { finale: null, mark: 2 }), false);
  const plain = { ...q };
  delete plain.opens;
  assert.equal(AL.opensAfter(s, plain, 13), null);
});

test("by your mark: shut until you've seen the episode before the finale", () => {
  const s = league([q]);
  assert.equal(AL.notOpenYet(s, q, { finale: 13, mark: 11 }), true);
  assert.equal(AL.notOpenYet(s, q, { finale: 13, mark: 12 }), false);
  // Not open yet isn't closed: the lock still waits for the finale.
  assert.equal(AL.closed(s, q, 0, { finale: 13, mark: 11, now: Date.UTC(2026, 10, 1) }), false);
});

test("with no mark: shut until the episode before the finale has aired (its air time, or results in)", () => {
  const s = league([q]);
  const airs = Date.parse(s.episodes[11].airsAt);
  assert.equal(AL.notOpenYet(s, q, { finale: 13, now: airs - HOUR }), true);
  assert.equal(AL.notOpenYet(s, q, { finale: 13, now: airs + HOUR }), false);
  // One the league hasn't made yet: the schedule's air time.
  const t = league([q]);
  t.episodes = t.episodes.slice(0, 11);
  assert.equal(AL.notOpenYet(t, q, { finale: 13, now: airs + HOUR }), true);
  assert.equal(AL.notOpenYet(t, q, { finale: 13, now: airs + HOUR, airAt: new Date(airs).toISOString() }), false);
});

test("computer players wait for it too", () => {
  const s = league([q], true);
  const airs = Date.parse(s.episodes[11].airsAt);
  const winnerOf = (o) => Bots.answers(s, [], o).filter((a) => a.question === "winner");
  assert.equal(winnerOf({ now: airs - HOUR, finale: 13 }).length, 0);
  assert.equal(winnerOf({ now: airs + HOUR, finale: 13 }).length, 1);
});
