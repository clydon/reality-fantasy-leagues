// A question at every ad break (src/lib/sports/ask-pace.ts and its football, ask-football.ts; BACKLOG 1126): how many a game, which breaks, the quiet times, never two alike running, one on what's
// about to happen at every moment, the same on every phone, its chips, and when it's brought up. On the five recorded NFL games in tests/fixtures/espn; over the whole of 2025 it's
// scripts/dev-test/calls-how-many.js --pace. What the quick ones say and come to: quick.test.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { askedAt, EVEN, firstAt, GAP_MS, questionNow, questionsOf, quickAt } = jiti("../src/lib/sports/ask-pace.ts");
const { hurtAt } = jiti("../src/lib/sports/ask-football.ts");
const { FAIR, SETTLE_MS } = jiti("../src/lib/sports/call-prompt.ts");
const { changesAt } = jiti("../src/lib/sports/call-fair.ts");
const { standingOf } = jiti("../src/lib/sports/call-view.ts");
const { CHIPS, DOUBLE } = jiti("../src/lib/sports/call-points.ts");
const { factsOf, inputOf } = jiti("../src/play/facts.ts");

const MIN = 60_000;
const load = (id) => {
  const facts = factsOf(id, JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/espn", `nfl-${id}.json`), "utf8")));
  const made = (p, k) => facts.plays.reduce((n, x) => n + (x.deltas?.[p.id]?.[k] ?? 0), 0);
  const averages = Object.values(facts.people).map((p) => ({ id: p.id, name: p.name, side: p.team, position: null, PYDS: made(p, "PYDS"), RYDS: made(p, "RYDS"), RECYDS: made(p, "RECYDS") }));
  const read = (plays, more = {}) => ({ ...inputOf(facts, plays, averages, []), ...more });
  return { id, facts, read, plays: facts.plays, all: questionsOf(read(facts.plays)) };
};
const games = ["401872958", "401872999", "401873017", "401873031", "401873105"].map(load);
const timeOf = (p) => Date.parse(p.at);
const clock = (p) => ((m) => (m ? Number(m[1]) * 60 + Number(m[2]) : 900))(/^(\d+):(\d+)/.exec(p.clock ?? ""));
const QUICK = new Set(["football-line", "football-first", "football-catch", "drive", "football-down", "football-before", "football-how", "football-ball", "football-opens", "next", "touchdown"]);
const each = (f) => games.forEach((g) => g.all.forEach((q, n) => f(q, g, n)));
const from = (q, g) => g.plays[askedAt(q, g.plays)];

test("about eighteen a game, one before the kickoff and one in each quarter at least", () => {
  for (const g of games) {
    assert.ok(g.all.length >= 14 && g.all.length <= 22, `${g.id}: ${g.all.length}`);
    assert.equal(g.all[0].kind, "football-opens");
    for (const period of [1, 2, 3, 4]) assert.ok(g.all.some((q) => from(q, g)?.period === period), `${g.id}: none in the ${period}`);
    assert.ok(g.all.some((q) => from(q, g)?.kind === "end-of-half" && q.id === from(q, g).id), "the half has its own");
  }
  const mean = games.reduce((n, g) => n + g.all.length, 0) / games.length;
  assert.ok(mean >= 16 && mean <= 20, `${mean}`);
});

test("only at television's breaks, four minutes apart, and never while somebody's hurt or in the quiet times", () => {
  each((q, g, n) => {
    if (n) assert.ok(q.at - g.all[n - 1].at >= GAP_MS, `${g.id} ${q.text}`);
    const p = from(q, g);
    if (!p) return assert.equal(q.kind, "football-opens");
    const i = g.plays.indexOf(p);
    const sum = (x) => Object.values(x?.score ?? {}).reduce((a, b) => a + b, 0);
    assert.ok(/^end|two-minute|official-timeout/.test(p.kind) || sum(p) !== sum(g.plays[i - 1]), `${g.id} ${p.kind}: an ad break`);
    assert.ok(!hurtAt(g.plays, i));
    if (!/^end/.test(p.kind)) {
      assert.ok(!(p.period === 4 && clock(p) < 150), "the game's last two and a half minutes ask nothing");
      assert.ok(!(p.period === 2 && clock(p) < 75), "nor the half's last one and a quarter");
      assert.ok(!(p.period === 1 && clock(p) > 750), "nor the game's first two and a half");
    }
  });
});

test("never the same kind twice running", () => {
  each((q, g, n) => {
    const was = g.all[n - 1];
    if (!was) return;
    assert.notEqual(q.kind, was.kind, `${g.id} ${q.text}`);
  });
});

test("neither answer's likelier than two in three, and a quick one's nearer even than that", () => {
  each((q) => {
    const odds = Object.values(q.odds);
    assert.equal(odds.length, 2);
    assert.equal(odds[0] + odds[1], 100);
    assert.ok(Math.max(...odds) <= Math.round(100 * (QUICK.has(q.kind) && !["next", "touchdown", "football-opens"].includes(q.kind) ? EVEN : FAIR)), `${q.text} ${odds}`);
  });
});

test("most of the time there's one that'll be known in minutes, and never more than three of the long ones", () => {
  let [near, whole] = [0, 0];
  for (const g of games) {
    const known = g.all.map((q) => standingOf(q.make, g.plays, true).at);
    for (let t = timeOf(g.plays[0]); t < timeOf(g.plays.at(-1)); t += MIN) {
      const on = g.all.flatMap((q, n) => (q.at <= t && known[n] > t ? [q] : []));
      assert.ok(on.filter((q) => !QUICK.has(q.kind)).length <= 4, "(the half's comes whatever's on)");
      whole++;
      near += Number(on.length > 0);
    }
  }
  assert.ok(near / whole > 0.85, `something's riding ${Math.round((100 * near) / whole)}% of the game`);
});

test("double chips in the 4th quarter, the one at the end of the 3rd with them, and never before", () => {
  each((q, g) => {
    const p = from(q, g);
    assert.deepEqual(q.make.chips, p && (p.period === 4 || (p.period === 3 && /^end/.test(p.kind))) ? DOUBLE : CHIPS);
  });
  assert.ok(games.every((g) => g.all.some((q) => q.make.chips === DOUBLE)));
});

test("the same whenever it's worked out: from the plays up to each break alone", () => {
  for (const g of games)
    for (let n = 1; n <= g.plays.length; n += 7) {
      const so = questionsOf(g.read(g.plays.slice(0, n)));
      assert.deepEqual(so, g.all.filter((q) => (askedAt(q, g.plays.slice(0, n)) ?? Infinity) < n), `${g.id} after ${n}`);
    }
});

test("before the kickoff, with no plays yet: who scores first, from three minutes before it was to begin", () => {
  const g = games[0];
  const starts = timeOf(g.plays[0]) - 2 * MIN;
  const [q, ...rest] = questionsOf(g.read([], { starts }));
  assert.equal(rest.length, 0);
  assert.equal(q.text, "Who scores first?");
  assert.equal(q.at, starts - 3 * MIN);
  assert.equal(questionNow([q], [], starts - 4 * MIN), null, "not an hour early");
  assert.equal(questionNow([q], [], starts - MIN)?.id, q.id);
  assert.equal(questionNow([q], [], starts + 1), null, "never brought up once it's begun");
  assert.deepEqual(questionsOf(g.read([], { starts: null })), [], "no telling when, and nothing's asked");
});

test("the 2nd half's own comes by the clock, as half-time ends, with no play to bring it", () => {
  for (const g of games) {
    const i = g.plays.findIndex((p) => p.kind === "end-of-half" && p.period === 2);
    const plays = g.plays.slice(0, i + 1);
    const so = questionsOf(g.read(plays));
    const q = so.at(-1);
    if (q.id === g.plays[i].id) continue;
    assert.equal(q.id, `${g.plays[i].id}.3`);
    assert.match(q.id, /^\d{6,24}\.3$/);
    assert.equal(q.at, timeOf(g.plays[i]) + 11 * MIN);
    assert.equal(questionNow(so, plays, timeOf(g.plays[i]) + 2 * MIN)?.id, g.plays[i].id, "the half's own first");
    assert.equal(questionNow(so, plays, q.at + SETTLE_MS)?.id, q.id);
    const snap = g.plays.findIndex((p, k) => k > i && !/kickoff|^end|timeout|warning/.test(p.kind));
    assert.equal(changesAt(q, g.plays), Date.parse(g.plays[snap].ran ?? g.plays[snap].at), "and the first snap of it shuts that");
  }
  assert.ok(games.some((g) => g.all.some((q) => /\.3$/.test(q.id))));
});

test("brought up once its play's been seen, and gone at the next snap", () => {
  each((q, g) => {
    const i = askedAt(q, g.plays);
    if (i < 0 || /\.3$/.test(q.id)) return;
    const upTo = g.plays.slice(0, i + 1);
    assert.equal(questionNow(g.all.filter((x) => x.at <= q.at), upTo, q.at + 1_000)?.id === q.id, false, "the play first");
    assert.equal(questionNow(g.all, upTo, q.at + SETTLE_MS)?.id, q.id);
    const c = changesAt(q, g.plays);
    if (c == null) return;
    const k = g.plays.findIndex((p) => Date.parse(p.ran ?? p.at) === c);
    assert.equal(questionNow(g.all.filter((x) => x.at <= q.at), g.plays.slice(0, k + 1), q.at + SETTLE_MS), null);
  });
});

test("a call somebody made, and the one a night began with, has four minutes to itself and no more", () => {
  const g = games[0];
  const q = g.all[6];
  const calls = [{ at: q.at - 2 * MIN, text: "Who scores next?" }];
  assert.ok(!questionsOf(g.read(g.plays, { calls })).some((x) => x.id === q.id));
  calls[0].at = q.at - GAP_MS;
  assert.ok(questionsOf(g.read(g.plays, { calls })).some((x) => x.id === q.id));
});

test("one that's called off is as if it had never been asked: the next break has one", () => {
  // A drive that was to be theirs, and the kick was got back.
  for (const g of games) {
    const n = g.all.findIndex((q, k) => ["football-line", "football-first", "drive", "football-catch"].includes(q.kind) && g.plays[askedAt(q, g.plays) + 1]?.kind === "kickoff" && g.all[k + 1]);
    if (n < 0) continue;
    const q = g.all[n];
    const i = askedAt(q, g.plays);
    const other = g.facts.sides.find((s) => s.id !== q.team).id;
    const plays = g.plays.map((p, k) => (k > i + 1 && k < i + 4 ? { ...p, team: other } : p));
    const so = questionsOf(g.read(plays));
    assert.ok(so.some((x) => x.id === q.id));
    return;
  }
  assert.fail("no such drive in any of them");
});

test("walking in between breaks there's one at once, with its chips; and every quick one there could be at a break is ready to be held to", () => {
  const g = games[1];
  const q = firstAt(g.read(g.plays.slice(0, 40)), timeOf(g.plays[39]) + 5_000);
  assert.ok(q && q.make.chips);
  each((x, h) => {
    const i = askedAt(x, h.plays);
    if (!["football-line", "football-first", "football-catch", "football-down", "football-before", "football-how", "football-ball", "football-opens"].includes(x.kind) || /\.3$/.test(x.id)) return;
    assert.ok(quickAt(h.read(h.plays.slice(0, i + 1)), i).some((y) => y.text === x.text && JSON.stringify(y.odds) === JSON.stringify(x.odds)), x.text);
  });
});
