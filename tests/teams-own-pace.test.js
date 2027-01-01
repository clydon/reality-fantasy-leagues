/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
// Teams of players at your own pace: most often a league started on a season that's already out, where everybody's catching up. Everyone there at the
// start is on a team from the game's first episode; the teams are set once somebody has seen it; whoever joins later is on one from the first episode
// nobody has seen; no points or games anybody has seen change; teams kept with nobody on them heal; a live game is as it was. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const { steady } = require("./fixtures/steady-points.js");

const { TeamLogic: T, MatchupLogic: M, GhostLogic: G } = S;
const CTX = {
  moments: [{ id: "individualImmunity", label: "Won immunity", defaultPoints: { exclusive: 3, shared: 4 }, answeredBy: "research" }, { id: "idolFound", label: "Found an idol", defaultPoints: 2, answeredBy: "research" }],
  results: true, winner: true, roles: [], grouped: true, jury: true, phases: [{ id: "premerge" }, { id: "merged" }],
};
const EPS = 10;
const NAMES = ["ann", "bo", "cy", "di", "eve", "fay"];
const NOW = Date.parse("2026-12-31T12:00:00Z");
const ep = (s, n) => s.episodes.find((e) => e.number === n);

function air(s, n) {
  S.ensureEpisodeNumber(s, n, false);
  S.addScoringEvent(s, ep(s, n).id, "individualImmunity", s.castaways[(n * 5) % 12].id);
  S.addScoringEvent(s, ep(s, n).id, "idolFound", s.castaways[(n * 7 + 3) % 12].id);
  S.addElimination(s, ep(s, n).id, s.castaways[n === EPS ? 0 : 11 + n].id, n === EPS ? "Sole Survivor" : "Voted Out");
}
const hold = (s, id, i) => [0, 1, 2].forEach((k) => s.castaways[(i * 2 + k * 3) % 12].ownerIds.push(id));
function game(people, { start = 1, aired = EPS, rank = {}, by = "total", teams = {} } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 24; i++) S.addCastaway(s, `C${i}`);
  s.players = NAMES.slice(0, people).map((id, i) => ({ id, name: id, color: "#000", active: true, disabled: false, ...(i > 1 ? { automated: true } : {}) }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { preset: "weekly-lineup", get: { by: "draft", each: 3, own: "shared", order: "blind" }, count: { best: 3 }, score: { by: "moments", points: null }, rank: { by, teams: { of: 2, ...teams }, ...rank }, span: { from: start, to: null } }, { ctx: CTX }), []);
  s.players.forEach((p, i) => hold(s, p.id, i));
  s.seasonEpisodes = EPS;
  for (let n = 1; n <= aired; n++) air(s, n);
  return steady(s);
}
/** A write, as db.ts withLeagueLock settles it. */
const write = (s) => (T.settle(s, NOW), M.settle(s), G.settlePace(s), T.settle(s, NOW), s);
function started(people, opts = {}) {
  const s = game(people, opts);
  G.paceAll(s, opts.start ?? 1);
  return write(s);
}
const reveal = (s, id, n) => (G.moveTo(s, id, n), write(s));
function joins(s, id, from = 1) {
  s.players.push({ id, name: id, color: "#000", active: true, disabled: false, lateJoin: { startEpisode: from, catchingUp: from <= S.SpoilerLogic.latestWithResults(s), seenThrough: from - 1 } });
  hold(s, id, s.players.length - 1);
  return write(s);
}
const mark = (s, id) => G.lateJoinOf(s, id).seenThrough;
const copy = (s, id, at = mark(s, id)) => G.viewFor(s, id, at);
/** What somebody has seen of the teams at `at`: each one's points after every episode, as the table has them, and who was on it. */
const seenBy = (s, id, at = mark(s, id)) => {
  const c = copy(s, id, at);
  const view = T.view(c, id);
  return {
    series: T.series(c).map((x) => [x.number, [...x.totals]]),
    teams: view.teams.map((t) => [t.id, t.points, t.place]),
    on: Array.from({ length: at }, (_, i) => [...T.membersAt(c, i + 1)]),
    weeks: M.on(c) ? M.run(c).weeks : null,
  };
};
const sizes = (s, n) => [...T.membersAt(s, n).values()].map((m) => m.length).sort();

for (const score of ["mean", "sum"]) for (const people of [2, 3, 5, 6]) for (const start of [1, 4]) {
  test(`${people} of you in two teams (${score}) on a season that's out, from Episode ${start}: everybody on one, each seeing it at their own pace`, () => {
    const s = started(people, { start, teams: { score } });
    assert.equal(T.fixed(s), false, "not set before anybody has seen an episode");
    reveal(s, "ann", start);
    assert.equal(T.fixed(s), true);
    assert.deepEqual(Object.keys(s.teamSeats).sort(), s.players.map((p) => p.id).sort());
    assert.ok(Object.values(s.teamSeats).every((l) => l.length === 1 && l[0].team && l[0].from === start));
    assert.deepEqual(sizes(s, start), [Math.floor(people / 2), Math.ceil(people / 2)]);
    for (let n = start; n <= EPS; n++) {
      reveal(s, "ann", n);
      assert.deepEqual(seenBy(s, "ann").series.map(([k]) => k), Array.from({ length: n - start + 1 }, (_, i) => start + i), "up to hers and no further");
      assert.deepEqual(seenBy(s, "bo").series, [], "nothing of it reaches somebody who hasn't watched");
      assert.ok(seenBy(s, "bo").teams.every(([, points]) => points === 0));
    }
    assert.ok(seenBy(s, "ann").teams.some(([, points]) => points > 0), "a team has points");
    for (const at of [start, start + 2, EPS]) assert.deepEqual(seenBy(s, "bo", at).series, seenBy(s, "ann").series.filter(([k]) => k <= at), "the same for somebody further back, when they get there");
  });
}

test("head to head between the teams: they meet every episode", () => {
  const s = started(4, { by: "matchups" });
  for (let n = 1; n <= EPS; n++) {
    reveal(s, "ann", n);
    const { weeks } = seenBy(s, "ann");
    assert.equal(weeks.length, n);
    assert.deepEqual(weeks[n - 1].games.map((g) => [g.a, g.b].sort()), [["t1", "t2"]]);
  }
  assert.equal(seenBy(s, "bo").weeks.length, 0);
});

test("somebody joins later: on a team from the first episode nobody has seen, and nothing seen changes", () => {
  for (const by of ["total", "matchups"]) for (const people of [2, 3, 5]) for (let keenest = 1; keenest <= EPS; keenest++) {
    const s = started(people, { by });
    reveal(s, "ann", keenest);
    if (keenest > 2) reveal(s, "bo", keenest - 2);
    const was = { ann: seenBy(s, "ann"), bo: seenBy(s, "bo") };
    joins(s, "new");
    assert.deepEqual(s.teamSeats.new.map((x) => x.from), [keenest + 1]);
    assert.deepEqual({ ann: seenBy(s, "ann"), bo: seenBy(s, "bo") }, was, `${by}, ${people}, the keenest at ${keenest}`);
    const kept = structuredClone(s.teamSeats);
    reveal(s, "ann", EPS);
    reveal(s, "new", EPS);
    assert.deepEqual(s.teamSeats, kept, "and it stays");
  }
});

test("joining before anybody has watched: on a team from the start, the draw made over everyone", () => {
  const s = started(3);
  joins(s, "new");
  reveal(s, "ann", 1);
  assert.deepEqual(s.teamSeats.new.map((x) => x.from), [1]);
  assert.deepEqual(sizes(s, 1), [2, 2]);
});

test("one of you alone had no team to beat: whoever joins is on the other from their own start", () => {
  const s = started(1, { by: "matchups" });
  reveal(s, "ann", 5);
  joins(s, "new");
  assert.deepEqual(s.teamSeats.new.map((x) => x.from), [1]);
  assert.notEqual(s.teamSeats.new[0].team, s.teamSeats.ann[0].team);
  assert.ok(seenBy(s, "ann").weeks.every((w) => w.games.length === 1));
  joins(s, "third");
  assert.deepEqual(s.teamSeats.third.map((x) => x.from), [6]);
});

test("teams you choose: until somebody has seen the first episode, catching up or not; then whoever runs the game moves people from what nobody has seen", () => {
  const s = started(4, { teams: { made: "choose" } });
  for (const [id, team] of [["ann", "t1"], ["bo", "t2"], ["cy", "t2"]]) {
    assert.equal(T.chooseProblem(s, id, team, { by: "self", now: NOW }), null);
    T.choose(s, id, team, { by: "self", now: NOW });
    write(s);
  }
  reveal(s, "ann", 3);
  assert.deepEqual(["ann", "bo", "cy", "di"].map((id) => T.teamAt(s, id, 1)), ["t1", "t2", "t2", "t1"], "the one who never chose onto the smaller");
  assert.equal(T.chooseProblem(s, "bo", "t1", { by: "self", now: NOW }), "The teams are set: the game has started");
  const was = seenBy(s, "ann");
  assert.ok(T.choose(s, "bo", "t1", { by: "runs", now: NOW }));
  write(s);
  assert.deepEqual(seenBy(s, "ann"), was);
  assert.deepEqual([3, 4].map((n) => T.teamAt(s, "bo", n)), ["t2", "t1"]);
});

test("teams kept with nobody on them are made on the next write, once", () => {
  const right = reveal(started(4), "ann", 4);
  for (const teamSeats of [{}, Object.fromEntries(["ann"].map((id) => [id, [{ team: "t1", from: EPS + 1 }]]))]) {
    const s = structuredClone(right);
    s.teamSeats = teamSeats;
    assert.equal(T.settle(s, NOW), true);
    assert.deepEqual(s.teamSeats, right.teamSeats);
    assert.equal(T.settle(s, NOW), false);
  }
  const before = started(4);
  before.teamDraw.kept = true;
  before.teamSeats = {};
  write(before);
  assert.equal(T.fixed(before), false);
  reveal(before, "ann", 1);
  assert.deepEqual(sizes(before, 1), [2, 2]);
});

test("somebody leaves: the points they brought their team stay, and they're off it from the next episode nobody has seen", () => {
  const s = started(4);
  assert.equal(G.holdsSeat(s, "bo"), false, "nobody has seen anything: the seat goes");
  reveal(s, "ann", 4);
  const was = seenBy(s, "ann");
  assert.equal(G.holdsSeat(s, "bo"), true);
  S.disablePlayer(s, "bo");
  write(s);
  assert.deepEqual(seenBy(s, "ann"), was);
  assert.deepEqual([4, 5].map((n) => T.teamAt(s, "bo", n) !== null), [true, false]);
  joins(s, "new");
  assert.equal(G.holdsSeat(s, "new"), false, "just joined: it goes (the join's Undo)");
});

test("a live game is as it was: a late one on a team once they've caught up; at your own pace from before it aired, everyone's on one", () => {
  for (const own of [false, true]) {
    const s = game(4, { aired: 0 });
    if (own) G.paceTogether(s);
    write(s);
    for (let n = 1; n <= 3; n++) {
      air(s, n);
      write(s);
    }
    if (own) for (const p of s.players) reveal(s, p.id, p.id === "bo" ? 1 : 3);
    const first = structuredClone(s.teamSeats);
    assert.deepEqual(Object.keys(first).sort(), ["ann", "bo", "cy", "di"], own ? "whoever's behind is in it all the same" : "");
    joins(s, "new");
    assert.deepEqual(s.teamSeats, first, "still catching up");
    assert.match(T.chooseProblem(s, "new", "t1", { by: "runs", now: NOW }), /still catching up/);
    reveal(s, "new", 3);
    assert.deepEqual(s.teamSeats.new.map((x) => x.from), [4]);
  }
});
