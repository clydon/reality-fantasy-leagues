// The head to head drawing's own arithmetic (src/new/dev/h2h-lab/model.ts), over its four kept leagues: what a match says adds up, week by week, and
// nothing in it is from an episode the person hasn't seen.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const M = jiti("../src/new/dev/h2h-lab/model.ts");
const weeks = (w) => [...new Set(Object.values(w.results).flatMap((l) => l.map((g) => g.episode)))].sort((a, b) => a - b);
const every = (f, o) => {
  for (const [name, w] of Object.entries(M.WORLDS)) {
    const l = new M.League(w, o);
    for (const n of weeks(w)) for (const [a, b] of l.pairs(n)) f(l, n, a, b, `${name} ${n} ${a}-${b}`);
  }
};

test("a side's starters add up to its score, and the score is the engine's", () =>
  every((l, n, a, b, at) => {
    const m = l.match(n, a, b, "after");
    for (const s of [m.a, m.b].filter(Boolean)) assert.equal(s.total, M.sum(s.starters), at);
    for (const s of [m.a, m.b].filter(Boolean)) for (const p of s.starters) assert.equal(p.points, M.sum(p.why.map((w) => ({ points: w.p }))), `${at} ${p.id}`);
    const g = l.w.results[a].find((x) => x.episode === n);
    // (Sitting it out: on nobody's record, and nobody's points to beat.)
    if (!g) return assert.deepEqual([m.b, m.middle, m.winner], [null, null, null], at);
    assert.equal(m.a.total, g.us, at);
    if (!b && g.median) assert.deepEqual([m.middle.total, m.winner], [g.them, g.r === "W" ? "a" : g.r === "L" ? "b" : "tie"], at);
    if (b) assert.deepEqual([m.b.total, m.winner], [g.them, g.r === "W" ? "a" : g.r === "L" ? "b" : "tie"], at);
  }));

test("the lines across have everybody who was started, once", () =>
  every((l, n, a, b, at) => {
    if (!b) return;
    const m = l.match(n, a, b, "after");
    const x = M.lines(m);
    const ids = (k) => [...x.pairs.flatMap((p) => (p[k] ? [p[k].id] : [])), ...x.both.map((p) => p.id)].sort();
    assert.deepEqual(ids("a"), m.a.starters.map((p) => p.id).sort(), at);
    assert.deepEqual(ids("b"), m.b.starters.map((p) => p.id).sort(), at);
  }));

test("before the lock: no score, nobody's nights to come, and theirs hidden unless each person is on one team", () => {
  every((l, n, a, b, at) => {
    const m = l.match(n, a, b, "before");
    assert.equal(m.a.total, null, at);
    for (const s of [m.a, m.b].filter(Boolean)) {
      if (!s.you) assert.equal(s.starters, null, at);
      for (const p of s.starters ?? []) assert.ok(s.team.some((q) => q.id === p.id), at);
      for (const p of s.team) assert.ok(p.nights.every((x) => x.n < n) && p.points === null, at);
    }
  });
  every((l, n, a, b, at) => b && assert.ok(l.match(n, a, b, "before").b.starters, at), { open: true });
});

// (A level playoff is the engine's own today: the better seed. The rest are the proposal's.)
test("a tie by the season's points: only a level one is given, and to whoever had more going in", () => {
  let [ties, left] = [0, 0];
  every((l, n, a, b, at) => {
    if (!b) return;
    const m = l.match(n, a, b, "after");
    if (m.a.total !== m.b.total) return assert.equal(m.level, null, at);
    ties++;
    if (m.winner === "tie") left++;
    else if (!m.round) assert.ok(l.season(m.winner === "a" ? a : b, n - 1) >= l.season(m.winner === "a" ? b : a, n - 1), at);
  }, { settle: true });
  assert.ok(ties > 0 && left < ties);
});
