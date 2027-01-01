// The Games tab's card opened, in words (src/new/show/card-rows.ts; docs/design-round/l7-p16-card-shape.md): the night's one line, who has
// moved for the next episode, why one of yours scored, a market's and couch teams' columns, and a long list's window. Small made-up games; the
// 14 real ones are glance.test.js's. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const R = jiti("../src/new/show/card-rows.ts");
const G = jiti("../src/lib/game/glance.ts");

const NAMES = ["Alex", "Riley", "Jordan", "Sam"];
const name = (c) => c.name;
const ep = (n) => `Ep ${n}`;
const cast = [
  { id: "a", name: "Mike", photo: null, left: false, out: null },
  { id: "b", name: "Eric", photo: null, left: false, out: null },
  { id: "c", name: "Thien", photo: null, left: true, knocked: true, out: 5 },
  { id: "d", name: "Devin", photo: null, left: true, knocked: false, out: 5 },
];
/** A game of four with alex as "you", its table from [place, total, week, more]. */
function game(rows, over = {}) {
  return {
    leagueId: "l", name: "A game", through: 5, from: 1, over: false, cast, coop: null, matchups: null, twists: { out: [] }, lineup: null,
    page: { main: "team", rank: "total", get: "draft", places: [], questions: [], facts: { start: 2, bank: null, lives: null, raceTo: null, cut: null, scoreBy: null, teams: null, ...(over.facts ?? {}) }, ...(over.page ?? {}) },
    table: rows.map(([place, total, week, more = {}], i) => ({ playerId: `p${i}`, userId: `u${i}`, name: NAMES[i], you: i === 0, bot: false, rank: String(place), place, total, week, points: total, team: [], last: [], picks: [], calls: 0, record: null, side: null, handicap: null, weeks: [], ...more })),
    plays: { kind: "points", blocks: [], episodes: [1, 2, 3, 4, 5], next: null, target: null, lives: null, rows: {} },
    ...Object.fromEntries(Object.entries(over).filter(([k]) => k !== "page" && k !== "facts")),
  };
}
const listOf = (g, more = {}) => {
  const gl = G.glanceOf(g, { next: 6 });
  return R.cardList({ whole: g, wholeGl: gl, played: g, playedGl: gl, n: 5, ep, over: false, name, ...more });
};
const week = (started, bench = [], more = {}) => ({ episode: 5, total: started.reduce((n, s) => n + s.points, 0), predictions: 0, started, bench, ...more });

test("yours says why, each with what it paid or cost; the bench after", () => {
  const w = week([{ id: "a", points: 7.5, why: ["Won the Immunity challenge", "Won the Reward challenge", "Voted with the majority"], whyPts: [4, 1.5, 1] }, { id: "b", points: 0.5, why: ["Voted with the majority", "Sat out a challenge"], whyPts: [1, -0.5] }], [{ id: "d", points: 3 }]);
  const l = listOf(game([[2, 25, 8, { weeks: [w] }], [1, 28, 8, { weeks: [w] }]]));
  const [riley, you] = l.groups[0].rows;
  assert.equal(you.plays[0].why, "won the Immunity challenge +4, won the Reward challenge +1.5, voted with the majority +1");
  assert.equal(you.plays[1].why, "voted with the majority +1, sat out a challenge −0.5");
  assert.equal(you.bench, "Devin +3 on your bench");
  assert.equal(riley.plays[0].why, null, "nobody else's is explained");
  assert.equal(riley.bench, null);
  assert.deepEqual(riley.plays.map((x) => [x.name, x.amount]), [["Mike", "+7.5"], ["Eric", "+0.5"]]);
  assert.deepEqual(you.night, { text: "+8", up: true });
});

test("couch teams: a head a team by its own place and number, its people under it with none", () => {
  const side = (id, points, place) => ({ side: { id, name: null, points, place, rank: String(place), now: true } });
  const teams = { made: "draw", score: "mean", of: 2, set: true, yours: "a", teams: [{ id: "b", name: null, members: ["p1", "p2"], points: 37, place: 1, rank: "1" }, { id: "a", name: null, members: ["p0", "p3"], points: 34.5, place: 2, rank: "2" }] };
  const g = game([[3, 36, 8, side("a", 34.5, 2)], [1, 37, 6, side("b", 37, 1)], [1, 37, 4, side("b", 37, 1)], [3, 33, 6, side("a", 34.5, 2)]], { teams, facts: { teams: 2 } });
  const l = listOf(g);
  assert.equal(l.head, "Average");
  assert.deepEqual(l.groups.map((x) => [x.team.place, x.team.names, x.team.value, x.team.night.text]), [[1, "Riley and Jordan", "37", "+5"], [2, "You and Sam", "34.5", "+7"]]);
  assert.ok(l.groups.every((x) => x.rows.every((r) => r.place === null)));
});

test("the night's line: who went home where that decides it, never a finalist", () => {
  const g = game([[1, 5, 5], [1, 5, 5]], { page: { main: "ladder", rank: "streak", get: "pick", places: [], questions: [], facts: { start: null, bank: null, lives: null, raceTo: null, cut: null, scoreBy: "survive" } } });
  const gl = G.glanceOf(g, { next: 6 });
  assert.equal(R.happened(gl, g, 5, { name, ep: "Ep 5" }), "Thien went home");
  assert.equal(R.happened(gl, g, 4, { name, ep: "Ep 4" }), "Nobody went home");
});

test("who has moved for the next episode, in the move's own word", () => {
  const p = (label, done) => ({ label, people: NAMES.map((n, i) => ({ playerId: `p${i}`, name: n, done: done.includes(i) })) });
  assert.equal(R.nextWords(p("picked", [1, 2]), "p0", "Ep 6"), "Ep 6: Riley and Jordan have picked · you and Sam haven't yet");
  assert.equal(R.nextWords(p("lineups set", [0]), "p0", "Ep 6"), "Ep 6: You are set · Riley, Jordan and Sam aren't yet");
  assert.equal(R.nextWords(p("lineups set", [1, 2, 3]), null, "Ep 6"), "Ep 6: Riley, Jordan and Sam are set · Alex isn't yet");
  assert.equal(R.nextWords(p("picked", [0, 1, 2, 3]), "p0", "Ep 6"), "Ep 6: everyone has picked");
  assert.equal(R.nextWords(p("lineups set", []), "p0", "Ep 6"), "Ep 6: nobody's set yet");
});

test("a long list keeps the leader, you and your neighbours", () => {
  const rows = Array.from({ length: 9 }, (_, i) => ({ p: { you: i === 7 }, i }));
  assert.deepEqual(R.shownRows(rows).map((r) => r.i), [0, 1, 2, 6, 7, 8]);
  assert.equal(R.shownRows(rows.slice(0, 6)).length, 6);
});

test("the couch against the show: everybody named is shown, one or three; the night's word once", () => {
  const of = (answer) => listOf(game([[1, 0, 0], [1, 0, 0]], { coop: { lives: 2, of: 3, lost: [], result: null, nights: [{ episode: 5, question: "Who goes home?", saved: true, answers: [{ seat: "p0", answer, right: true }] }] } })).groups.flatMap((x) => x.rows).find((r) => r.p.you);
  assert.deepEqual(of(["a", "c", "b"]).plays.map((x) => [x.name, x.word]), [["Mike", "right"], ["Thien", null], ["Eric", null]]);
  assert.deepEqual(of("c").plays.map((x) => [x.name, x.word]), [["Thien", "right"]]);
});
