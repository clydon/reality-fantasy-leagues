// Whether a seat can still score (src/lib/game/seat-done.js, lane 7 part 12): the one rule every place that asks for a move reads, so
// someone out of a head to head's playoffs, cut, or out of a pool's lives is asked for nothing (the main session, 2026-12-21: "a seat
// already out of the playoffs is still asked to fill a spot").
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const { seatDone, askedToPick } = require("../src/lib/game/seat-done.js");
const { actionItems } = require("../src/lib/game/action-items.js");
const WP = require("../src/lib/server/waiver-pushes.js");
const { withWeeks } = require("./helpers/keeps-weeks.js");
const { steady } = require("./fixtures/steady-points.js");
const { gameView } = jiti("../src/lib/game/game-view.ts");
const { glanceOf } = jiti("../src/lib/game/glance.ts");
const { revealIn } = jiti("../src/lib/game/episode-view.ts");
const M = jiti("../src/lib/game/modules.ts");

const CTX = { moments: [{ id: "individualImmunity", label: "Won immunity", defaultPoints: { exclusive: 3, shared: 4 }, answeredBy: "research" }], results: true, winner: true, roles: [], grouped: true, jury: true, phases: [] };
const PLAYERS = ["ann", "bo", "cy", "di"];
const ep = (s, n) => s.episodes.find((e) => e.number === n);

/** Four seats of three castaways each on `spec`, Episodes 1 to 6, nobody's lineup set. */
function league(spec) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 14; i++) S.addCastaway(s, `C${i}`);
  s.players = PLAYERS.map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  s.castaways.forEach((c, i) => (c.ownerIds = PLAYERS[Math.floor(i / 3)] ? [PLAYERS[Math.floor(i / 3)]] : []));
  for (let n = 1; n <= 6; n++) S.ensureEpisodeNumber(s, n, false);
  return steady(s);
}
/** Episode n's immunity to each of `winners`' first castaway, started that night. */
function night(s, n, winners) {
  for (const p of PLAYERS) S.setActiveRosterLineup(s, ep(s, n).id, p, [s.castaways[PLAYERS.indexOf(p) * 3].id]);
  for (const p of winners) assert.ok(S.addScoringEvent(s, ep(s, n).id, "individualImmunity", s.castaways[PLAYERS.indexOf(p) * 3].id));
}
const RIVALS = { preset: "weekly-lineup", rank: { by: "matchups", playoffs: { teams: 2, from: 4 } } };
const asked = (s, p, seen) => actionItems(s, p, seen).map((i) => i.kind);

test("head to head: nobody's done before the seeds; after them, whoever isn't in the bracket owes nothing", () => {
  const s = league(RIVALS);
  night(s, 1, ["ann", "bo"]);
  night(s, 2, ["ann", "bo"]);
  assert.deepEqual(PLAYERS.map((p) => seatDone(s, p)), [null, null, null, null]);
  night(s, 3, ["ann", "bo"]);
  const seeds = S.MatchupLogic.run(s).seeds;
  assert.equal(seeds.length, 2);
  for (const p of PLAYERS) assert.equal(seatDone(s, p), seeds.includes(p) ? null : "playoffs", p);
  // A lineup that carries over is set, so take Episode 3's back: both a seed and someone out have an empty one ahead.
  const out = PLAYERS.find((p) => !seeds.includes(p));
  for (const p of PLAYERS) S.setActiveRosterLineup(s, ep(s, 4).id, p, []);
  assert.equal(asked(s, seeds[0], 3).includes("lineup"), true, "a seed's is due");
  assert.equal(asked(s, out, 3).includes("lineup"), false, "someone out is asked for nothing");
  // Behind the night the seeds came of, the ask stands: it going would say so before their reveal.
  assert.equal(seatDone(s, out, 2), null);
  assert.equal(asked(s, out, 2).includes("lineup"), true);
  // The reminder job has no mark: silent once they're out.
  assert.equal(asked(s, out).includes("lineup"), false);
});

test("head to head: the final's two still play, and nobody's done once it's over (its end says it)", () => {
  const s = league({ ...RIVALS, rank: { by: "matchups", playoffs: { teams: 4, from: 4 } } });
  for (const n of [1, 2, 3]) night(s, n, ["ann", "bo"]);
  assert.deepEqual(PLAYERS.map((p) => seatDone(s, p)), [null, null, null, null], "all four seeded");
  night(s, 4, ["ann", "bo"]);
  const alive = S.MatchupLogic.run(s).alive;
  assert.equal(alive.size, 2);
  for (const p of PLAYERS) assert.equal(seatDone(s, p), alive.has(p) ? null : "playoffs", p);
  // The page: how far they went, in the ladder's words, nothing due, and the place kept in the row's column.
  const out = PLAYERS.find((p) => !alive.has(p));
  const g = gameView({ leagueId: "g", name: "Rivals", gameType: "active-roster", gameName: "Weekly Lineup", yourRole: null, solo: null }, s, out, 4, () => null);
  assert.equal(g.done, "playoffs");
  const gl = glanceOf(g);
  assert.equal(gl.standing, "Out in the semifinal");
  assert.notEqual(gl.now.state, "due");
  // That night, in the bell and on the slide: that you're out, the score, where you finished; never "down to 4th".
  const ref = { leagueId: "g", name: "Rivals", gameType: "active-roster", gameName: "Weekly Lineup", yourRole: null, solo: null };
  const part = revealIn(ref, s, out, 4, () => null);
  assert.equal(part.night.head, "you're out in the semifinal");
  assert.match(part.night.body, /^(ann|bo) 8, you 0 · you finished \d(rd|th)$/);
  night(s, 5, ["ann"]);
  assert.equal(S.gameOver(s), true);
  assert.deepEqual(PLAYERS.map((p) => seatDone(s, p)), [null, null, null, null]);
});

test("nobody done is asked for somebody new, and no waiver push reaches them", () => {
  const s = league(RIVALS);
  for (const n of [1, 2, 3]) night(s, n, ["ann", "bo"]);
  const seeds = S.MatchupLogic.run(s).seeds;
  const out = PLAYERS.find((p) => !seeds.includes(p));
  const A = S.AsYouGoLogic, W = S.WaiverLogic;
  const was = A.open, left = W.swapsLeft;
  try {
    A.open = () => ({ count: 1, lossIds: ["x"], outIds: ["x"] });
    assert.equal(askedToPick(s, seeds[0], 3).count, 1);
    assert.equal(askedToPick(s, out, 3).count, 0);
    assert.equal(askedToPick(S.GhostLogic.viewFor(s, out, 2), out, 2).count, 1, "still asked before their reveal");
    // A sport's week, run with a swap unused: only whoever can still score hears it's open.
    W.swapsLeft = () => 1;
    const period = { id: "w3", episode: 3, phase: "processed", run: { at: "2026-12-01T00:00:00Z", results: [] }, closesAt: null };
    const people = [{ userId: "u1", playerId: seeds[0], seen: 3 }, { userId: "u2", playerId: out, seen: 3, done: true }];
    assert.deepEqual(WP.processedMessages(s, period, "Rivals", people).map((m) => m.userId), ["u1"]);
    // One they put in anyway still says how it went.
    period.run.results = [{ playerId: out, outcome: "got", castawayId: s.castaways[13].id, kind: "pickup" }];
    assert.deepEqual(WP.processedMessages(s, period, "Rivals", people).map((m) => m.userId), ["u1", "u2"]);
  } finally {
    A.open = was;
    W.swapsLeft = left;
  }
});

// Lane 7 part 13 (the main session, 2026-12-21: as Yahoo locks eliminated teams): the engine takes no move of theirs either.
test("out of the playoffs: no claim, no free agency, no automatic fill; whoever they hold stays, and a seed's moves go through (a week's, a sport's)", () => withWeeks(() => {
  const W = S.WaiverLogic;
  const NOW = Date.parse("2026-12-01T00:00:00Z");
  const s = league({ ...RIVALS, extras: { waivers: { feel: "balanced", replace: "always", short: null, order: "rolling", hours: 24, windows: { schedule: "everyEpisode", every: 2, swaps: 1 }, autoFill: true, freeAgency: true } } });
  for (const n of [1, 2]) night(s, n, ["ann", "bo"]);
  // A week's worth of each: cy lost C6 before the playoffs were seeded, and so did ann (C1).
  const PLAYED = (n) => W.process(s, {}, { now: NOW + n, by: "commissioner" });
  assert.deepEqual(W.movers(s).sort(), PLAYERS, "everyone, before the seeds");
  assert.equal(W.doneProblem(s, "cy"), null);
  night(s, 3, ["ann", "bo"]);
  const seeds = S.MatchupLogic.run(s).seeds;
  const out = PLAYERS.find((p) => !seeds.includes(p));
  const lost = (p) => s.castaways[PLAYERS.indexOf(p) * 3 + 1].id;
  for (const p of [seeds[0], out]) S.addElimination(s, ep(s, 3).id, lost(p), "Voted Out");
  s.midSeason = { ...(s.midSeason ?? {}), log: [], waivers: { periods: [{ id: "w3", episode: 3, phase: "open", openedAt: new Date(NOW).toISOString(), window: true, swaps: 1, claimsIn: [], autoFills: [] }] } };
  const period = W.current(s);
  assert.deepEqual(W.movers(s).sort(), [...seeds].sort());
  assert.deepEqual(W.rotation(s).sort(), PLAYERS, "the league's teams are counted as they were");
  const pair = (p, add) => ({ pairs: [{ addId: s.castaways[add].id, dropId: lost(p) }] });
  assert.equal(W.checkClaim(s, period, out, pair(out, 12)).error, "Out of the playoffs: no more pickups");
  assert.ok(W.checkClaim(s, period, seeds[0], pair(seeds[0], 12)).claim);
  // A claim of theirs saved some other way isn't run: the castaway they wanted stays free.
  PLAYED(3);
  assert.equal(period.phase, "processed");
  assert.equal(period.run.results.some((r) => r.playerId === out), false, "and the run says nothing of them");
  assert.equal(W.freeAgencyMove(s, out, s.castaways[12].id, lost(out), NOW + 10), "Out of the playoffs: no more pickups");
  W.close(s, NOW + 3600e3);
  const holds = (p) => s.castaways.filter((c) => (c.ownerIds ?? []).includes(p) && c.status === "active").length;
  assert.equal(holds(out), 2, "never filled for them");
  assert.equal(holds(seeds[0]), 3, "a seed's spot is");
  assert.equal((s.castaways.find((c) => c.id === lost(out)).ownerIds ?? []).includes(out), true, "whoever they hold stays theirs");
}));

test("out of the playoffs, on a show: nobody to pick, and an old page's tap is told why in a word", () => {
  const A = S.AsYouGoLogic;
  const s = league({ ...RIVALS, extras: { waivers: { feel: "balanced", replace: "always", short: null, order: "rolling", hours: 24, windows: { schedule: "manual", every: 2, swaps: 0 }, autoFill: true, freeAgency: true } } });
  for (const n of [1, 2]) night(s, n, ["ann", "bo"]);
  night(s, 3, ["ann", "bo"]);
  const seeds = S.MatchupLogic.run(s).seeds;
  const out = PLAYERS.find((p) => !seeds.includes(p));
  const lost = (p) => s.castaways[PLAYERS.indexOf(p) * 3 + 1].id;
  for (const p of [seeds[0], out]) S.addElimination(s, ep(s, 3).id, lost(p), "Voted Out");
  assert.equal(A.take(s, out, 3, lost(out), s.castaways[12].id).error, "Out of the playoffs");
  assert.ok(A.take(s, seeds[0], 3, lost(seeds[0]), s.castaways[12].id).tx);
  assert.deepEqual(asked(s, out, 3), []);
});

// Lane 6 part 61: a sport's injured reserve, the same lock (Yahoo's "Lock eliminated teams" stops these with the claims).
test("out of the playoffs: no one onto injured reserve, back from it or dropped; a seed still can", () => {
  const s = league({ ...RIVALS, get: { by: "draft", each: 3, ir: { n: 1, takes: ["IR"], healthy: "stays" } } });
  s.castInjuries = Object.fromEntries(PLAYERS.map((p, i) => [s.castaways[i * 3 + 2].id, { code: "IR", status: "Injured Reserve", date: null }]));
  const hurt = (p) => s.castaways[PLAYERS.indexOf(p) * 3 + 2].id;
  const IR = S.IrLogic;
  for (const n of [1, 2]) night(s, n, ["ann", "bo"]);
  for (const p of PLAYERS) assert.equal(IR.placeProblem(s, p, hurt(p)), null, "before the seeds anyone may");
  assert.equal(IR.place(s, "cy", hurt("cy")), null);
  night(s, 3, ["ann", "bo"]);
  const seeds = S.MatchupLogic.run(s).seeds;
  assert.equal(seeds.includes("cy"), false);
  const LOCK = "Out of the playoffs: no more roster moves";
  assert.equal(IR.doneProblem(s, seeds[0]), null);
  assert.equal(IR.placeProblem(s, seeds[0], hurt(seeds[0])), null);
  assert.equal(IR.placeProblem(s, "di", hurt("di")), LOCK);
  assert.equal(IR.backProblem(s, "cy", hurt("cy"), null), LOCK);
  assert.equal(IR.dropProblem(s, "cy", hurt("cy")), LOCK);
  assert.deepEqual([...IR.onNow(s, "cy")], [hurt("cy")], "whoever's there stays there");
});

test("a cut seat and a pool's lives gone: done, with nothing asked", () => {
  const cut = league({ preset: "weekly-lineup", rank: { by: "standing", cut: [{ at: { episode: 2 }, out: 1 }] } });
  night(cut, 1, ["ann", "bo", "cy"]);
  assert.equal(seatDone(cut, "di"), null);
  night(cut, 2, ["ann", "bo", "cy"]);
  assert.equal(seatDone(cut, "di"), "cut");
  assert.deepEqual(asked(cut, "di", 2).filter((k) => k !== "results"), []);
  const pool = league({ preset: "survival-pool", score: { by: "survive", means: "staysIn", points: 1, lives: 1 } });
  S.setPickEmPick(pool, ep(pool, 1).id, "ann", pool.castaways[0].id);
  S.setPickEmPick(pool, ep(pool, 1).id, "bo", pool.castaways[1].id);
  S.addElimination(pool, ep(pool, 1).id, pool.castaways[0].id, "Voted Out");
  assert.equal(seatDone(pool, "ann"), "lives");
  assert.equal(seatDone(pool, "bo"), null);
  assert.equal(asked(pool, "ann", 1).includes("pick"), false);
});

test("the row for someone out: how far they went, beside the place, on every state", () => {
  const w = M.leadWords({ lead: "head-to-head", seats: [{ name: "Riley", place: 4, value: 3, you: true, record: { wins: 3, losses: 4, ties: 2 } }], match: { next: null, bye: null, round: null, out: true, last: null, run: { how: "out", round: "Semifinal", score: null, level: false } } });
  assert.equal(w.chip, "Out"); // alone on the watch along's chip
  assert.deepEqual(M.cardWords(w, { life: "final", line: "Finale next" }, { place: 4 }), { chip: "4th", fact: "Out in the semifinal", won: false });
  assert.deepEqual(M.cardWords(w, { life: "mid", line: "" }, { place: 4 }), { chip: "4th", fact: "Out in the semifinal", won: false });
  assert.equal(w.line, "Out in the semifinal");
  // A pool's lives gone, the same form: the place in the column, how it went and who's left beside it.
  const seat = (name, place, lives, you) => ({ name, place, value: 3, lives, you: !!you, out: lives === 0 });
  const p = M.leadWords({ lead: "still-in", seats: [seat("Alex", 1, 2), seat("Riley", 2, 1), seat("Jordan", 4, 0, true)] });
  assert.equal(p.chip, "Out");
  assert.deepEqual(M.cardWords(p, { life: "final", line: "Finale next" }, { place: 4 }), { chip: "4th", fact: "Out of lives · 2 still in", won: false });
});

test("a game that ended before its season asks nobody for the next episode, once your mark has seen it end", () => {
  const cut = league({ preset: "weekly-lineup", rank: { by: "standing", cut: [{ at: { every: 1 }, out: 1 }] } });
  night(cut, 1, ["ann", "bo", "cy"]);
  assert.ok(asked(cut, "ann", 1).includes("lineup"));
  night(cut, 2, ["ann", "bo"]);
  night(cut, 3, ["ann"]);
  assert.equal(S.gameOver(cut), true);
  assert.deepEqual(asked(cut, "ann", 3).filter((k) => k !== "results"), []);
  // Behind: nothing says it ended until they've seen it. With no lineup standing they're asked for one, ended or not.
  for (const e of cut.episodes) delete e.lineups;
  assert.ok(asked(cut, "ann", 2).includes("lineup"));
});

test("behind, a lineup short because somebody went home isn't said: that they went home is the news", () => {
  const s = league({ preset: "weekly-lineup" });
  night(s, 1, ["ann"]);
  S.setActiveRosterLineup(s, ep(s, 2).id, "ann", [s.castaways[0].id, s.castaways[1].id]);
  night(s, 2, ["bo"]);
  S.ensureEpisodeNumber(s, 3, false);
  // Up to date: the places still empty are counted.
  assert.match(actionItems(s, "ann", 2).find((i) => i.kind === "lineup")?.text ?? "", /empty slot/);
  // An episode behind, with a lineup that carries over: nothing.
  assert.equal(asked(s, "ann", 1).includes("lineup"), false);
  // None ever set: asked for one, with no count.
  for (const e of s.episodes) delete e.lineups;
  assert.equal(actionItems(s, "ann", 1).find((i) => i.kind === "lineup")?.text, "Set your episode 3 lineup");
});
