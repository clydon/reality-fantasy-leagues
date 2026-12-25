// One-of-a-kind teams at your own pace, on a show: the people you drafted are yours alone, and somebody new can end up on two teams (the user, 2026-12-25;
// StateLogic.MidSeasonLogic.bothGet, docs/design-round/replacements-build.md, slice 4). Nobody waits for anybody, and nobody's told that somebody ahead of
// them already has whoever it is. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { pickTurn, replacedRows } = jiti("../src/lib/game/pick-view.ts");
const S = require("../src/lib/game/state-logic.js");
const Bots = require("../src/lib/game/bot-logic.js");
const { T0, paced, own, perEpisode, picked, WIN } = require("./helpers/as-you-go-world");
const A = S.AsYouGoLogic;
const M = S.MidSeasonLogic;
const W = S.WaiverLogic;
const G = S.GhostLogic;

// Ann's c0 goes in 3 and Bo's c3 in 5; c9 is the best nobody has; c12 is second. Cy's c6 goes in 8.
const OUT = { 2: ["c17"], 3: ["c0"], 5: ["c3"], 7: ["c10"], 8: ["c6"] };
const POINTS = { 1: [["c9", WIN], ["c9", WIN], ["c12", WIN]], 4: [["c4", WIN]], 6: [["c9", WIN]], 9: [["c9", WIN], ["c12", WIN]] };
const world = (marks, more = {}) => paced({ one: true, out: OUT, points: POINTS, marks, ...more });
const at = (s, who) => s.players.find((p) => p.id === who).lateJoin.seenThrough;
const move = (s, who, n) => (A.moveOn(s, who, at(s, who), n), (s.players.find((p) => p.id === who).lateJoin.seenThrough = n));
const names = (xs) => xs.map((x) => x.name);

test("both of them can have the same new person, each there and then at their own episode, whoever got there first", () => {
  const s = world({ ann: 3, bo: 5, cy: 9 });
  assert.equal(W.due(s, T0), null, "no week, whatever the season's played");
  assert.deepEqual([A.before(s, "ann", 3, "c0", T0), A.before(s, "bo", 5, "c3", T0)], [[], []]);
  const was = { ann: perEpisode(s, "ann", 3), bo: perEpisode(s, "bo", 5) };
  picked(A.take(s, "bo", 5, "c3", "c9"));
  picked(A.take(s, "ann", 3, "c0", "c9"));
  assert.deepEqual([own(s, "ann"), own(s, "bo")], [["c1", "c2", "c9"], ["c4", "c5", "c9"]]);
  assert.deepEqual([perEpisode(s, "ann", 3), perEpisode(s, "bo", 5)], [was.ann, was.bo], "nothing anybody's played moves");
  // Each scores with their own, from their next episode: c9's win in 6 is both of theirs.
  move(s, "ann", 6);
  move(s, "bo", 6);
  const [ann, bo] = [perEpisode(s, "ann", 6)[5], perEpisode(s, "bo", 6)[5]];
  assert.ok(ann > 0 && ann === bo, `${ann} and ${bo}`);
  // Changed, or taken back, by one of them: the other's as they were.
  move(s, "bo", 7);
  assert.ok(own(s, "bo").includes("c9") && own(s, "ann").includes("c9"));
});

test("somebody you drafted is yours alone, till you've let them go, and then only for somebody who's seen that", () => {
  const swaps = { waiverWindows: { schedule: "every", every: 3, swaps: 1 } };
  const s = world({ ann: 3, bo: 5, cy: 9 }, { settings: swaps });
  const free = (who, n) => M.availableFor(A.copyAt(s, who, n), who, "replace").map((c) => c.id);
  assert.ok(!free("ann", 3).some((id) => ["c3", "c4", "c5", "c6", "c7", "c8"].includes(id)), "nobody of Bo's or Cy's");
  assert.match(A.take(s, "ann", 3, "c0", "c4").error, /^bo has c4$/);
  // Bo swaps c4 at 5: Ann, at 3, still sees them on Bo's team; once she's at 5, they're there for her.
  picked(A.take(s, "bo", 5, "c4", "c12"));
  assert.match(A.take(s, "ann", 3, "c0", "c4").error, /^bo has c4$/);
  picked(A.take(s, "ann", 3, "c0", "c9"));
  move(s, "ann", 5);
  assert.ok(free("ann", 5).includes("c4"));
  // And Bo, taking the swap back, has them back; whoever else picked them up meanwhile keeps them.
  picked(A.take(s, "ann", 5, "c1", "c4"));
  assert.equal(A.backProblem(s, s.midSeason.log.find((x) => x.playerId === "bo")), null);
  A.giveBack(s, "bo", 5, "c4");
  assert.ok(own(s, "bo").includes("c4") && own(s, "ann").includes("c4"));
});

test("nobody's told what somebody ahead has done: not by a face, a refusal, a list, or who's left", () => {
  const s = world({ ann: 3, bo: 5, cy: 9 });
  picked(A.take(s, "bo", 5, "c3", "c9"));
  const ann = pickTurn(s, "ann", 3, { now: T0 });
  assert.ok(ann.free.some((f) => f.id === "c9"), "still there for her, as if nobody had them");
  assert.deepEqual(ann.both, {}, "and nothing says Bo does");
  assert.equal(JSON.stringify(ann).includes('"bo"'), false);
  assert.deepEqual(replacedRows(s, { me: "ann", mark: 3, runs: false, userOf: () => null, now: T0 }), []);
  picked(A.take(s, "ann", 3, "c0", "c9"));
  assert.deepEqual(pickTurn(s, "ann", 3, { now: T0 }).both, {}, "nor as she picks the same one");
  // Once she's seen the episode Bo picked at, she's told: they've both got them.
  move(s, "ann", 5);
  const now = replacedRows(s, { me: "ann", mark: 5, runs: false, userOf: () => null, now: T0 });
  assert.deepEqual(names(now.find((r) => r.whose.playerId === "ann").also), ["bo"]);
});

test("somebody a friend picked at an episode you've seen has their face on them, before you pick and after", () => {
  const s = world({ ann: 3, bo: 5, cy: 9 });
  picked(A.take(s, "ann", 3, "c0", "c9"));
  const bo = pickTurn(s, "bo", 5, { now: T0, userOf: (id) => `u-${id}` });
  assert.deepEqual(Object.entries(bo.both).map(([id, who]) => [id, who.map((x) => x.userId)]), [["c9", ["u-ann"]]]);
  picked(A.take(s, "bo", 5, "c3", "c9"));
  assert.deepEqual(Object.keys(pickTurn(s, "bo", 5, { now: T0 }).both), ["c9"], "and once he has them too");
});

test("whoever forgets gets the best one free as they go on, somebody else's or not; a computer player picks as it gets there", () => {
  const s = world({ ann: 3, bo: 3, cy: 3 }, { bot: "cy" });
  picked(A.take(s, "ann", 3, "c0", "c9"));
  move(s, "bo", 6);
  assert.deepEqual(s.midSeason.log.filter((x) => x.playerId === "bo").map((x) => [x.episode, x.droppedCastawayId, x.addedCastawayId, x.via]), [[5, "c3", "c9", "auto"]]);
  Bots.catchUpTo(s, 9);
  assert.equal(A.open(s, "cy", 9).count, 0);
  assert.ok(s.midSeason.log.filter((x) => x.playerId === "cy").every((x) => x.episode >= 8 && x.via === "pick"));
  assert.equal(Bots.catchUpTo(s, 9), 0);
});

test("a whole season of it: every pick at its own episode, no point already played ever moves, nobody on a team that drafted somebody else", () => {
  const seeded = (n) => () => ((n = (n * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let seed = 1; seed <= 60; seed++) {
    const r = seeded(seed * 104729), pick = (l) => l[Math.floor(r() * l.length)];
    const cast = Array.from({ length: 18 }, (_, i) => `c${i}`), out = {};
    for (let n = 1; n <= 10; n++) out[n] = r() < 0.85 ? [pick(cast.filter((c) => !Object.values(out).flat().includes(c)))] : [];
    const points = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, [[pick(cast.filter((c) => !Object.entries(out).some(([n, x]) => Number(n) <= i && x.includes(c)))), WIN]]]));
    const s = paced({ one: true, out, points, marks: { ann: 1, bo: 1, cy: 1 }, settings: { waiverWindows: { schedule: "every", every: 2, swaps: pick([0, 1]) } } });
    const drafted = Object.fromEntries(s.castaways.map((c) => [c.id, c.ownerIds[0]]));
    for (let k = 0; k < 60; k++) {
      const who = pick(["ann", "bo", "cy"]), n = at(s, who);
      const was = Object.fromEntries(["ann", "bo", "cy"].map((p) => [p, JSON.stringify(perEpisode(s, p, at(s, p)))]));
      if (r() < 0.45 && n < 10) move(s, who, n + 1);
      else if (n < 10) {
        const view = A.copyAt(s, who, n), lost = A.open(s, who, n).lossIds, made = A.made(s, who, n);
        const drop = pick([...lost, ...lost, ...made.map((x) => x.droppedCastawayId), ...own(view, who).filter((id) => S.getCastaway(view, id).status === "active")]);
        if (!drop) continue;
        if (r() < 0.2) A.giveBack(s, who, n, drop);
        else A.take(s, who, n, drop, pick(cast));
      }
      for (const p of ["ann", "bo", "cy"]) assert.equal(JSON.stringify(perEpisode(s, p, Math.min(at(s, p), JSON.parse(was[p]).length))), was[p], `seed ${seed}: ${p}'s played episodes, after ${who} on ${n}`);
      for (const c of s.castaways) for (const id of c.ownerIds) assert.ok(drafted[c.id] === id || M.cameIn(s, id, c.id), `seed ${seed}: ${id} has ${c.id}`);
    }
    for (const p of ["ann", "bo", "cy"]) if (at(s, p) < 10) assert.equal(own(s, p).length, 3, `seed ${seed}`);
  }
});
