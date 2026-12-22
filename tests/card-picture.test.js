// The picture in a game's card (docs/PLAN-play.md slice 1; src/lib/game/card-picture.ts): which picture each kind of game gets from its own
// facts, that every step back is what it was then, and that it says nothing past what the view holds. Views made by hand (no server, no
// database). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { fitsClosed, pictureOf, raceOf, hasLow, hasRest } = jiti("../src/lib/game/card-picture.ts");

/** A game view's parts the picture reads: `nights` each seat's points an episode, `rows` what else a seat's row carries. */
function game({ nights, you = "ann", rows = {}, facts = {}, page = {}, plays = {}, squares = {}, from = 1, ...rest }) {
  const ids = Object.keys(nights);
  const episodes = nights[ids[0]].map((_, i) => from + i);
  const upTo = (id, i) => nights[id].slice(0, i + 1).reduce((a, b) => a + b, 0);
  const table = ids.map((id) => ({ playerId: id, userId: `u-${id}`, name: `${id[0].toUpperCase()}${id.slice(1)} Smith`, you: id === you, bot: false, total: upTo(id, 99), team: [], picks: [], ...(rows[id] ?? {}) }));
  for (const r of table) r.place = 1 + table.filter((x) => x.total > r.total).length;
  const sq = Object.fromEntries(ids.map((id) => [id, episodes.map((n, i) => ({ episode: n, points: nights[id][i], total: upTo(id, i), best: false, ...(squares[id]?.[i] ?? {}) }))]));
  return { leagueId: "L", drafting: false, over: false, from, table, cast: [], coop: null, season: null, prices: null, page: { main: "team", rank: "total", questions: [], ...page, facts: { start: 3, cut: null, lives: null, bank: null, ...facts } }, plays: { kind: "points", blocks: ["lineup"], episodes, rows: sq, ...plays }, ...rest };
}
const NIGHTS = { bo: [3, 1, 2], ann: [1, 1, 6], cy: [2, 5, 0] };

test("points are a race: you first, then by place, the start before the first episode", () => {
  const p = pictureOf(game({ nights: NIGHTS }));
  assert.equal(p.kind, "race");
  assert.deepEqual(p.seats.map((s) => s.playerId), ["ann", "cy", "bo"]);
  assert.deepEqual(p.totals, { ann: [0, 1, 2, 8], bo: [0, 3, 4, 6], cy: [0, 2, 7, 7] });
  // A step back is the season as it was then, never what came after.
  assert.deepEqual(raceOf(p, 2, (n) => `Ep ${n}`), { steps: ["Ep 1", "Ep 2"], lines: [{ id: "u-ann", name: "You", you: true, totals: [0, 1, 2] }, { id: "u-cy", name: "Cy", you: false, totals: [0, 2, 7] }, { id: "u-bo", name: "Bo", you: false, totals: [0, 3, 4] }] });
  // The closed card's own line says a race; the graph waits for the opened one.
  assert.equal(hasLow(p), false);
});

test("nothing to show: before a point, on your own, a draft on, the public pool, a game in stages", () => {
  assert.equal(pictureOf(game({ nights: { ann: [0, 0], bo: [0, 0] } })), null);
  assert.equal(pictureOf(game({ nights: { ann: [1, 2] } })), null);
  assert.equal(pictureOf(game({ nights: { ann: [], bo: [] } })), null);
  assert.equal(pictureOf(game({ nights: NIGHTS, drafting: true })), null);
  assert.equal(pictureOf(game({ nights: NIGHTS, solo: "public" })), null);
  assert.equal(pictureOf(game({ nights: NIGHTS, plays: { kind: "staged" } })), null);
});

test("a cut every episode falls on the night's points, whatever anyone had in all", () => {
  const g = game({ nights: { ann: [9, 0, 0], bo: [1, 4, 5], cy: [3, 2, 0] }, facts: { cut: { every: 1, out: 1 } }, rows: { ann: { outAt: 2 }, cy: { outAt: 3 } } });
  const p = pictureOf(g);
  assert.equal(p.kind, "cut");
  assert.deepEqual(p.points, { ann: [9, 0, 0], bo: [1, 4, 5], cy: [3, 2, 0] });
  assert.deepEqual(p.out, { ann: 2, bo: null, cy: 3 });
  assert.ok(hasLow(p) && !hasRest(p));
});

test("a cut every two episodes counts from the last one, from the game's own start; one after an episode, the total", () => {
  const nights = { ann: [1, 2, 3, 4], bo: [5, 5, 1, 1] };
  assert.deepEqual(pictureOf(game({ nights, from: 6, facts: { cut: { every: 2, out: 1 } } })).points, { ann: [1, 3, 3, 7], bo: [5, 10, 1, 2] });
  assert.deepEqual(pictureOf(game({ nights, facts: { cut: { every: null, episode: 4, out: 1 } } })).points, { ann: [1, 3, 6, 10], bo: [5, 10, 11, 12] });
});

test("a pool's picks: stood, fell, forgiven or bought back, a night skipped or not yet decided left empty", () => {
  const pick = (episode, x) => ({ episode, castawayId: `c${episode}`, correct: true, ...x });
  const g = game({
    nights: { ann: [1, 0, 0, 0], bo: [1, 1, 1, 1] },
    plays: { kind: "pick" },
    facts: { start: null, lives: 2 },
    rows: { ann: { picks: [pick(1, { lives: 2 }), pick(2, { correct: false, lifeLost: true, lives: 1 }), pick(3, { correct: false, forgiven: true, lives: 1 }), pick(4, { skipped: true, correct: null, lives: 1 })] }, bo: { picks: [1, 2, 3, 4].map((n) => pick(n, { lives: 2 })) } },
  });
  const p = pictureOf(g);
  assert.deepEqual(p.picks.ann, [{ id: "c1", state: "stood" }, { id: "c2", state: "fell" }, { id: "c3", state: "saved" }, null]);
  assert.deepEqual(p.left.ann, [2, 1, 1, 1]);
  // Someone who only watches has no picks of their own for the closed card.
  assert.equal(hasLow(p), true);
  assert.equal(hasLow(pictureOf({ ...g, table: g.table.map((r) => ({ ...r, you: false })) })), false);
});

test("two picks on a night: the photo is whoever it turned on; a life bought back still fell", () => {
  const second = (id, correct, x = {}) => ({ second: { id, correct, void: false, ...x } });
  const picks = [{ episode: 1, castawayId: "a", correct: true, ...second("b", false), lifeLost: true, lives: 1 }, { episode: 2, castawayId: "a", correct: true, ...second("b", false, { void: true }), lives: 1 }, { episode: 3, castawayId: "a", correct: false, ...second("b", false), lifeLost: true, boughtBack: 2, lives: 1 }];
  const p = pictureOf(game({ nights: { ann: [1, 1, 0] }, plays: { kind: "pick" }, facts: { start: null, lives: 2 }, rows: { ann: { picks } } }));
  assert.deepEqual(p.picks.ann, [{ id: "b", state: "fell" }, { id: "a", state: "stood" }, { id: "a", state: "fell" }]);
});

test("a race is run to its finish; everyone's picks fit a closed card up to four people", () => {
  assert.equal(pictureOf(game({ nights: NIGHTS, plays: { kind: "race", target: 50 } })).to, 50);
  assert.equal(pictureOf(game({ nights: NIGHTS })).to, null);
  const pool = (n) => pictureOf(game({ nights: Object.fromEntries(["ann", "bo", "cy", "di", "ed"].slice(0, n).map((x) => [x, [1]])), plays: { kind: "pick" }, facts: { start: null }, rows: { ann: { picks: [{ episode: 1, castawayId: "a", correct: true }] } } }));
  assert.deepEqual([fitsClosed(pool(4)), fitsClosed(pool(5))], [true, false]);
});

test("a team drafted once and kept is the team; one you choose from is the race", () => {
  const rows = { ann: { team: ["a", "b"] }, bo: { team: ["c"] } };
  const nights = { ann: [1, 2], bo: [2, 2] };
  const p = pictureOf(game({ nights, rows, facts: { start: null } }));
  assert.equal(p.kind, "team");
  assert.deepEqual([p.team.ann, p.totals.ann], [["a", "b"], [1, 3]]);
  assert.equal(pictureOf(game({ nights, rows, facts: { start: 1 } })).kind, "race");
});

test("a market starts from what everyone was given, blind or not", () => {
  const worth = { start: 100, episodes: [1, 2], seats: { ann: [90, 120], bo: [110, 80] }, prices: { x: [20, 0] }, cash: {} };
  const p = pictureOf(game({ nights: { ann: [1, 1], bo: [1, 1] }, rows: { ann: { team: ["x"] } }, season: { worth } }));
  assert.equal(p.kind, "worth");
  assert.deepEqual(raceOf(p, 1, String).lines.map((l) => l.totals), [[100, 90], [100, 110]]);
  assert.deepEqual(p.held, [{ id: "x", price: [20, 0] }]);
});

test("together: the nights in order, and whom most of you said", () => {
  const coop = { lives: 2, of: 3, lost: [{ episode: 2 }], nights: [{ episode: 2, saved: false, answers: [{ seat: "ann", answer: "x", right: false }] }, { episode: 1, saved: true, answers: [{ seat: "ann", answer: "x", right: false }, { seat: "bo", answer: "y", right: true }, { seat: "cy", answer: "y", right: true }] }] };
  const p = pictureOf(game({ nights: NIGHTS, coop, cast: [{ id: "x" }, { id: "y" }] }));
  assert.deepEqual([p.kind, p.steps, p.of, p.nights], ["lives", [1, 2], 3, [{ saved: true, said: "y" }, { saved: false, said: "x" }]]);
});

test("head to head counts wins, a tie half; a game won by episodes, the episodes", () => {
  const r = (xs) => xs.map((x) => ({ result: { r: x } }));
  const h2h = pictureOf(game({ nights: { ann: [1, 1, 9], bo: [2, 1, 1] }, plays: { kind: "result" }, squares: { ann: r(["L", "T", "W"]), bo: r(["W", "T", "L"]) } }));
  assert.deepEqual([h2h.unit, h2h.totals], ["Wins", { ann: [0, 0, 0.5, 1.5], bo: [0, 1, 1.5, 1.5] }]);
  const won = pictureOf(game({ nights: { ann: [1, 1], bo: [2, 0] }, plays: { kind: "won" }, squares: { ann: [{}, { won: true }], bo: [{ won: true }, {}] } }));
  assert.deepEqual([won.unit, won.totals.ann], ["Won", [0, 0, 1]]);
});

test("a sport by categories is you against whoever you played, turned so yours is first", () => {
  const cats = [{ stat: "PTS", a: 10, b: 20, won: "b" }, { stat: "TO", a: 3, b: 3, won: null }];
  const p = pictureOf(game({ nights: { ann: [1], bo: [2], cy: [0] }, categories: { stats: ["PTS", "TO"], better: { TO: "lower" }, rates: [], weeks: [{ episode: 1, a: "bo", b: "ann", median: false, round: null, cats }, { episode: 1, a: "cy", b: null, median: false, round: null, cats: [] }] } }));
  assert.deepEqual(p.seats.map((s) => s.playerId), ["ann", "bo"]);
  assert.deepEqual(p.weeks, [[{ stat: "PTS", a: 20, b: 10, won: "a" }, { stat: "TO", a: 3, b: 3, won: null }]]);
});
