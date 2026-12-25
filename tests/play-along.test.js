// Playing along in a party or a public lobby (src/play/room/along.ts): what each pick came to, by the app's own scoring over a real game's plays, the same
// on every phone, and nothing for one that reached the room after the kickoff.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { comeTo, fantasyOf, menOf, numbersOf, tdsOf } = jiti("../src/play/room/along.ts");
const { linesOf } = jiti("../src/play/espn.ts");
const { linePoints } = jiti("../src/lib/sports/spec.ts");
const { facts } = require("../src/play/kept-game.json");
const FOOTBALL = require("../src/lib/sports/defaults/football.json");

const KICK = Date.parse(facts.plays[0].at);
const T = KICK - 60_000;
const [away, home] = facts.sides;
const last = facts.plays.at(-1).score;
const won = last[away.id] > last[home.id] ? away.id : home.id;
const made = fantasyOf(facts);
const best = Object.entries(made).sort((a, b) => b[1] - a[1]);
const on = (picks, more = {}) => comeTo({ picks, facts, over: true, me: "me", ...more });
const upTo = (n) => ({ ...facts, plays: facts.plays.slice(0, n) });

test("fantasy points are the app's own, by its one-game draft's table", () => {
  const { football } = jiti("../src/play/sports.ts");
  const lines = linesOf(facts);
  assert.ok(best.length > 15 && best[0][1] > 10, JSON.stringify(best.slice(0, 3)));
  for (const [id, n] of best) assert.equal(n, Math.round(linePoints(FOOTBALL.specs.short.spec.score, football.full(lines[id])).points * 100) / 100);
  // By hand, for whoever had the most catches: half a point each, a tenth a yard, six a touchdown.
  const [who, l] = Object.entries(lines).filter(([, l]) => l.REC && !l.RATT && !l.FUML && !l["2PT"]).sort((a, b) => b[1].REC - a[1].REC)[0];
  assert.equal(made[who], Math.round((l.REC * 0.5 + (l.RECYDS ?? 0) * 0.1 + (l.RECTD ?? 0) * 6) * 100) / 100);
});

test("pick a few: three people's points added up, the most first, level sharing a place", () => {
  const [a, b, c, d] = best.map((x) => x[0]);
  const r = on({ few: { me: { x: [a, b, d], t: T }, mo: { x: [a, b, c], t: T }, kit: { x: [d, b, a], t: T }, al: { x: ["1", "2", "3"], t: T } } })[0];
  assert.deepEqual(r.rows.map((x) => [x.who, x.place]), [["mo", 1], ["kit", 2], ["me", 2], ["al", 4]]);
  assert.equal(r.mine.n, Math.round((made[a] + made[b] + made[d]) * 100) / 100);
  assert.deepEqual(r.parts.map((p) => p.n), [a, b, d].map((x) => made[x]));
  assert.equal(r.of, 4);
});

test("in by the kickoff: one that reached the room after the first play counts for nobody, whatever it says", () => {
  const pick = (t) => ({ winner: { me: { x: [won], t }, mo: { x: [won], t: T } } });
  assert.equal(on(pick(T))[0].of, 2);
  assert.equal(on(pick(KICK + 1))[0].of, 1);
  assert.equal(on(pick(KICK + 1))[0].mine, null);
  assert.equal(on(pick(KICK + 1), { back: true })[0].of, 2, "played back, the room shut them itself");
  assert.equal(on(pick(T), { out: new Set(["mo"]) })[0].of, 1);
});

test("who wins, three picks: how it's going isn't a result till the final", () => {
  const picks = { winner: { me: { x: [won], t: T }, mo: { x: [won === away.id ? home.id : away.id], t: T } }, three: { me: { x: [won, best[0][0], last[away.id] + last[home.id] > facts.total ? "over" : "under", String(facts.total)], t: T } } };
  const half = on(picks, { facts: upTo(60), over: false });
  assert.ok(half.every((r) => !r.done && r.mine.place == null));
  assert.deepEqual(half[0].parts, [{ id: won, n: null, right: null }]);
  assert.equal(half[1].parts[1].right, null);
  const [w, t] = on(picks);
  assert.deepEqual(w.rows.map((r) => [r.who, r.n, r.place]), [["me", 1, 1], ["mo", 0, 2]]);
  assert.deepEqual(t.parts.map((p) => p.right), [true, true, true]);
  assert.equal(t.mine.n, 3);
});
test("three picks: a line nobody had isn't one", () => {
  const x = (n) => ({ three: { me: { x: [won, best[0][0], "over", String(n)], t: T } } });
  assert.equal(on(x(facts.total + 2)).length, 1);
  assert.equal(on(x(3.5)).length, 0);
});

test("touchdowns: one for each they score, and nobody's for throwing it", () => {
  const lines = linesOf(facts);
  const scorers = Object.keys(lines).filter((id) => tdsOf(lines[id]) > 0);
  const all = scorers.reduce((n, id) => n + tdsOf(lines[id]), 0);
  assert.ok(scorers.length > 1 && all <= 12, `${all}`);
  const qb = Object.keys(lines).find((id) => lines[id].PTD && !tdsOf(lines[id]));
  const r = on({ td: { me: { x: [scorers[0], scorers[1], qb], t: T }, mo: { x: [qb, "1", "2"], t: T } } })[0];
  assert.equal(r.mine.n, tdsOf(lines[scorers[0]]) + tdsOf(lines[scorers[1]]));
  assert.deepEqual(r.parts.map((p) => p.right), [true, true, false]);
  assert.equal(r.rows[1].n, 0);
});

test("squares: the numbers come from the room's draw, and a hundred between them have every point there is", () => {
  const seed = "0123456789abcdef0123456789abcdef";
  const squares = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`p${i}`, { x: [String(i)], t: T }]));
  const r = on({ squares }, { seed, me: "p7" })[0];
  assert.equal(r.rows.reduce((n, x) => n + x.n, 0), 100);
  const top = Number(r.rows[0].who.slice(1));
  const cell = Array.from({ length: 100 }, (_, i) => i).find((i) => ((n) => n.home === last[home.id] % 10 && n.away === last[away.id] % 10)(numbersOf(seed, i)));
  assert.ok(r.rows.find((x) => x.who === `p${cell}`).n >= 40, "the final's square has forty at least");
  assert.ok(r.rows[0].n >= 40 && top >= 0);
  assert.equal(on({ squares }, { seed, me: "p7", facts: upTo(5), over: false })[0].rows[0].n, 0);
});

test("everybody's phone has the same", () => {
  const picks = { few: Object.fromEntries(best.slice(0, 20).map(([id], i) => [`p${i}`, { x: [id, best[(i + 3) % 20][0], best[(i + 7) % 20][0]], t: T }])) };
  const as = (me) => on(picks, { me })[0].rows;
  assert.deepEqual(as("p1"), as("p9"));
});

test("who there is to pick: whoever throws, runs and catches for them, by what they make a game, and nobody who's out", () => {
  const l = (id, name, pos, stats) => ({ athlete: { id, displayName: name, position: { abbreviation: pos } }, statistics: [{ name: "x", stats: Object.entries({ gamesPlayed: 10, ...stats }).map(([name, value]) => ({ name, value })) }] });
  const page = { results: [
    { name: "passing", leaders: [l("1", "Al Thrower", "QB", { passingYards: 2500, passingTouchdowns: 20, interceptions: 10, passingFumblesLost: 1 })] },
    { name: "rushing", leaders: [l("1", "Al Thrower", "QB", { rushingYards: 100, rushingTouchdowns: 1, rushingFumblesLost: 1 }), l("2", "Bo Runner", "RB", { rushingYards: 1000, rushingTouchdowns: 10 })] },
    { name: "receiving", leaders: [l("2", "Bo Runner", "RB", { receptions: 40, receivingYards: 300, receivingTouchdowns: 0, receivingFumblesLost: 1 }), l("3", "Cy New", "WR", { receptions: 5, receivingYards: 60, gamesPlayed: 1 }), l("4", "Di Hurt", "TE", { receptions: 50, receivingYards: 600 })] },
    { name: "defensive", leaders: [l("9", "Ed Tackle", "LB", {})] },
  ] };
  const men = menOf([page, null], new Set(["4"]));
  assert.deepEqual(men.map((m) => [m.name, m.pos, m.avg]), [["Bo Runner", "RB", 20.8], ["Al Thrower", "QB", 18.2], ["Cy New", "WR", null]]);
});
