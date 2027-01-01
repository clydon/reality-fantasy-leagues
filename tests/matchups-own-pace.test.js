/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
// Head to head at your own pace: most often a league started on a season that's already out, where everybody's catching up (BACKLOG 1187). Everyone
// there at the start has somebody to play every episode from the game's first; somebody who joins later comes in from the first episode nobody in the
// league has seen; no game anybody has seen the result of ever changes; a game kept with nobody in its schedule ({}) heals; the playoffs come at each
// person's own pace; a live game is as it was. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const S = require("../src/lib/game/state-logic.js");
const { steady } = require("./fixtures/steady-points.js");

const { MatchupLogic: M, GhostLogic: G } = S;
const CTX = {
  moments: [{ id: "individualImmunity", label: "Won immunity", defaultPoints: { exclusive: 3, shared: 4 }, answeredBy: "research" }, { id: "idolFound", label: "Found an idol", defaultPoints: 2, answeredBy: "research" }],
  results: true, winner: true, roles: [], grouped: true, jury: true, phases: [{ id: "premerge" }, { id: "merged" }],
};
const EPS = 10;
const NAMES = ["ann", "bo", "cy", "di", "eve", "fay"];
const ep = (s, n) => s.episodes.find((e) => e.number === n);

/** Episode n's results: somebody finds an idol, somebody wins immunity, and one of the twelve nobody holds goes home (the last episode: C0 wins it). */
function air(s, n) {
  S.ensureEpisodeNumber(s, n, false);
  S.addScoringEvent(s, ep(s, n).id, "individualImmunity", s.castaways[(n * 5) % 12].id);
  S.addScoringEvent(s, ep(s, n).id, "idolFound", s.castaways[(n * 7 + 3) % 12].id);
  S.addElimination(s, ep(s, n).id, s.castaways[n === EPS ? 0 : 11 + n].id, n === EPS ? "Sole Survivor" : "Voted Out");
}
/** `people` playing head to head on a season of ten, castaways shared, with Episodes 1 to `aired` in; `start`, the game's first episode. */
function game(people, { start = 1, aired = EPS, rank = {}, by = "matchups" } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 24; i++) S.addCastaway(s, `C${i}`);
  s.players = NAMES.slice(0, people).map((id, i) => ({ id, name: id, color: "#000", active: true, disabled: false, ...(i > 1 ? { automated: true } : {}) }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { preset: "weekly-lineup", get: { by: "draft", each: 3, own: "shared", order: "blind" }, count: { best: 3 }, score: { by: "moments", points: null }, rank: { by, ...rank }, span: { from: start, to: null } }, { ctx: CTX }), []);
  s.players.forEach((p, i) => hold(s, p.id, i));
  s.seasonEpisodes = EPS;
  for (let n = 1; n <= aired; n++) air(s, n);
  return steady(s);
}
const hold = (s, id, i) => [0, 1, 2].forEach((k) => s.castaways[(i * 2 + k * 3) % 12].ownerIds.push(id));
/** The same, started at everybody's own pace on what's out, and written once (db.ts withLeagueLock: settle). */
function started(people, opts = {}) {
  const s = game(people, opts);
  G.paceAll(s, opts.start ?? 1);
  M.settle(s);
  return s;
}
const reveal = (s, id, n) => (G.moveTo(s, id, n), M.settle(s), G.settlePace(s));
/** Somebody new, as a join on the couch makes them (couch-joins.ts): starting at `from`. */
function joins(s, id, from) {
  s.players.push({ id, name: id, color: "#000", active: true, disabled: false, lateJoin: { startEpisode: from, catchingUp: from <= S.SpoilerLogic.latestWithResults(s), seenThrough: from - 1 } });
  hold(s, id, s.players.length - 1);
  M.settle(s);
}
const mark = (s, id) => G.lateJoinOf(s, id).seenThrough;
const copy = (s, id, at = mark(s, id)) => G.viewFor(s, id, at);
/** What somebody has seen: every week's games with their points and results, and the playoffs as far as they've gone. */
const seenBy = (s, id, at) => {
  const w = M.run(copy(s, id, at));
  return { weeks: w.weeks, seeds: w.seeds, rounds: w.rounds.filter((r) => r.played), bracket: w.rounds.map((r) => r.games.map((g) => [g.a, g.b])), champion: w.champion };
};
const inWeek = (w) => w.games.flatMap((g) => [g.a, g.b]).filter(Boolean).sort();

for (const start of [1, 4]) for (const people of [2, 3, 5, 6]) {
  test(`${people} of you on a season that's out, from Episode ${start}: everybody plays somebody every episode, each at their own pace`, () => {
    const s = started(people, { start });
    const all = s.players.map((p) => p.id).sort();
    assert.deepEqual(s.matchupSeats, Object.fromEntries(s.players.map((p) => [p.id, start])));
    // Before anything's revealed: who they've got first, and nothing played.
    const first = M.view(copy(s, "ann"), "ann");
    assert.equal(first.next.episode, start);
    assert.ok(first.next.opponent !== null || first.next.stand === "median");
    assert.equal(M.run(copy(s, "ann")).weeks.length, 0);
    for (let n = start; n <= EPS; n++) {
      reveal(s, "ann", n);
      const { weeks } = seenBy(s, "ann");
      assert.deepEqual(weeks.map((w) => w.number), Array.from({ length: n - start + 1 }, (_, i) => start + i), "every episode, up to hers and no further");
      assert.deepEqual(inWeek(weeks[weeks.length - 1]), all, `everyone once at ${n}`);
      assert.equal(M.run(copy(s, "bo")).weeks.length, 0, "nothing of it reaches somebody who hasn't watched");
    }
    // Somebody further back reads the very same games when they get there.
    for (const at of [start, start + 2, EPS]) assert.deepEqual(seenBy(s, "bo", at).weeks, seenBy(s, "ann").weeks.filter((w) => w.number <= at));
    const met = new Set(seenBy(s, "ann").weeks.flatMap((w) => w.games.filter((g) => [g.a, g.b].includes("ann") && g.b).map((g) => (g.a === "ann" ? g.b : g.a))));
    assert.equal(met.size, people - 1, "she meets all of them");
  });
}

test("somebody joins later: in from the first episode nobody has seen, whenever that is, and nothing seen changes", () => {
  for (const people of [2, 3, 5]) for (let keenest = 0; keenest <= EPS; keenest++) {
    const s = started(people);
    if (keenest) reveal(s, "ann", keenest);
    if (keenest > 2) reveal(s, "bo", keenest - 2);
    const was = { ann: seenBy(s, "ann"), bo: seenBy(s, "bo") };
    joins(s, "new", 1);
    assert.equal(s.matchupSeats.new, keenest + 1, `${people}, the keenest at ${keenest}`);
    assert.deepEqual({ ann: seenBy(s, "ann"), bo: seenBy(s, "bo") }, was, "what they've seen");
    for (let n = keenest + 1; n <= EPS; n++) {
      reveal(s, "ann", n);
      assert.ok(inWeek(seenBy(s, "ann").weeks.at(-1)).includes("new"), `in Episode ${n}'s games`);
    }
    // Written again and again, by anyone, it stays.
    assert.equal(s.matchupSeats.new, keenest + 1);
    reveal(s, "new", EPS);
    assert.deepEqual(seenBy(s, "new").weeks, seenBy(s, "ann").weeks);
  }
});

test("joining further on than anybody has watched: from where they start; while somebody's watching an episode, from the one after", () => {
  const s = started(3);
  reveal(s, "ann", 2);
  joins(s, "new", 6);
  assert.equal(s.matchupSeats.new, 6);
  const t = started(3);
  reveal(t, "ann", 2);
  assert.ok(G.lockIn(t, "ann", 3, "2026-12-31T00:00:00.000Z"));
  joins(t, "new", 1);
  assert.equal(t.matchupSeats.new, 4);
});

test("one of you alone had nobody to play: whoever joins plays from their own first episode", () => {
  const s = started(1);
  reveal(s, "ann", 5);
  assert.ok(seenBy(s, "ann").weeks.every((w) => !w.games.length));
  joins(s, "new", 2);
  assert.deepEqual(s.matchupSeats, { ann: 1, new: 2 });
  assert.deepEqual(seenBy(s, "ann").weeks.map((w) => w.games.length), [0, 1, 1, 1, 1]);
  // The two of them have played now: the next one comes in after what's been seen.
  joins(s, "third", 1);
  assert.equal(s.matchupSeats.third, 6);
});

test("the playoffs on a season that's out: at each person's pace, by what the regular season said; a late one never changes a bracket that's been seen", () => {
  const playoffs = { playoffs: { teams: 4 } };
  const s = started(6, { rank: playoffs });
  assert.equal(M.playoffsFrom(s), 9);
  reveal(s, "ann", 7);
  assert.equal(seenBy(s, "ann").seeds, null, "not drawn while there's a week to play");
  reveal(s, "ann", 8);
  const table = S.computeScores(copy(s, "ann")).map((r) => r.playerId);
  assert.deepEqual(seenBy(s, "ann").seeds, table.slice(0, 4), "the top four of her table");
  assert.equal(seenBy(s, "ann").champion, null);
  assert.equal(seenBy(s, "bo").seeds, null, "and nothing of it for somebody at the start");
  reveal(s, "ann", 9);
  assert.equal(seenBy(s, "ann").rounds.length, 1);
  assert.equal(seenBy(s, "ann").champion, null);
  reveal(s, "ann", 10);
  assert.equal(seenBy(s, "ann").champion, M.run(s).champion);
  assert.ok(M.run(s).champion);
  assert.equal(S.gameOver(copy(s, "bo")), false);
  // Somebody joins at each stage, three of you for a bracket of four (so there'd be room): in it only while nobody has seen it drawn.
  for (const keenest of [6, 7, 8, 9, 10]) {
    const t = started(3, { rank: playoffs });
    reveal(t, "ann", keenest);
    const was = seenBy(t, "ann");
    joins(t, "new", 1);
    assert.deepEqual(seenBy(t, "ann"), was, `the keenest at ${keenest}`);
    reveal(t, "ann", 10);
    assert.equal(seenBy(t, "ann").seeds.includes("new"), keenest < 8, `in the playoffs, the keenest at ${keenest}`);
    if (keenest >= 8) assert.deepEqual(seenBy(t, "ann").seeds, seenBy(started8(), "ann").seeds);
  }
  function started8() {
    const t = started(3, { rank: playoffs });
    reveal(t, "ann", 10);
    return t;
  }
});

test("a game kept with nobody in its schedule heals on its next write; one that's being played doesn't move", () => {
  const right = started(5);
  reveal(right, "ann", 4);
  const s = started(5);
  reveal(s, "ann", 4);
  s.matchupSeats = {};
  assert.equal(M.run(copy(s, "ann")).weeks[0].games.length, 0, "as it was: nobody plays anybody");
  assert.equal(M.settle(s), true);
  assert.deepEqual(s.matchupSeats, right.matchupSeats);
  assert.deepEqual(seenBy(s, "ann"), seenBy(right, "ann"));
  assert.equal(M.settleSeats(s), false, "once");
  // Whoever had caught up was put in past the season's end: still nobody had played anybody.
  s.matchupSeats = { ann: 11, bo: 11 };
  M.settle(s);
  assert.deepEqual(s.matchupSeats, right.matchupSeats);
  // Two who have played, and somebody left out while they caught up: in from the next one nobody has seen.
  s.matchupSeats = { ann: 1, bo: 1 };
  const was = seenBy(s, "ann");
  M.settle(s);
  assert.deepEqual(s.matchupSeats, { ann: 1, bo: 1, cy: 5, di: 5, eve: 5 });
  assert.deepEqual(seenBy(s, "ann"), was);
});

test("somebody leaves while they're catching up: their seat stays once a game of theirs has been seen", () => {
  const s = started(3);
  assert.equal(M.holdsSeat(s, "bo"), false, "nobody has seen a game: it goes");
  reveal(s, "ann", 3);
  const was = seenBy(s, "ann");
  assert.equal(M.holdsSeat(s, "bo"), true);
  S.disablePlayer(s, "bo");
  M.settle(s);
  assert.deepEqual(seenBy(s, "ann"), was);
  joins(s, "new", 1);
  assert.equal(M.holdsSeat(s, "new"), false, "just joined, nothing seen since: it goes (the join's Undo)");
  const plain = game(3);
  M.settle(plain);
  assert.equal(M.holdsSeat(plain, "bo"), false, "a live game's rule is its own");
  const src = fs.readFileSync(path.join(__dirname, "..", "src", "lib", "server", "backstage-members.ts"), "utf8");
  assert.match(src, /const held = !!seat && StateLogic\.MatchupLogic\.holdsSeat\(s, seat\.id\);/);
});

test("a live game is as it was: a late one in once they've caught up, from the next episode, the ones played as they were", () => {
  // Live, and made before it aired with everybody at their own pace.
  for (const own of [false, true]) {
    const s = game(4, { aired: 0 });
    if (own) G.paceTogether(s);
    const airs = (n) => (air(s, n), M.settle(s), G.settlePace(s));
    M.settle(s);
    for (let n = 1; n <= 3; n++) airs(n);
    if (own) for (const p of s.players) reveal(s, p.id, p.id === "bo" ? 1 : 3);
    const first = { ann: 1, bo: 1, cy: 1, di: 1 };
    assert.deepEqual(s.matchupSeats, first, own ? "whoever's behind is in it all the same" : "");
    joins(s, "new", 1);
    assert.deepEqual(s.matchupSeats, first, "still catching up");
    const was = M.run(s).weeks;
    reveal(s, "new", 3);
    assert.deepEqual(s.matchupSeats, { ...first, new: 4 });
    airs(4);
    assert.deepEqual(M.run(s).weeks.slice(0, 3), was);
    assert.ok(inWeek(M.run(s).weeks[3]).includes("new"));
  }
});

test("a game at your own pace from before it aired, its season over: whoever joins then is in from the first episode nobody has seen", () => {
  const s = game(4, { aired: 0 });
  G.paceTogether(s);
  M.settle(s);
  for (let n = 1; n <= EPS; n++) {
    air(s, n);
    M.settle(s);
    G.settlePace(s);
  }
  reveal(s, "ann", 6);
  joins(s, "new", 1);
  assert.deepEqual(s.matchupSeats, { ann: 1, bo: 1, cy: 1, di: 1, new: 7 });
});

test("weeks won counts everybody at their own pace too (the same seats)", () => {
  const s = started(4, { by: "weeks" });
  reveal(s, "ann", 5);
  const w = S.WeekLogic.run(copy(s, "ann"));
  assert.equal(w.weeks.length, 5);
  assert.ok(w.weeks.some((x) => x.winners.length), "somebody wins a week");
});
