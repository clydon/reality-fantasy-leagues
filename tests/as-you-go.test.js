// Somebody of yours is out: pick someone new, as you go (StateLogic.AsYouGoLogic; docs/design-round/replacements-build.md, slice 2): a show's game with
// shared teams has no waiver weeks. A place is its seat's to fill once they've seen the episode that emptied it, till their next one starts; whoever
// forgets gets the best one free; a pick only ever counts from the seat's next episode. Live, late, and at your own pace on a season that's finished.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const Bots = require("../src/lib/game/bot-logic.js");
const A = S.AsYouGoLogic;
const W = S.WaiverLogic;
const G = S.GhostLogic;

const HOUR = 3600e3;
const T0 = Date.parse("2026-10-15T14:00:00Z");
const airs = (n) => T0 + (n - 3) * 7 * 24 * HOUR - 2 * HOUR; // Episode 3 aired two hours before T0, 4 is a week later
const cast = Array.from({ length: 14 }, (_, i) => `c${i}`);
// Ann and Bo share c0 and c1; Cy has none of them. Five each, three play.
const TEAMS = { ann: ["c0", "c1", "c2", "c3", "c4"], bo: ["c0", "c1", "c5", "c6", "c7"], cy: ["c8", "c9", "c10", "c3", "c4"] };

/** A Weekly Lineup on Survivor, shared teams of five, three playing. `out`: { episode: [who left] }; `points`: { episode: [[who, moment]] }; `through`: the
 *  last episode with results. */
function league({ out = {}, points = {}, through = 0, settings = {}, bot = null, airing = true, lineups = true } = {}) {
  const s = S.migrateLeagueState({
    settings: {
      leagueTypeId: "active-roster", showFormat: "survivor", ownershipMode: "shared", startEpisode: 1, activeSlots: 3, benchSlots: 2, benchFill: 1, setupComplete: true,
      replaceRule: "always", waiverWindows: { schedule: "manual", every: 3, swaps: 0 }, autoFill: true, waiverFeel: "balanced", ...settings,
    },
    players: Object.keys(TEAMS).map((id) => ({ id, name: id, color: "#000", active: true, ...(id === bot ? { automated: true } : {}) })),
    draftOrder: Object.keys(TEAMS),
    castaways: cast.map((id) => ({ id, name: id, status: "active", placementOrder: null, exitMethod: null, exitEpisodeId: null, acquiredVia: "draft", ownerIds: Object.keys(TEAMS).filter((p) => TEAMS[p].includes(id)) })),
    episodes: Array.from({ length: 10 }, (_, i) => ({
      id: `ep${i + 1}`, number: i + 1, events: [], scoringEvents: [], bets: [], picks: [], lineups: {}, ...(airing ? { airsAt: new Date(airs(i + 1)).toISOString() } : {}),
    })),
  });
  if (lineups) for (const id of Object.keys(TEAMS)) s.episodes[0].lineups[id] = TEAMS[id].slice(0, 3);
  for (let n = 1; n <= through; n++) play(s, n, out[n], points[n]);
  return s;
}
/** An episode's results: who left, and what was scored (nobody: it says so). */
function play(s, n, out = [], points = []) {
  for (const [who, what] of points) assert.ok(S.addScoringEvent(s, `ep${n}`, what, who), what);
  for (const who of out) S.addElimination(s, `ep${n}`, who, "Voted Out");
  if (!out.length && !points.length) S.setNoExit(s, `ep${n}`, true);
}
const own = (s, who) => s.castaways.filter((c) => c.ownerIds.includes(who)).map((c) => c.id).sort();
const lineup = (s, n, who) => S.ActiveRosterLogic.lineupFor(s, s.episodes.find((e) => e.number === n).id, who);
const total = (s, who) => S.computeScores(s).find((r) => r.playerId === who).total;
/** A seat's points for each episode to `n`, on the league as it stands. */
const perEpisode = (s, who, n) => Array.from({ length: n }, (_, i) => S.ActiveRosterLogic.episodeScore(s, s.episodes[i], who).total);
const picked = (r) => (assert.equal(r.error, undefined, r.error), r.tx);
const WIN = "individualImmunity";
/** What a win comes to at this show's own table. */
const WON = (() => {
  const s = league({ through: 1, points: { 1: [["c0", WIN]] } });
  return W.castawayPoints(s, "c0");
})();

test("which games: a show's with shared teams that replaces as people leave, or has swaps; the rest keep their weeks", () => {
  const on = (settings) => A.on(league({ settings }));
  assert.equal(on({}), true);
  assert.equal(on({ replaceRule: "whenShort" }), true);
  assert.equal(on({ replaceRule: "never" }), false, "nothing to do");
  assert.equal(on({ replaceRule: "never", waiverWindows: { schedule: "every", every: 3, swaps: 1 } }), true, "swaps alone");
  assert.equal(on({ replaceRule: "windows", waiverWindows: { schedule: "every", every: 3, swaps: 1 } }), false, "in windows: weeks");
  assert.equal(on({ waiverStartPhase: "merged" }), false, "waits for the merge: weeks");
  assert.equal(on({ ownershipMode: "exclusive" }), false, "one of a kind: weeks");
  // No week ever opens, and nobody can open one.
  const s = league({ through: 3, out: { 3: ["c0"] } });
  assert.equal(W.due(s, T0), null);
  assert.match(W.openWindow(s, 1, T0).error, /nothing to open/);
  assert.equal(W.current(s), null);
});

test("live: a place opens with the results, a pick is theirs at once, two people can have the same one, and it counts from the next episode", () => {
  const s = league({ through: 3, out: { 3: ["c0"] }, points: { 1: [["c0", WIN]], 2: [["c9", WIN]], 3: [["c1", WIN], ["c11", WIN]] } });
  const was = { ann: perEpisode(s, "ann", 3), bo: perEpisode(s, "bo", 3), cy: perEpisode(s, "cy", 3) };
  assert.deepEqual(A.window(s, "ann", null, T0), { after: 3, until: new Date(airs(4)).toISOString(), watch: false });
  assert.deepEqual(A.open(s, "ann", 3), { count: 1, lossIds: ["c0"], outIds: ["c0"] });
  assert.equal(A.open(s, "cy", 3).count, 0, "nobody of Cy's is out");
  // The best one free by then, the same one the app would bring in: c9's three points, and c11's, tie; c9 is Cy's too, and anybody can have anybody.
  const best = A.nextBest(A.copyAt(s, "ann", 3), "ann", 3, "c0");
  assert.ok(["c9", "c11"].includes(best));
  const tx = picked(A.take(s, "ann", 3, "c0", "c11"));
  assert.deepEqual([tx.via, tx.episode, tx.seen, tx.periodId], ["pick", 3, undefined, undefined]);
  assert.deepEqual(own(s, "ann"), ["c1", "c11", "c2", "c3", "c4"]);
  assert.equal(A.open(s, "ann", 3).count, 0);
  picked(A.take(s, "bo", 3, "c0", "c11"));
  assert.deepEqual(own(s, "bo"), ["c1", "c11", "c5", "c6", "c7"]);
  // In the place they came in for, in the lineup too; the rest as it was.
  assert.deepEqual(lineup(s, 4, "ann"), ["c11", "c1", "c2"]);
  for (const who of ["ann", "bo", "cy"]) assert.deepEqual(perEpisode(s, who, 3), was[who], `${who}'s first three episodes stand`);
  play(s, 4, [], [["c11", WIN]]);
  assert.equal(perEpisode(s, "ann", 4)[3], WON);
});

test("changing your mind: another tap changes it, they can be taken back, and nobody else's is touched, in any order", () => {
  const s = league({ through: 3, out: { 3: ["c0"] } });
  picked(A.take(s, "ann", 3, "c0", "c11"));
  picked(A.take(s, "bo", 3, "c0", "c12"));
  picked(A.take(s, "ann", 3, "c0", "c13"));
  assert.deepEqual(own(s, "ann"), ["c1", "c13", "c2", "c3", "c4"]);
  assert.equal(s.midSeason.log.filter((x) => x.playerId === "ann").length, 1, "one move, not two");
  // Whoever just came in is changed, not swapped away.
  picked(A.take(s, "ann", 3, "c13", "c11"));
  assert.deepEqual(own(s, "ann"), ["c1", "c11", "c2", "c3", "c4"]);
  // Taken back, one after the other: both places are open again, whoever filled theirs last.
  assert.equal(A.giveBack(s, "ann", 3, "c11").addedCastawayId, "c11");
  assert.equal(A.giveBack(s, "bo", 3, "c0").addedCastawayId, "c12");
  assert.equal(A.open(s, "ann", 3).count, 1);
  assert.equal(A.open(s, "bo", 3).count, 1);
  assert.deepEqual(own(s, "ann"), ["c0", "c1", "c2", "c3", "c4"]);
  assert.equal(s.midSeason.log.length, 0);
  assert.equal(A.giveBack(s, "ann", 3, "c0"), null, "nothing left to take back");
});

test("what's refused: somebody who's out, yours already, somebody still in with no swaps, a place that isn't there; and nothing moves", () => {
  const s = league({ through: 3, out: { 2: ["c13"], 3: ["c0"] } });
  const before = JSON.stringify(s);
  assert.match(A.take(s, "ann", 3, "c0", "c13").error, /is out/);
  assert.match(A.take(s, "ann", 3, "c0", "c2").error, /on this team already/);
  assert.match(A.take(s, "ann", 3, "c1", "c11").error, /no swaps/);
  assert.match(A.take(s, "cy", 3, "c8", "c11").error, /no swaps/);
  assert.match(A.take(s, "cy", 3, "c0", "c11").error, /aren’t|not on this team/);
  assert.equal(JSON.stringify(s), before);
});

test("live: whoever forgets gets the best one free as the next one airs, once; late, before they've watched it, they can still change that", () => {
  const s = league({ through: 3, out: { 3: ["c0"] }, points: { 2: [["c12", WIN]] } });
  assert.equal(W.due(s, airs(4) - HOUR), null, "not a minute early");
  assert.equal(W.due(s, airs(4) + HOUR), "fill");
  picked(A.take(s, "bo", 3, "c0", "c11"));
  const made = A.fill(s, airs(4) + HOUR);
  assert.deepEqual(made.map((x) => [x.playerId, x.addedCastawayId, x.via, x.episode, x.seen]), [["ann", "c12", "auto", 3, undefined]]);
  assert.equal(W.due(s, airs(4) + HOUR), null, "done");
  // Ann hasn't watched Episode 4: her turn's still open, results or not, and a change counts for it as if it had been made in time.
  play(s, 4, [], [["c12", WIN], ["c13", WIN], ["c13", "idolFound"]]);
  const app = perEpisode(s, "ann", 4)[3];
  assert.equal(app, W.castawayPoints(s, "c12") - WON, "with whoever the app brought in");
  assert.deepEqual(A.window(s, "ann", 3, airs(4) + 3 * HOUR), { after: 3, until: new Date(airs(5)).toISOString(), watch: true });
  picked(A.take(s, "ann", 3, "c0", "c13"));
  assert.ok(perEpisode(s, "ann", 4)[3] > app, "hers, as if on time");
  // Watched it, or said she's started: closed. And a strict game closes for everybody as it airs.
  assert.equal(A.window(s, "ann", 4, airs(4) + 3 * HOUR).after, 4);
  G.lockIn(s, "bo", 4, new Date(airs(4) + HOUR).toISOString());
  assert.equal(A.window(s, "bo", 3, airs(4) + 3 * HOUR), null);
  const strict = league({ through: 3, out: { 3: ["c0"] }, settings: { lockAtAir: true } });
  assert.equal(A.window(strict, "ann", 3, airs(4) + HOUR), null);
});

test("the app filling a place after the episode's results are in never moves that episode's points", () => {
  const s = league({ through: 3, out: { 3: ["c0"] }, points: { 2: [["c12", WIN]] } });
  play(s, 4, [], [["c12", WIN]]);
  const was = perEpisode(s, "ann", 4);
  const [tx] = A.fill(s, airs(4) + 5 * HOUR);
  assert.deepEqual([tx.addedCastawayId, tx.episode, tx.seen], ["c12", 3, 4]);
  assert.deepEqual(perEpisode(s, "ann", 4), was);
  assert.deepEqual(lineup(s, 5, "ann").includes("c12"), true, "they're in from the next one");
});

test("only when short: nothing to do till a team can't play its number, then back up to it", () => {
  const s = league({ through: 3, out: { 1: ["c0"], 2: ["c1"] }, settings: { replaceRule: "whenShort" } });
  assert.equal(A.open(s, "ann", 3).count, 0, "three left, and three play");
  play(s, 4, ["c2"]);
  assert.deepEqual(A.open(s, "ann", 4), { count: 1, lossIds: ["c2"], outIds: ["c0", "c1", "c2"] }, "the one who's just gone");
  picked(A.take(s, "ann", 4, "c2", "c11"));
  assert.equal(A.open(s, "ann", 4).count, 0);
  assert.match(A.take(s, "ann", 4, "c0", "c12").error, /nobody to replace/);
});

test("swaps, where a game has them: the same move for somebody still in, so many every so many episodes from the seat's own last one", () => {
  const s = league({ through: 3, settings: { waiverWindows: { schedule: "every", every: 3, swaps: 1 } } });
  assert.equal(A.swapsLeft(s, "ann", 3), 1);
  const tx = picked(A.take(s, "ann", 3, "c1", "c11"));
  assert.deepEqual([tx.type, tx.via], ["trade", "pick"]);
  assert.equal(A.swapsLeft(s, "ann", 3), 0);
  assert.match(A.take(s, "ann", 3, "c2", "c12").error, /used your swaps/);
  assert.deepEqual(lineup(s, 4, "ann"), ["c0", "c11", "c2"], "in the place the other one had");
  // Changed, or taken back: it's the one swap still.
  picked(A.take(s, "ann", 3, "c1", "c12"));
  assert.equal(A.swapsLeft(s, "ann", 3), 0);
  A.giveBack(s, "ann", 3, "c1");
  assert.equal(A.swapsLeft(s, "ann", 3), 1);
  picked(A.take(s, "ann", 3, "c1", "c11"));
  play(s, 4);
  play(s, 5);
  assert.equal(A.swapsLeft(s, "ann", 5), 0);
  play(s, 6);
  assert.equal(A.swapsLeft(s, "ann", 6), 1, "three episodes on");
  // Only a window by hand: there are no windows, so there are no swaps.
  assert.equal(A.swaps(league({ settings: { waiverWindows: { schedule: "manual", every: 3, swaps: 2 } } })), null);
});

test("nobody left to pick: said, and never asked", () => {
  const s = league({ through: 3, out: { 2: ["c5", "c6", "c7", "c8", "c9", "c10", "c11", "c12"], 3: ["c0", "c13"] } });
  assert.deepEqual(A.open(s, "ann", 3), { count: 0, lossIds: [], outIds: [], nobodyFree: true });
  assert.match(A.take(s, "ann", 3, "c0", "c13").error, /Nobody’s left to pick/);
  assert.ok(!A.unfilled(s, airs(4) + HOUR).some((x) => x.playerId === "ann"));
});

// ---- At your own pace, on a season that's finished ----

/** The same season with all its results in, everybody at their own pace from Episode 1, each seat at `marks`. */
function paced({ out, points, marks, settings, bot = null }) {
  const s = league({ through: 10, out, points, settings, bot, airing: false });
  G.paceAll(s, 1);
  for (const [who, n] of Object.entries(marks)) s.players.find((p) => p.id === who).lateJoin = { startEpisode: 1, catchingUp: n < 10, seenThrough: n };
  return s;
}
const OUT = { 2: ["c13"], 5: ["c0"], 7: ["c11"], 8: ["c1"], 10: ["c2"] };
const POINTS = { 1: [["c0", WIN]], 3: [["c11", WIN]], 4: [["c12", WIN]], 6: [["c11", WIN], ["c1", WIN]], 7: [["c12", WIN]], 9: [["c12", WIN]] };

test("at your own pace: nothing runs when the game's made; each place is there when its seat gets to it, filled from whoever's in then", () => {
  const s = paced({ out: OUT, points: POINTS, marks: { ann: 5, bo: 4, cy: 10 } });
  assert.equal(W.due(s, T0), null, "no week, whatever the season has played");
  assert.deepEqual(A.window(s, "ann", 5, T0), { after: 5, until: null, watch: true });
  assert.deepEqual(A.open(s, "ann", 5).lossIds, ["c0"], "not c1, who goes in 8");
  assert.equal(A.open(s, "bo", 4).count, 0, "Bo hasn't got there");
  const was = perEpisode(s, "ann", 5);
  // c11 is still in as far as Ann knows (they go in 7), so they can be picked; c13 went in 2.
  assert.match(A.take(s, "ann", 5, "c0", "c13").error, /is out/);
  const tx = picked(A.take(s, "ann", 5, "c0", "c11"));
  assert.deepEqual([tx.episode, tx.seen], [5, undefined], "at Ann's own episode, never the season's last");
  assert.deepEqual(perEpisode(s, "ann", 5), was, "Episodes 1 to 5 stand");
  assert.deepEqual(lineup(s, 6, "ann"), ["c11", "c1", "c2"]);
  assert.equal(perEpisode(s, "ann", 6)[5], 2 * WON, "and they count from 6");
  // Bo's own copy, an episode behind, says nothing of it: Ann's team there is as it was, and nobody has gone.
  const bo = G.viewFor(s, "bo", 4);
  assert.deepEqual(own(bo, "ann"), ["c0", "c1", "c2", "c3", "c4"]);
  assert.equal(S.getCastaway(bo, "c0").status, "active");
  assert.equal((bo.midSeason.log || []).length, 0);
  // Started watching Episode 6: closed.
  G.lockIn(s, "ann", 6, new Date(T0).toISOString());
  assert.equal(A.window(s, "ann", 5, T0), null);
});

test("at your own pace: moving on without picking brings in the best one free, as each episode starts; what they did later is never read", () => {
  const s = paced({ out: OUT, points: POINTS, marks: { ann: 5, bo: 5, cy: 5 } });
  // c11 and c12 have three each by Episode 5, whatever they do after it.
  const [tx] = A.moveOn(s, "ann", 5, 6);
  assert.ok(["c11", "c12"].includes(tx.addedCastawayId));
  assert.deepEqual([tx.via, tx.episode, tx.seen], ["auto", 5, undefined]);
  s.players.find((p) => p.id === "ann").lateJoin.seenThrough = 6;
  // A jump to the end fills each as it comes: c1 goes in 8, and whoever came in for c0 may have gone in 7.
  const made = A.moveOn(s, "ann", 6, 10);
  assert.ok(made.every((x) => x.via === "auto" && x.episode >= 6 && x.episode <= 9));
  assert.ok(made.some((x) => x.droppedCastawayId === "c1" && x.episode === 8));
  assert.deepEqual(A.open(s, "ann", 9).count, 0);
});

test("a game whose weeks had run ahead of everybody: moves nobody's reached are taken back, the rest stand, and no point played moves", () => {
  // As it was till now: the weeks ran on the season as it stood, so seats at Episode 5 have moves from 8 and 9 (BACKLOG 130).
  const s = paced({ out: OUT, points: POINTS, marks: { ann: 5, bo: 5, cy: 5 } });
  const week = (n, who, add, drop) => {
    const tx = S.MidSeasonLogic.applyPickup(s, who, add, drop, { via: "waivers", periodId: `wv${n}`, episode: n, at: new Date(T0).toISOString(), onTime: true });
    s.midSeason.waivers.periods.push({ id: `wv${n}`, episode: n, openedAt: "", processAt: null, closesAt: null, phase: "closed", window: false, swaps: 0, addDrop: false, claimsIn: [], autoFills: [], run: { at: "", by: "schedule", orderBefore: [], orderAfter: [], results: [{ playerId: who, kind: "pickup", outcome: "got", castawayId: add, droppedCastawayId: drop, passed: [], txId: tx.id }] } });
    return tx;
  };
  s.midSeason.waivers = { periods: [] };
  week(5, "bo", "c12", "c0");
  week(8, "bo", "c3", "c1");
  week(8, "ann", "c12", "c1");
  const was = ["ann", "bo", "cy"].map((who) => perEpisode(s, who, 5));
  assert.equal(A.takeBackAhead(s), 2);
  assert.deepEqual(s.midSeason.log.map((x) => [x.playerId, x.episode]), [["bo", 5]]);
  assert.deepEqual(s.midSeason.waivers.periods.map((p) => p.episode), [5]);
  assert.deepEqual(own(s, "bo"), ["c1", "c12", "c5", "c6", "c7"]);
  assert.deepEqual(["ann", "bo", "cy"].map((who) => perEpisode(s, who, 5)), was);
  assert.equal(A.takeBackAhead(s), 0, "once");
  // And Ann, never asked, is asked now.
  assert.equal(A.open(s, "ann", 5).count, 1);
});

test("a computer player picks as it catches up, never ahead of anybody, and live as the results come in; twice changes nothing", () => {
  const s = paced({ out: OUT, points: POINTS, marks: { ann: 4, bo: 4, cy: 4 }, bot: "bo" });
  Bots.catchUpTo(s, 5);
  const at5 = s.midSeason.log.filter((x) => x.playerId === "bo");
  assert.deepEqual(at5.map((x) => [x.droppedCastawayId, x.episode, x.via]), [["c0", 5, "pick"]]);
  assert.equal(Bots.catchUpTo(s, 5), 0);
  Bots.catchUpTo(s, 9);
  assert.ok(s.midSeason.log.filter((x) => x.playerId === "bo").every((x) => x.episode <= 9));
  assert.equal(A.open(s, "bo", 9).count, 0);
  const live = league({ through: 3, out: { 3: ["c0"] }, bot: "bo", airing: false });
  assert.ok(Bots.hasWork(live));
  Bots.run(live);
  assert.equal(A.open(live, "bo", 3).count, 0);
  assert.equal(A.open(live, "ann", 3).count, 1, "a person's is theirs");
  assert.equal(Bots.hasWork(live), false);
});

test("somebody who comes back before you've picked is yours still; once you have, whoever came in stays", () => {
  const s = league({ through: 3, out: { 3: ["c0"] } });
  picked(A.take(s, "bo", 3, "c0", "c11"));
  S.setNoExit(s, "ep4", true);
  assert.ok(S.addReturn(s, "ep4", "c0"));
  assert.equal(A.open(s, "ann", 4).count, 0, "their place closes");
  assert.ok(own(s, "ann").includes("c0"));
  assert.ok(!own(s, "bo").includes("c0") && own(s, "bo").includes("c11"));
});

test("a week that was open as the game went over to this has its claims taken, then it's as you go", () => {
  const s = league({ through: 3, out: { 3: ["c0"] } });
  s.midSeason.waivers = { periods: [{ id: "wv1", episode: 3, openedAt: new Date(T0).toISOString(), processAt: null, closesAt: null, phase: "open", window: false, swaps: 0, addDrop: false, claimsIn: ["ann"], run: null, autoFills: [] }] };
  assert.equal(W.due(s, T0 + HOUR), "process");
  W.process(s, { ann: { pairs: [{ addId: "c11", dropId: "c0" }] } }, { now: T0 + HOUR });
  assert.equal(W.due(s, T0 + HOUR), "close");
  W.close(s, T0 + HOUR);
  assert.equal(W.due(s, T0 + HOUR), null);
  assert.ok(own(s, "ann").includes("c11"));
  assert.equal(A.open(s, "bo", 3).count, 1, "Bo's place is still there to fill");
});

test("a lineup that's always full stays full in a game played live, somebody new or not", () => {
  const s = league({ through: 0, settings: { replaceRule: "never" } });
  s.episodes = s.episodes.slice(0, 1);
  play(s, 1, ["c0"]);
  S.ensureNextEpisode(s);
  assert.deepEqual(lineup(s, 2, "ann"), ["c1", "c2", "c3"], "the bench has the place, as at your own pace");
});
