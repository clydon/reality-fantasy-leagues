// Part of a game (src/lib/sports/window.ts; docs/PLAN-make-a-game.md step 1): which plays a window counts, when it begins (picks
// close), when it's decided, and its stats, for a half, a half inning, the next drive and a moment.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const W = jiti("../src/lib/sports/window.ts");

const t0 = Date.parse("2026-11-29T20:00:00Z");
let n = 0;
/** A play: its period (and half), unit, team, deltas, at t0 + its minute. */
const play = (period, extra = {}) => ({ id: `p${++n}`, at: new Date(t0 + n * 60_000).toISOString(), period, half: null, clock: null, text: "", kind: "x", team: null, unit: null, people: [], score: {}, deltas: {}, ...extra });

test("a half: periods 3 and 4 only, begun at the 3rd's first play, decided at the final", () => {
  n = 0;
  const plays = [play(1, { deltas: { a: { RTD: 1 } } }), play(2, { deltas: { b: { RTD: 1 } } }), play(3, { deltas: { a: { RTD: 1 } } }), play(4, { deltas: { a: { RTD: 1 }, b: { REC: 2 } } })];
  const w = { from: { kind: "period", period: 3 }, to: { kind: "end" } };
  assert.deepEqual(W.windowLines(plays, w), { a: { RTD: 2 }, b: { REC: 2 } });
  assert.equal(W.windowOpenedAt(plays, w), Date.parse(plays[2].at), "picks close at the second half's first play");
  assert.equal(W.windowOpenedAt(plays.slice(0, 2), w), null, "not begun at halftime");
  assert.equal(W.windowDone(plays, w, false), false, "to the end: decided only at the final");
  assert.equal(W.windowDone(plays, w, true), true);
});

test("a quarter: decided the moment the next one's first play is in", () => {
  n = 0;
  const plays = [play(3, { deltas: { a: { SACK: 1 } } }), play(3), play(4, { deltas: { a: { SACK: 1 } } })];
  const w = { from: { kind: "period", period: 3 }, to: { kind: "period", period: 3 } };
  assert.equal(W.windowDone(plays.slice(0, 2), w, false), false);
  assert.equal(W.windowDone(plays, w, false), true, "a play of the 4th is in");
  assert.deepEqual(W.windowLines(plays, w), { a: { SACK: 1 } }, "the 4th's sack isn't the 3rd's");
});

test("baseball: from the bottom of the 6th, through the 7th", () => {
  n = 0;
  const plays = [play(6, { half: "top", deltas: { a: { HR: 1 } } }), play(6, { half: "bottom", deltas: { b: { HR: 1 } } }), play(7, { half: "top", deltas: { a: { HR: 1 } } }), play(7, { half: "bottom" }), play(8, { half: "top", deltas: { b: { HR: 1 } } })];
  const w = { from: { kind: "period", period: 6, half: "bottom" }, to: { kind: "period", period: 7 } };
  assert.deepEqual(W.windowLines(plays, w), { b: { HR: 1 }, a: { HR: 1 } });
  assert.equal(W.windowDone(plays.slice(0, 4), w, false), false, "the bottom of the 7th is still the 7th");
  assert.equal(W.windowDone(plays, w, false), true);
});

test("the next drive: the first play of a new unit after the one made in, a team's when asked", () => {
  n = 0;
  const plays = [play(2, { unit: "d1", team: "LV" }), play(2, { unit: "d1", team: "LV" }), play(2, { unit: "d2", team: "CLE", deltas: { c: { RTD: 1 } } }), play(2, { unit: "d3", team: "LV", deltas: { a: { RTD: 1 } } })];
  const next = { from: { kind: "next-unit", after: plays[0].id }, to: { kind: "end" } };
  assert.equal(W.windowFirst(plays, next), 2, "the Browns' drive is the next one");
  const raiders = { from: { kind: "next-unit", after: plays[0].id, team: "LV" }, to: { kind: "end" } };
  assert.equal(W.windowFirst(plays, raiders), 3, "the Raiders' next drive skips the Browns'");
  assert.deepEqual(W.windowLines(plays, raiders), { a: { RTD: 1 } });
  assert.equal(W.windowFirst(plays.slice(0, 2), next), null, "still the same drive: not begun");
});

test("a moment: from the first play at or after it; the final's correction is never inside", () => {
  n = 0;
  const plays = [play(2, { deltas: { a: { G: 1 } } }), play(2, { deltas: { b: { G: 1 } } }), play(3, { deltas: { a: { G: 1 } } }), { ...play(3), final: true, deltas: { a: { G: 5 } } }];
  const w = { from: { kind: "moment", at: Date.parse(plays[1].at) }, to: { kind: "end" } };
  assert.deepEqual(W.windowLines(plays, w), { b: { G: 1 }, a: { G: 1 } });
});

test("on real games, each sport: the periods' windows add up to the game's plays, and a half is its two quarters", () => {
  const { sportOf } = jiti("../src/lib/sports/index.ts");
  const games = [
    ["football/nfl", require("./fixtures/espn/nfl-401873017.json")],
    ["baseball/mlb", require("./fixtures/espn/mlb-401907924.json")],
    ["basketball/nba", require("./fixtures/espn/nba-401909093.json")],
    ["hockey/nhl", require("./fixtures/espn/nhl-401892547.json")],
  ];
  const add = (a, b) => {
    const out = JSON.parse(JSON.stringify(a));
    for (const [who, line] of Object.entries(b)) for (const [k, v] of Object.entries(line)) ((out[who] ??= {})[k] = (out[who]?.[k] ?? 0) + v);
    return out;
  };
  for (const [league, summary] of games) {
    const sport = sportOf(league);
    const plays = sport.timeline(summary);
    const last = Math.max(...plays.filter((p) => !p.final).map((p) => p.period));
    let sum = {};
    for (let q = 1; q <= last; q++) sum = add(sum, W.windowLines(plays, { from: { kind: "period", period: q }, to: { kind: "period", period: q } }));
    const whole = W.windowLines(plays, { from: { kind: "start" }, to: { kind: "end" } });
    assert.deepEqual(sum, whole, `${league}: the periods add up to the game`);
    assert.ok(Object.keys(whole).length > 5, `${league}: people with stats`);
    if (league === "football/nfl") {
      const h2 = W.windowLines(plays, { from: { kind: "period", period: 3 }, to: { kind: "end" } });
      const q34 = add(W.windowLines(plays, { from: { kind: "period", period: 3 }, to: { kind: "period", period: 3 } }), W.windowLines(plays, { from: { kind: "period", period: 4 }, to: { kind: "end" } }));
      assert.deepEqual(h2, q34, "the second half is the 3rd and the 4th");
    }
  }
});

test("kept plays (a final's, final.ts keptPlays): any part reads them as it reads the whole timeline, a part's own score too", () => {
  const { sportOf } = jiti("../src/lib/sports/index.ts");
  const F = jiti("../src/lib/sports/final.ts");
  for (const [league, file] of [["football/nfl", "nfl-401873017"], ["baseball/mlb", "mlb-401907924"], ["basketball/nba", "nba-401909093"], ["hockey/nhl", "nhl-401892547"]]) {
    const summary = require(`./fixtures/espn/${file}.json`);
    const sport = sportOf(league);
    const plays = sport.timeline(summary);
    const kept = F.keptPlays(plays);
    const size = JSON.stringify(kept).length;
    assert.ok(size < 80_000, `${league}: kept plays are small (${size} bytes, ${kept.length} of ${plays.length} plays)`);
    const sides = F.storedGame(sport, summary).sides.map((s) => s.id);
    for (const part of [{ from: { kind: "period", period: 2 }, to: { kind: "period", period: 3 } }, { from: { kind: "period", period: 3 }, to: { kind: "end" } }, { from: { kind: "start" }, to: { kind: "end" } }]) {
      assert.deepEqual(W.windowLines(kept, part), W.windowLines(plays, part), `${league}: the same lines from kept plays`);
      assert.deepEqual(W.windowScore(kept, part, sides), W.windowScore(plays, part, sides), `${league}: the same score`);
    }
    // The whole game's own score is the final score (a kept final's sides), as far as the plays say it.
    const whole = W.windowScore(kept, { from: { kind: "start" }, to: { kind: "end" } }, sides);
    assert.ok(Object.values(whole).some((n) => n > 0), `${league}: someone scored`);
  }
});

test("a part game (final.ts partGame): the part's lines and score, decided at the part's end, and when it began", () => {
  const { sportOf } = jiti("../src/lib/sports/index.ts");
  const F = jiti("../src/lib/sports/final.ts");
  const summary = require("./fixtures/espn/nfl-401873017.json");
  const sport = sportOf("football/nfl");
  const g = F.storedGame(sport, summary, { plays: true });
  assert.ok(g.plays.length > 50, "plays kept when asked");
  assert.equal(F.storedGame(sport, summary).plays, undefined, "and only then: the cache's rows stay small");
  const q3 = { from: { kind: "period", period: 3 }, to: { kind: "period", period: 3 } };
  const pg = F.partGame(g, q3);
  assert.deepEqual(pg.game.lines, W.windowLines(g.plays, q3));
  assert.deepEqual(Object.fromEntries(pg.game.sides.map((s) => [s.id, s.score])), W.windowScore(g.plays, q3, g.sides.map((s) => s.id)));
  assert.equal(pg.decided, true);
  assert.equal(pg.opensAt, W.windowOpenedAt(g.plays, q3));
  // Live, through the 3rd: not decided until a 4th-quarter play is in.
  const upTo = (period) => ({ ...g, final: false, plays: g.plays.filter((p) => p.period <= period) });
  assert.equal(F.partGame(upTo(3), q3).decided, false, "the 3rd still going");
  assert.equal(F.partGame({ ...upTo(4), plays: g.plays.filter((p) => p.period <= 3).concat(g.plays.filter((p) => p.period === 4).slice(0, 1)) }, q3).decided, true, "decided at the 4th's first play, not the final");
  assert.equal(F.partGame({ ...g, plays: undefined }, q3), null, "no plays: it can't be scored as a part");
});

test("a part's lock (state-logic.js closedForPlay): open while the part hasn't begun, closed once it has, whatever the game's start", () => {
  const StateLogic = jiti("../src/lib/game/state-logic.js");
  const now = Date.parse("2026-11-29T21:00:00Z");
  const began = "2026-11-29T18:00:00Z";
  assert.equal(StateLogic.closedForPlay({ airsAt: began }, now), true, "a game on: closed at its start");
  assert.equal(StateLogic.closedForPlay({ airsAt: began, partLock: null }, now), false, "a part not begun: open");
  assert.equal(StateLogic.closedForPlay({ airsAt: began, partLock: "2026-11-29T20:30:00Z" }, now), true, "begun: closed");
  assert.equal(StateLogic.closedForPlay({ airsAt: began, partLock: "2026-11-29T21:30:00Z" }, now), false);
  assert.equal(StateLogic.closedForPlay({ airsAt: began, partLock: null, lineupsLocked: true }, now), true, "the hand's lock still wins");
});

test("behind live (step 1b): a move's moment is the mover's own clock's, on their word but never later than now", () => {
  const A = jiti("../src/lib/server/air-times.ts");
  const now = Date.parse("2026-11-29T22:00:00Z");
  assert.equal(A.moveMoment(undefined, now), now, "live: now");
  assert.equal(A.moveMoment(now - 30 * 60_000, now), now - 30 * 60_000, "half an hour behind: their moment");
  assert.equal(A.moveMoment(String(now - 60_000), now), now - 60_000);
  assert.equal(A.moveMoment(now + 60_000, now), now, "never ahead of now");
  assert.equal(A.moveMoment("soon", now), now);
  // A part begun live at 21:40 is still open to someone at 21:30 on their clock, and closed to someone at 21:45.
  const StateLogic = jiti("../src/lib/game/state-logic.js");
  const ep = { airsAt: "2026-11-29T20:15:00Z", partLock: "2026-11-29T21:40:00Z" };
  assert.equal(StateLogic.closedForPlay(ep, A.moveMoment(Date.parse("2026-11-29T21:30:00Z"), now)), false);
  assert.equal(StateLogic.closedForPlay(ep, A.moveMoment(Date.parse("2026-11-29T21:45:00Z"), now)), true);
});

test("a part's line (lines.ts): a whole game's number over the part's share, a half point so nobody pushes", () => {
  const L = jiti("../src/lib/sports/lines.ts");
  const half2 = { from: { kind: "period", period: 3 }, to: { kind: "end" } };
  assert.equal(L.partShare(4, half2), 0.5);
  assert.equal(L.partShare(4, { from: { kind: "period", period: 4 }, to: { kind: "period", period: 4 } }), 0.25, "a quarter");
  assert.equal(L.partShare(9, { from: { kind: "period", period: 6, half: "bottom" }, to: { kind: "end" } }), 7 / 18, "baseball: the bottom of the 6th on");
  assert.equal(L.partShare(9, { from: { kind: "period", period: 6, half: "bottom" }, to: { kind: "period", period: 6, half: "bottom" } }), 1 / 18, "one half inning");
  assert.equal(L.partShare(3, { from: { kind: "moment", at: 0 }, to: { kind: "end" } }, { period: 2, left: 0.5 }), 0.5, "hockey, halfway through the 2nd");
  assert.equal(L.partShare(4, { from: { kind: "next-unit", after: "p" }, to: { kind: "end" } }), 0, "from a moment with nothing known: no share");
  assert.equal(L.lineFor(74.6, 0.5), 37.5, "Jeanty's yards over a half");
  assert.equal(L.lineFor(43.5, 0.5), 21.5, "the game's total over a half");
  assert.equal(L.lineFor(1.1, 0.25), 0.5, "never below a half");
  assert.equal(L.lineFor(Number.NaN, 0.5), 0.5);
});

test("a part game's questions (step 2), graded from its part as the server grades them: a player's over/under, a team's and the game's, the most, the half's winner and points", () => {
  const { sportOf, storedGame, partGame, storedFacts, lineFor, partShare } = jiti("../src/lib/sports/index.ts");
  const { verdictOf } = require("../src/lib/game/game-spec/index.js");
  const sport = sportOf("football/nfl");
  const g = storedGame(sport, require("./fixtures/espn/nfl-401873017.json"), { plays: true });
  const half2 = { from: { kind: "period", period: 3 }, to: { kind: "end" } };
  const pg = partGame(g, half2);
  const facts = { from: 1, to: 1, over: true, episodes: new Map(), names: new Map(), games: new Map([[1, storedFacts(sport, pg.game, "final")]]) };
  const lines = pg.game.lines;
  // Who ran for the most in the second half, and how many.
  const runners = Object.entries(lines).filter(([, l]) => (l.RYDS ?? 0) > 0).sort((a, b) => b[1].RYDS - a[1].RYDS);
  const [top, topLine] = runners[0];
  const line = lineFor(topLine.RYDS, 1) - 1; // a line it's over
  const ask = (settle, answer, extra = {}) => ({ id: "q", ask: "?", answer, points: 1, asked: "once", closes: "start", settle, ...extra });
  const ouV = verdictOf(ask({ by: "stat", stat: "RYDS", take: "value", of: top }, "overUnder", { line }), 1, facts);
  assert.equal(ouV.state, "known");
  assert.equal(ouV.value, topLine.RYDS, "his second half's yards, from the part's plays");
  assert.ok(ouV.value > line, "over the line");
  const teamOf = pg.game.people[top]?.team;
  if (teamOf) {
    const teamV = verdictOf(ask({ by: "stat", stat: "RYDS", take: "value", of: teamOf }, "overUnder", { line: 0.5 }), 1, facts);
    assert.ok(teamV.value >= topLine.RYDS, "his team's second-half yards include his");
  }
  const gameV = verdictOf(ask({ by: "stat", stat: "RYDS", take: "value" }, "overUnder", { line: 0.5 }), 1, facts);
  assert.equal(gameV.value, Object.values(lines).reduce((n, l) => n + (l.RYDS ?? 0), 0), "the game's second-half yards: everyone's");
  const mostV = verdictOf(ask({ by: "stat", stat: "RYDS", take: "most" }, "person"), 1, facts);
  assert.equal(mostV.state, "known");
  assert.ok(mostV.right.includes(top), "the most in the second half: theirs");
  // The half's points: the part's own score, not the game's.
  const total = pg.game.sides.reduce((n, s) => n + s.score, 0);
  const whole = g.sides.reduce((n, s) => n + s.score, 0);
  assert.ok(total < whole || whole === 0, `the half's points (${total}) are the second half's, not the game's (${whole})`);
  const ptsV = verdictOf(ask({ by: "final", take: "total" }, "overUnder", { line: total - 0.5 }), 1, facts);
  assert.equal(ptsV.value, total);
  const winV = verdictOf(ask({ by: "final", take: "winner" }, "side"), 1, facts);
  const [a, b] = pg.game.sides;
  if (a.score !== b.score) assert.deepEqual(winV.right, [a.score > b.score ? a.id : b.id], "who won the half");
  // A line from his average over a half.
  assert.equal(lineFor(74.6, partShare(4, half2)), 37.5);
});
