// A question put in while the game was on (`since`: the settings page, game-safe.ts, writes it; docs/design-round/game-board-shape.md, "While it's on"): asked from that episode on. Before it the
// game never asked it: no window there, nothing owed, nothing earned, no jackpot building; from it on it's as any other. A question that's always been in it is as it was. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const Bots = require("../src/lib/game/bot-logic.js");

const CTX = { moments: [], results: true, winner: true, roles: [], grouped: true, jury: true, phases: [] };
const AL = S.AnswerLogic;
const OUT = { id: "out", ask: "Who goes home?", answer: "person", points: 3, asked: "each", closes: "start", settle: { by: "results", take: "out" } };
const LATE = { ...OUT, id: "again", ask: "Who else could it be?", since: 4 };
const spec = (ask, over = {}) => ({ get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask, ...over });
const problems = (ask, over) => G.specProblems(spec(ask, over), CTX, { league: true }).map((p) => p.at);

/** Five played of six, one going home in each; ann, bo and a computer player. */
function league(ask) {
  const s = S.migrateLeagueState({
    settings: { ...G.settingsOf(spec(ask)), showFormat: "survivor", setupComplete: true },
    players: ["ann", "bo", "bot"].map((id) => ({ id, name: id, color: "#000", ...(id === "bot" ? { automated: true } : {}) })),
    tribes: [{ id: "t1", name: "Toka", color: "#111" }],
    castaways: Array.from({ length: 12 }, (_, i) => ({ id: `c${i}`, name: `C${i}`, status: "active", tribeId: "t1", ownerIds: [] })),
    episodes: Array.from({ length: 6 }, (_, i) => ({ id: `e${i + 1}`, number: i + 1, airsAt: new Date(Date.now() + (i - 4.5) * 7 * 864e5).toISOString(), events: [], scoringEvents: [], bets: [], picks: [], lineups: {} })),
  });
  for (let n = 1; n <= 5; n++) { S.addElimination(s, `e${n}`, `c${n}`, "Voted Out"); s.episodes[n - 1].resultsStage = "final"; }
  return s;
}

test("its shape: an episode's number, on one asked again and again, inside the game", () => {
  assert.deepEqual(problems([OUT, LATE]), []);
  assert.deepEqual(problems([OUT, { ...LATE, asked: "every", every: 2 }]), []);
  for (const since of [0, 1.5, "4", null]) assert.ok(problems([{ ...LATE, since }]).includes("ask[0].since"), String(since));
  assert.ok(problems([{ ...LATE, asked: "once" }]).includes("ask[0].since"), "asked once it's about the whole game");
  assert.ok(problems([OUT, LATE], { span: { from: 1, to: 3 } }).includes("ask[1].since"), "after the last, it's never asked");
});

test("it's asked from that episode on, and never before", () => {
  const s = league([OUT, LATE]);
  assert.deepEqual([AL.windowStarts(s, OUT), AL.windowStarts(s, LATE)], [[1, 2, 3, 4, 5, 6], [4, 5, 6]]);
  assert.deepEqual([1, 3, 4, 6].map((n) => AL.windowAt(s, LATE, n)), [null, null, 4, 6]);
  assert.deepEqual([1, 3, 4, 6].map((n) => AL.opensAt(s, LATE, n)), [false, false, true, true]);
  assert.deepEqual([3, 6].map((n) => AL.closed(s, LATE, n)), [true, false]);
  // Every two from there; and once a phase, the first of them from there.
  assert.deepEqual(AL.windowStarts(s, { ...LATE, asked: "every", every: 2 }), [4, 6]);
  s.phaseWindows = { merge: 3, final: 6 };
  assert.deepEqual([AL.windowStarts(s, { ...OUT, asked: "phase" }), AL.windowStarts(s, { ...LATE, asked: "phase" })], [[1, 3, 6], [4, 6]]);
  // Put in for one that isn't listed yet.
  assert.deepEqual(AL.windowStarts(s, { ...LATE, since: 9 }), [9]);
});

test("an answer from before it was asked earns nothing, and what it was doesn't touch anybody's points", () => {
  const s = league([OUT, LATE]);
  const row = (playerId, question, episode, answer) => ({ playerId, question, episode, answer });
  const rows = [row("ann", "out", 2, "c2"), row("bo", "again", 2, "c2"), row("bo", "again", 5, "c5")];
  const { points, verdicts } = AL.grade(s, rows);
  assert.deepEqual([points.get("ann"), points.get("bo")], [3, 3], "bo's for Episode 5 alone");
  assert.equal(verdicts.has("again|2"), false);
  // A jackpot starts where it does.
  const pot = AL.grade(league([OUT, { ...LATE, rollover: true }]), [row("bo", "again", 5, "c5")]);
  assert.deepEqual([...pot.worth.keys()].filter((k) => k.startsWith("again")), ["again|4", "again|5", "again|6"]);
  assert.equal(pot.points.get("bo"), 6, "nobody was right in the first of them");
});

test("a computer player answers it when it's asked, and How it works says from when", () => {
  const s = league([OUT, { ...LATE, since: 6 }]);
  assert.deepEqual([...new Set(Bots.answers(s, [], { now: Date.now() }).map((a) => `${a.question}|${a.episode}`))].sort(), ["again|6", "out|6"]);
  assert.deepEqual(Bots.answers(league([OUT, { ...LATE, since: 7 }]), [], { now: Date.now() }).map((a) => a.question), ["out"]);
  const words = JSON.stringify(G.describeSpec(spec([OUT, LATE]), CTX));
  assert.match(words, /From Episode 4, before each episode: /);
});
