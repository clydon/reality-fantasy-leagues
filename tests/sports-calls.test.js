// Calls in the chat (docs/PLAN-make-a-game.md step 5): a call's part of the game ends with what it asks about (window.ts: a drive,
// the next score, a side reaching a number) and says what happened (windowCall), the game's facts carry it to the grader (final.ts
// partGame, answers.js), and each sport's calls make specs our own check takes (make-game.ts callChoices, makeSpec).
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const W = jiti("../src/lib/sports/window.ts");
const M = jiti("../src/lib/sports/make-game.ts");
const F = jiti("../src/lib/sports/final.ts");
const { sportOf, specContextOf } = jiti("../src/lib/sports/index.ts");
const Spec = require("../src/lib/game/game-spec/index.js");

const t0 = Date.parse("2026-11-30T20:00:00Z");
let n = 0;
const play = (period, extra = {}) => ({ id: `p${++n}`, at: new Date(t0 + n * 60_000).toISOString(), period, half: null, clock: null, text: "", kind: "x", team: null, unit: null, people: [], score: {}, deltas: {}, ...extra });
const drive = (w, plays, final = false) => W.windowCall(plays, w, final, { kicks: "FGA", punts: "PUNT" });

test("the next drive's end, on the recorded 49ers game: every drive as the game had it", () => {
  const sport = sportOf("football/nfl");
  const summary = require("./fixtures/espn/nfl-401872958.json");
  const g = F.storedGame(sport, summary, { plays: true });
  const units = [...new Set(g.plays.map((p) => p.unit).filter(Boolean))];
  const ends = units.slice(1).map((u, i) => drive({ from: { kind: "next-unit", after: g.plays.find((p) => p.unit === units[i]).id }, to: { kind: "unit" } }, g.plays, true));
  // The game's own drives: SF's lateral touchdown, ARI's punt, SF's touchdown, ... ARI's last field goal, then SF's kneel (it ran out).
  assert.deepEqual(ends, ["Touchdown", "Punt", "Touchdown", "Punt", "Punt", "Field goal", "Punt", "Field goal", "Field goal", "Touchdown", "Touchdown", "Punt", "Punt", "Touchdown", "Touchdown", "Touchdown", "Touchdown", "Field goal", null]);
});

test("a drive: a turnover when the ball goes over with nothing kicked, punted or scored; nothing when the half runs out", () => {
  n = 0;
  const w = { from: { kind: "next-unit", after: "p1" }, to: { kind: "unit" } };
  const k = play(1, { unit: "d0", team: "A", score: { A: 0, B: 0 } });
  const a = [play(1, { unit: "d1", team: "A" }), play(1, { unit: "d1", team: "A" }), play(1, { unit: "d1", team: "A", deltas: { qb: { INT: 1 } } })];
  const b = play(1, { unit: "d2", team: "B" });
  assert.equal(drive(w, [k, ...a]), null, "still going: not settled");
  assert.equal(W.windowDone([k, ...a], w, false), false);
  assert.equal(drive(w, [k, ...a, b]), "Turnover", "the other side's drive next");
  assert.equal(W.windowDone([k, ...a, b], w, false), true, "decided at the next drive's first play, mid-game");
  const half = play(3, { unit: "d3", team: "B" });
  assert.equal(drive(w, [k, ...a.slice(0, 2), half]), null, "the half ran out: it doesn't count");
  const punt = [...a.slice(0, 2), play(1, { unit: "d1", team: "A", deltas: { p: { PUNT: 1 } } })];
  assert.equal(drive(w, [k, ...punt, b]), "Punt");
  const kick = play(1, { unit: "d1", team: "B" });
  assert.equal(drive(w, [k, kick, play(1, { unit: "d1", team: "A" }), b]), "Turnover", "a kickoff and one snap, lost on it");
  assert.equal(drive(w, [k, kick, play(1, { unit: "d1", team: "A", score: { A: 7, B: 0 } }), b]), "Touchdown", "a kickoff and one snap, scored on it");
  const pick6 = [...a.slice(0, 2), play(1, { unit: "d1", team: "A", score: { A: 0, B: 6 } })];
  assert.equal(drive(w, [k, ...pick6, b]), "Turnover", "the other side scoring on it");
});

test("the next score and first to a number: decided by the play that does it, mid-game", () => {
  n = 0;
  const p = [play(1, { score: { A: 3, B: 0 } }), play(1, { score: { A: 3, B: 0 } }), play(1, { score: { A: 3, B: 7 } }), play(1, { score: { A: 10, B: 7 } })];
  const next = { from: { kind: "moment", at: Date.parse(p[0].at) + 1 }, to: { kind: "score" } };
  assert.equal(W.windowCall(p.slice(0, 2), next, false), null, "nothing scored yet");
  assert.equal(W.windowCall(p, next, false), "B", "the Bs scored next");
  assert.equal(W.windowCall(p.slice(0, 2), next, true), "draw", "the game ended with no more scoring: Nobody");
  assert.deepEqual(W.windowPlays(p, next).map((x) => x.id), ["p2", "p3"], "the window ends with the score");
  const reach = { from: { kind: "start" }, to: { kind: "reach", points: 10 } };
  assert.equal(W.windowCall(p, reach, false), "A");
  assert.equal(W.windowCall(p.slice(0, 3), reach, true), null, "the game ended first: it doesn't count");
});

test("when a call was decided: the play that ends it, on the game's timeline (BACKLOG 308: held from someone behind until then)", () => {
  n = 0;
  const p = [play(1, { score: { A: 3, B: 0 } }), play(1, { score: { A: 3, B: 0 } }), play(1, { score: { A: 3, B: 7 } }), play(1, { score: { A: 10, B: 7 } })];
  const next = { from: { kind: "moment", at: Date.parse(p[0].at) + 1 }, to: { kind: "score" } };
  assert.equal(W.windowDecidedAt(p.slice(0, 2), next, false), null, "not decided yet");
  assert.equal(W.windowDecidedAt(p, next, false), Date.parse(p[2].at), "the score that decides it");
  assert.equal(W.windowDecidedAt(p.slice(0, 2), next, true), Date.parse(p[1].at), "over with no more scoring: its last play");
  n = 0;
  const w = { from: { kind: "next-unit", after: "p1" }, to: { kind: "unit" } };
  const k = play(1, { unit: "d0", team: "A" });
  const a = [play(1, { unit: "d1", team: "A" }), play(1, { unit: "d1", team: "A", deltas: { k: { PUNT: 1 } } })];
  const b = play(1, { unit: "d2", team: "B" });
  assert.equal(W.windowDecidedAt([k, ...a], w, false), null, "the drive's still going");
  assert.equal(W.windowDecidedAt([k, ...a, b], w, false), Date.parse(b.at), "a drive: the next drive's first play");
  const g = F.partGame({ final: false, sides: [{ id: "A", score: 0 }, { id: "B", score: 0 }], lines: {}, people: {}, plays: [k, ...a, b] }, w);
  assert.equal(g.game.call, "Punt");
  assert.equal(g.game.callAt, Date.parse(b.at), "kept with the call");
});

test("graded: a call's facts settle its question (answers.js final:call)", () => {
  const g = { status: "final", sides: [{ id: "A", score: 0 }, { id: "B", score: 0 }], lines: {}, teams: {}, call: "Punt" };
  const q = { id: "call", ask: "How does the next drive end?", answer: "choice", options: ["Touchdown", "Field goal", "Punt", "Turnover"], points: 1, asked: "each", closes: "start", settle: { by: "final", take: "call" } };
  const facts = { from: 1, to: 1, episodes: new Map([[1, {}]]), games: new Map([[1, g]]) };
  assert.deepEqual(Spec.verdictOf(q, 1, facts).right, ["Punt"]);
  assert.equal(Spec.verdictOf(q, 1, { ...facts, games: new Map([[1, { ...g, call: null }]]) }).state, "off", "the half ran out: void");
  assert.equal(Spec.verdictOf(q, 1, { ...facts, games: new Map([[1, { ...g, status: "in", call: undefined }]]) }).state, "waiting");
});

const at = (o) => ({ status: "in", period: 2, half: null, left: 0.5, lastPlay: "p9", moment: t0, ...o });
const check = (league, spec) => Spec.specProblems({ ...spec, span: { from: 1, to: 1 } }, specContextOf(sportOf(league), league));
const sides = [{ id: "A", short: "Cardinals" }, { id: "B", short: "49ers" }];
for (const [league, o, want] of [
  ["football/nfl", {}, ["drive", "next"]],
  ["hockey/nhl", {}, ["next"]],
  ["basketball/nba", {}, ["reach"]],
  ["baseball/mlb", { period: 6, half: "top" }, ["half"]],
]) {
  test(`each sport's calls make games our check takes: ${league}`, () => {
    const calls = M.callChoices(league, at(o), sides, { A: 48, B: 45 });
    assert.deepEqual(calls.map((c) => c.id), want);
    for (const c of calls) {
      const made = M.makeSpec(league, { kind: "call", stat: "", call: c.id, part: c.part, words: c.words, ...(c.points ? { points: c.points } : {}), ...(c.ofName ? { ofName: c.ofName } : {}) });
      assert.ok(made.spec, `${c.id}: ${made.why}`);
      assert.deepEqual(check(league, made.spec), [], `${c.id}: our check takes it`);
      assert.equal(M.makeWords(league, { kind: "call", stat: "", call: c.id, part: c.part, words: c.words, points: c.points, ofName: c.ofName }).sentence, c.ask);
    }
  });
}

test("a call's words: first to the next ten past the leader's; a half inning's batting side", () => {
  assert.equal(M.callChoices("basketball/nba", at({}), sides, { A: 48, B: 45 })[0].ask, "First to 60?");
  assert.equal(M.callChoices("baseball/mlb", at({ period: 6, half: "top" }), sides)[0].ask, "Do the 49ers score in the bottom of the 6th?");
  assert.deepEqual(M.callChoices("football/nfl", at({ status: "pre" }), sides), [], "only while it's on");
  assert.deepEqual(M.callOptions("next", sides).map((o) => o.label), ["Cardinals", "49ers", "Nobody"]);
});

test("a call made during a stoppage the kept plays leave out (a timeout, the two-minute warning, a quarter's end) opens at the next drive as made just before it (round 19)", () => {
  // 2026-12-03: the phone anchored "the next drive" on the last play it showed, often an official timeout; the server's plays
  // (final.ts keptPlays) leave those out, so the call never opened nor settled. windowFirst falls back to the last kept play before it.
  const sport = sportOf("football/nfl");
  const summary = require("./fixtures/espn/nfl-401872958.json");
  const all = sport.timeline(summary).filter((p) => !p.final);
  const g = F.storedGame(sport, summary, { plays: true });
  const kept = new Set(g.plays.map((p) => p.id));
  const stoppages = all.filter((p) => !kept.has(p.id));
  assert.ok(stoppages.length >= 20, "the recorded game's stoppages are there to anchor on");
  for (const s of stoppages) {
    const before = [...g.plays].reverse().find((p) => all.findIndex((x) => x.id === p.id) < all.findIndex((x) => x.id === s.id));
    if (!before) continue;
    const w = (after) => ({ from: { kind: "next-unit", after }, to: { kind: "unit" } });
    assert.equal(W.windowFirst(g.plays, w(s.id)), W.windowFirst(g.plays, w(before.id)), `after "${s.text.slice(0, 30)}": as after the play before it`);
    // It opens wherever there's a next drive to open on (not after the game's end).
    if (W.windowFirst(g.plays, w(before.id)) !== null) assert.notEqual(W.windowFirst(g.plays, w(s.id)), null, `after "${s.text.slice(0, 30)}": it opens`);
  }
  assert.equal(W.windowFirst(g.plays, { from: { kind: "next-unit", after: "not-espn" }, to: { kind: "unit" } }), null, "an id that isn't ESPN's: nothing to go by");
});
