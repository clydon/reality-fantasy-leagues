// A game's table at your own moment on one of its games (src/lib/sports/moment-table.ts; lane 6 part 33, the NFL live test's bug 3):
// what this game put in each total comes back out until your clock reaches its final; before it's settled the server's table stands.
// No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { tableAtMoment } = jiti("../src/lib/sports/moment-table.ts");

const rows = [
  { playerId: "ann", name: "Ann", total: 5 },
  { playerId: "bo", name: "Bo", total: 4 },
  { playerId: "cy", name: "Cy", total: 3 },
];
const brief = (t) => t.map((r) => `${r.rank} ${r.playerId} ${r.total}`);

test("settled live, behind on your clock: the game's points come back out, places from what's left", () => {
  // Bo and Cy picked the winner (1 point each); Ann didn't. Live, Ann leads by one; at your moment, before the final, Ann by two.
  const counted = { ann: 0, bo: 1, cy: 1 };
  assert.deepEqual(brief(tableAtMoment(rows, counted, false)), ["1 ann 5", "2 bo 3", "3 cy 2"]);
  // Your clock reaches the final: the server's table, as live has it.
  assert.deepEqual(brief(tableAtMoment(rows, counted, true)), ["1 ann 5", "2 bo 4", "3 cy 3"]);
});

test("nothing counted yet (the game's question isn't settled live): the server's table is your moment's", () => {
  assert.deepEqual(brief(tableAtMoment(rows, null, false)), ["1 ann 5", "2 bo 4", "3 cy 3"]);
});

test("level people share a place; a seat the game didn't count keeps its total; tenths kept as the table's", () => {
  const t = tableAtMoment([...rows, { playerId: "di", name: "Di", total: 2.5 }], { ann: 2, bo: 1, di: 0.3 }, false);
  assert.deepEqual(brief(t), ["T1 ann 3", "T1 bo 3", "T1 cy 3", "4 di 2.2"]);
  assert.deepEqual(t.map((r) => r.place), [1, 1, 1, 4]);
  assert.equal(t[0].name, "Ann", "each row keeps its own fields");
});

test("the bell's hold (behindAt): your clock short of the final holds it; past it, live, or no clock of yours, it's told", () => {
  const { behindAt } = jiti("../src/lib/sports/moment-table.ts");
  const now = 10_000_000;
  const final = now - 30 * 60_000;
  // A quarter behind and running: your moment is 45 minutes ago, the final 30 minutes ago.
  assert.equal(behindAt({ mode: "synced", at: now - 60 * 60_000, wall: now - 15 * 60_000, running: true }, null, final, now), true);
  // Paused an hour back: still short. Running from 40 minutes back with 5 to make up: past it.
  assert.equal(behindAt({ mode: "synced", at: now - 60 * 60_000, wall: now - 15 * 60_000, running: false }, null, final, now), true);
  assert.equal(behindAt({ mode: "synced", at: now - 45 * 60_000, wall: now - 40 * 60_000, running: true }, null, final, now), false);
  // Live, or nothing kept: told.
  assert.equal(behindAt({ mode: "live" }, null, final, now), false);
  assert.equal(behindAt(null, null, final, now), false);
  // No clock kept but a place left on your own clock: its moment, running on.
  assert.equal(behindAt(null, { mode: "synced", moment: now - 50 * 60_000, wall: now - 10 * 60_000, running: true }, final, now), true);
  // A game not final yet: behind while the clock's yours.
  assert.equal(behindAt({ mode: "synced", at: now - 60_000, wall: now, running: true }, null, null, now), true);
});

test("a one-game game's share at your moment (if it ended now) goes in where it isn't counted for you yet; counted at your final", () => {
  // Nothing counted live yet; at your moment Bo's and Cy's side leads (1 point each if it ended now).
  assert.deepEqual(brief(tableAtMoment(rows, null, false, { bo: 1, cy: 1 })), ["T1 ann 5", "T1 bo 5", "3 cy 4"]);
  // Counted live (Ann's side won), behind on your clock with Bo's side ahead: live's taken out, your moment's put in.
  assert.deepEqual(brief(tableAtMoment(rows, { ann: 1 }, false, { bo: 1 })), ["1 bo 5", "2 ann 4", "3 cy 3"]);
  // At your final: what's counted stands, the share's not added again.
  assert.deepEqual(brief(tableAtMoment(rows, { ann: 1 }, true, { ann: 1 })), ["1 ann 5", "2 bo 4", "3 cy 3"]);
});

test("Squares' pay held for your own clock: kept till the next period's first play shows on your clock, new from then (lane 6 part 34)", () => {
  const { periodEndAt, shownAt } = jiti("../src/lib/sports/moment-table.ts");
  const t0 = Date.parse("2026-12-21T01:00:00Z");
  const iso = (min) => new Date(t0 + min * 60_000).toISOString();
  const plays = [
    { at: iso(0), period: 1 },
    { at: iso(40), period: 1 },
    { at: iso(44), period: 2 },
    { at: iso(95), period: 2 },
    { at: iso(120), period: 3 },
    { at: null, period: 4 },
    { at: iso(200), period: 4, final: true },
  ];
  // The 1st quarter's end shows at the 2nd's first play; the half's (period 2) at the 3rd's; one not begun yet, none.
  assert.equal(periodEndAt(plays, 1), t0 + 44 * 60_000);
  assert.equal(periodEndAt(plays, 2), t0 + 120 * 60_000);
  assert.equal(periodEndAt(plays, 4), null, "the final's correction is no period's start");
  assert.equal(periodEndAt([...plays].reverse(), 1), t0 + 44 * 60_000, "in any order");
  const until = { event: "e1", at: t0 + 44 * 60_000 };
  const kept = t0 + 50 * 60_000;
  // Your clock running 30 minutes behind: at the 1st quarter's 26th minute now, so the pay waits.
  const behind = (moment, wall, at) => ({ moment, reached: (m) => wall + (m - at) });
  assert.equal(shownAt(kept, until, behind(t0 + 26 * 60_000, kept, t0 + 20 * 60_000)), null);
  // Past it: shown from when your clock got there (a running clock: kept at wall 50 at moment 20, reached 44 at wall 74).
  assert.equal(shownAt(kept, until, behind(t0 + 50 * 60_000, kept, t0 + 20 * 60_000)), t0 + 74 * 60_000);
  // Never before it was kept; live or no place (no moment of yours), or no hold: when it was kept.
  assert.equal(shownAt(kept, until, behind(t0 + 60 * 60_000, t0, t0)), kept);
  assert.equal(shownAt(kept, until, undefined), kept);
  assert.equal(shownAt(kept, null, behind(0, 0, 0)), kept);
});

test("a final you were behind on waits in the bell till you catch up, or the next morning (lane 6 part 65)", () => {
  const w = { events: ["1", "2"], morning: 900 };
  const { waitedAt } = jiti("../src/lib/sports/moment-table.ts");
  const all = (ids) => (e) => ids.includes(e);
  assert.equal(waitedAt(100, w, all(["1"]), () => null, 500), null, "behind on one of its games");
  assert.deepEqual(waitedAt(100, w, all([]), (e) => ({ 1: 300, 2: 450 })[e], 500), { at: 450, waiting: false }, "caught up: new from the last one");
  assert.deepEqual(waitedAt(100, w, all(["1"]), () => null, 1000), { at: 900, waiting: true }, "still behind the next morning: that it's there to see");
  assert.deepEqual(waitedAt(100, w, all([]), () => 1500, 1600), { at: 900, waiting: false }, "caught up after it: the same line, where it was");
  assert.deepEqual(waitedAt(100, w, all([]), () => null, 500), { at: 100, waiting: false }, "live again");
});

test("a week's Pick'em at your moment: the slate's tally over the finals you've seen, this game at your moment (lane 6 part 34)", () => {
  const { weekShare, tableAtMoment } = jiti("../src/lib/sports/moment-table.ts");
  // Three games: g1 final (BUF won), g2 final (DAL won) but held for you, g3 this game, on now.
  const week = {
    games: [
      { id: "g1", winner: "BUF" },
      { id: "g2", winner: "DAL" },
      { id: "g3", winner: null },
    ],
    picks: [
      { playerId: "ann", picks: { g1: "BUF", g2: "NYG", g3: "KC" }, times: {} },
      { playerId: "bo", picks: { g1: "MIA", g2: "DAL", g3: "PHI" }, times: {} },
      { playerId: "cy", picks: { g1: "BUF", g2: "DAL" }, times: {} },
    ],
  };
  const seen = (id) => id === "g1";
  // KC ahead at your moment: Ann 2 (g1, g3), Cy 1 (g1), Bo 0 (g2 is held, so his DAL isn't counted).
  assert.deepEqual(weekShare(week, 1, "g3", "KC", seen), { ann: 2, bo: 0, cy: 1 });
  // Level or not begun at your moment: this game counts for nobody yet. Every final seen: g2 counts too.
  assert.deepEqual(weekShare(week, 1, "g3", null, () => true), { ann: 1, bo: 1, cy: 2 });
  // A week worth 2 a pick, ranked by confidence: each right pick its weight.
  const ranked = { ...week, picks: week.picks.map((p, i) => ({ ...p, times: Object.fromEntries(Object.keys(p.picks).map((g, j) => [g, i + j + 1])) })) };
  assert.deepEqual(weekShare(ranked, 2, "g3", "KC", seen), { ann: 2 * 1 + 2 * 3, bo: 0, cy: 2 * 3 });
  // Into the table: everyone at 0 live (the engine counts the week at its last final), places from the tally at your moment.
  const rows = [{ playerId: "ann", total: 0 }, { playerId: "bo", total: 0 }, { playerId: "cy", total: 0 }];
  assert.deepEqual(tableAtMoment(rows, null, false, weekShare(week, 1, "g3", "KC", seen)).map((r) => `${r.rank} ${r.playerId} ${r.total}`), ["1 ann 2", "2 cy 1", "3 bo 0"]);
});

test("the watch along's week share (weekAtMoment): the tally before the engine counts; this game alone after; nothing before anything's begun or seen", () => {
  const { weekAtMoment } = jiti("../src/lib/sports/moment-table.ts");
  const momentShare = (m, _rows, at, seen, event) => weekAtMoment(m.week, m.points, m.counted, event, at, seen);
  const week = { games: [{ id: "g1", league: "football/nfl", at: null, state: "post", final: true, called: null, winner: "BUF" }, { id: "g3", league: "football/nfl", at: null, state: "in", final: false, called: null, winner: null }], picks: [{ playerId: "ann", picks: { g1: "BUF", g3: "KC" }, times: {} }, { playerId: "bo", picks: { g1: "MIA", g3: "PHI" }, times: {} }] };
  const m = { kind: "week", games: 16, picks: [], points: 1, named: null, week, counted: null };
  const at = (started, score, over = false) => ({ started, score, lines: {}, over });
  assert.deepEqual(momentShare(m, [], at(true, { KC: 7, PHI: 3 }), (id) => id === "g1", "g3"), { ann: 2, bo: 0 });
  // Live, nothing of the week counted before: g1's final unseen and this game not begun at your moment: no share ("–" stands).
  assert.equal(momentShare(m, [], at(false, {}), () => false, "g3"), null);
  // g1 seen, this game not begun: the tally of what you've seen.
  assert.deepEqual(momentShare(m, [], at(false, {}), (id) => id === "g1", "g3"), { ann: 1, bo: 0 });
  // The engine has counted the week (`counted`): this game's pick alone at your moment (tableAtMoment takes its counted out).
  assert.deepEqual(momentShare({ ...m, counted: { ann: 1, bo: 0 } }, [], at(true, { KC: 3, PHI: 10 }), () => true, "g3"), { ann: 0, bo: 1 });
  // Level at your final: void, nobody.
  assert.deepEqual(momentShare({ ...m, counted: { ann: 1, bo: 0 } }, [], at(true, { KC: 10, PHI: 10 }, true), () => true, "g3"), { ann: 0, bo: 0 });
});

test("Pick a few's share at your moment reads each pick's line by its provider id (lane 6 part 34: by the castaway's own id every pick was 0)", () => {
  const { namedShareAt } = jiti("../src/lib/sports/moment-table.ts");
  const n = { take: "most", stat: "RECYDS", points: 3, picks: [{ playerId: "sam", ids: ["c_smith", "c_hall"] }, { playerId: "riley", ids: ["c_wilson"] }], lines: { c_smith: "espn:4241478", c_hall: "espn:4427366", c_wilson: "espn:4569618" } };
  const lines = { 4241478: { RECYDS: 45 }, 4569618: { RECYDS: 12 } };
  assert.deepEqual(namedShareAt(n, lines), { sam: 3, riley: 0 });
  // Without the map (an older read), a castaway's id finds no line: nobody leads (the gap part 34 closed).
  assert.deepEqual(namedShareAt({ ...n, lines: undefined }, lines), { sam: 0, riley: 0 });
  // Nothing read at your moment, or nobody with any of the stat: no share.
  assert.equal(namedShareAt(n, {}), null);
  assert.equal(namedShareAt(n, { 4241478: { RECYDS: 0 } }), null);
  assert.equal(namedShareAt({ ...n, take: "least" }, lines), null);
});

test("a Prop sheet's share at your moment counts all three calls, never its winner's alone (lane 6 part 38)", () => {
  const { sheetShareAt } = jiti("../src/lib/sports/moment-table.ts");
  // Bills at Chiefs, 27-24 to the Bills at the final, 51 in all over a 47.5 line, the Chiefs' QB with the most passing yards.
  const s = {
    side: { points: 1, picks: [{ playerId: "alex", side: "KC" }, { playerId: "riley", side: "BUF" }, { playerId: "jordan", side: "KC" }] },
    named: { take: "most", stat: "PYDS", points: 1, picks: [{ playerId: "alex", ids: ["c_qbkc"] }, { playerId: "riley", ids: ["c_qbbuf"] }, { playerId: "jordan", ids: ["c_qbkc"] }], lines: { c_qbkc: "espn:91", c_qbbuf: "espn:92" } },
    totals: [{ line: 47.5, points: 1, picks: [{ playerId: "alex", answer: "under" }, { playerId: "riley", answer: "over" }, { playerId: "jordan", answer: "over" }] }],
  };
  const at = { started: true, score: { BUF: 27, KC: 24 }, lines: { 91: { PYDS: 223 }, 92: { PYDS: 198 } } };
  assert.deepEqual(sheetShareAt(s, at), { alex: 1, riley: 2, jordan: 2 });
  // Mid-game, level and under the line: the side counts nobody, the under counts as if it ended now.
  assert.deepEqual(sheetShareAt(s, { ...at, score: { BUF: 10, KC: 10 } }), { alex: 2, riley: 0, jordan: 1 });
  assert.equal(sheetShareAt(s, { ...at, started: false }), null);
});

test("a head-to-head pick'em's race is this week's alone, in a season's second week as in its first (lane 6 part 57)", () => {
  const { weekRaceAt, weekAtMoment, sideAhead } = jiti("../src/lib/sports/moment-table.ts");
  const { raceAt } = jiti("../src/lib/sports/game-glance.ts");
  // Week 12: one final (Jordan right), one on the screen with Jordan's side ahead. Last week Alex had 3 right to Jordan's 2.
  const week = {
    games: [{ id: "done", winner: "BAL" }, { id: "on", winner: null }, { id: "later", winner: null }],
    picks: [
      { playerId: "alex", picks: { done: "CIN", on: "NYJ", later: "NYG" }, times: {} },
      { playerId: "jordan", picks: { done: "BAL", on: "PHI", later: "DAL" }, times: {} },
    ],
  };
  const at = { started: true, score: { PHI: 7, NYJ: 3 }, over: false };
  const seen = () => true;
  const said = (r) => raceAt(r.alex ?? 0, r.jordan ?? 0, "Jordan", Object.values(r).some((n) => n > 0)).line;
  assert.equal(said(weekRaceAt(week, 1, "on", at, seen)), "Down 2 to Jordan");
  // The season's totals with this week's share, what the race read before: right only with nothing before this week.
  const season = (last) => {
    const t = tableAtMoment(Object.entries(last).map(([playerId, total]) => ({ playerId, total })), null, false, weekAtMoment(week, 1, null, "on", at, seen));
    return said(Object.fromEntries(t.map((r) => [r.playerId, r.total])));
  };
  assert.equal(season({ alex: 0, jordan: 0 }), "Down 2 to Jordan");
  assert.equal(season({ alex: 3, jordan: 2 }), "Down 1 to Jordan", "last week's in it");
  // Once the engine has counted the week (its last final in), the race is still the week's games, not this game's pick alone.
  const done = { ...week, games: [{ id: "done", winner: "BAL" }, { id: "on", winner: "PHI" }, { id: "later", winner: "NYG" }] };
  assert.equal(said(weekRaceAt(done, 1, "on", { started: true, score: { PHI: 20, NYJ: 10 }, over: true }, seen)), "Down 1 to Jordan");
  // A final you haven't seen counts for nobody; before anything of it counts, whom you play.
  assert.equal(said(weekRaceAt(week, 1, "on", at, () => false)), "Down 1 to Jordan");
  assert.equal(said(weekRaceAt(week, 1, "on", { started: false, score: {}, over: false }, () => false)), "Playing Jordan");
  assert.equal(sideAhead(at), "PHI");
  assert.equal(sideAhead({ started: true, score: { PHI: 7, NYJ: 7 } }), null);
  assert.equal(sideAhead({ started: false, score: { PHI: 0, NYJ: 0 } }), null);
});

test("a period's own end play ends it, on your own clock and at your moment (the NHL live test: the 1st intermission held the pay)", () => {
  const { periodEndAt, endsPeriod } = jiti("../src/lib/sports/moment-table.ts");
  const t0 = Date.parse("2026-12-21T19:08:00Z");
  const iso = (min) => new Date(t0 + min * 60_000).toISOString();
  // Hockey: the 1st's "period-end" at 36 minutes, the 2nd's faceoff eighteen minutes later.
  const plays = [{ at: iso(0), period: 1, kind: "period-start" }, { at: iso(30), period: 1, kind: "shot" }, { at: iso(36), period: 1, kind: "period-end" }, { at: iso(54), period: 2, kind: "faceoff" }];
  assert.equal(periodEndAt(plays, 1), t0 + 36 * 60_000);
  assert.equal(periodEndAt(plays.filter((p) => p.kind !== "period-end"), 1), t0 + 54 * 60_000, "no end play: the next period's first");
  assert.ok(endsPeriod("end-period") && endsPeriod("end-of-half") && endsPeriod("period-end"));
  assert.ok(!endsPeriod("end-delay") && !endsPeriod("period-start") && !endsPeriod(null));
});

test("walked off with the clock running, you're where you left it, not where the clock ran on to by itself (lane 6 parts 64 and 65)", () => {
  const { behindAt } = jiti("../src/lib/sports/moment-table.ts");
  const { momentsFrom, seenAt } = jiti("../src/lib/sports/moment-read.ts");
  const MIN = 60_000;
  const now = Date.parse("2026-12-20T20:00:00Z");
  // Left two hours ago, 90 minutes behind, the clock running; the game ended an hour ago. By itself the clock is past the end by now.
  const wall = now - 120 * MIN;
  const at = wall - 90 * MIN;
  const clock = { mode: "synced", at, wall, running: true };
  const place = { mode: "synced", moment: at, wall, running: true };
  const finalAt = now - 95 * MIN;
  assert.equal(behindAt(clock, place, finalAt, now), false, "the clock alone says he's past it");
  assert.equal(seenAt(place, now), wall);
  assert.equal(behindAt(clock, place, finalAt, seenAt(place, now)), true);
  const row = { event: "1", episode: 5, clock, place, taped: false, startsAt: now - 400 * MIN, finalAt };
  assert.equal(momentsFrom([row], now).before, 4, "his picks wait");
  // Seen with it up ten minutes ago, he's watching: his clock counts to now. No place kept: the clock's own word.
  assert.equal(seenAt({ wall: now - 10 * MIN }, now), now);
  assert.equal(seenAt(null, now), now);
});
