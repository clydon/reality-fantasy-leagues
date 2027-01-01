// The picture in a game's card (docs/PLAN-play.md slice 1; src/lib/game/card-picture.ts): which picture each kind of game gets from its own
// facts, that every step back is what it was then, and that it says nothing past what the view holds. Views made by hand (no server, no
// database). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { fitsClosed, pictureOf, raceOf, racePicture, hasLow, hasRest } = jiti("../src/lib/game/card-picture.ts");

/** A game view's parts the picture reads: `nights` each seat's points an episode, `rows` what else a seat's row carries. */
function game({ nights, you = "ann", rows = {}, facts = {}, page = {}, plays = {}, squares = {}, from = 1, ...rest }) {
  const ids = Object.keys(nights);
  const episodes = nights[ids[0]].map((_, i) => from + i);
  const upTo = (id, i) => nights[id].slice(0, i + 1).reduce((a, b) => a + b, 0);
  const table = ids.map((id) => ({ playerId: id, userId: `u-${id}`, name: `${id[0].toUpperCase()}${id.slice(1)} Smith`, you: id === you, bot: false, total: upTo(id, 99), team: [], picks: [], weeks: [], ...(rows[id] ?? {}) }));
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

test("a race is run to its finish, on one track, and opens to its lines; everyone's picks fit a closed card up to four people", () => {
  const race = game({ nights: NIGHTS, plays: { kind: "race", target: 50 } });
  assert.deepEqual([pictureOf(race).kind, pictureOf(race).to, pictureOf(race).totals.ann], ["track", 50, [1, 2, 8]]);
  assert.deepEqual([racePicture(race).kind, racePicture(race).to], ["race", 50]);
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
  const h2h = racePicture(game({ nights: { ann: [1, 1, 9], bo: [2, 1, 1] }, plays: { kind: "result" }, squares: { ann: r(["L", "T", "W"]), bo: r(["W", "T", "L"]) } }));
  assert.deepEqual([h2h.unit, h2h.totals], ["Wins", { ann: [0, 0, 0.5, 1.5], bo: [0, 1, 1.5, 1.5] }]);
  const won = racePicture(game({ nights: { ann: [1, 1], bo: [2, 0] }, plays: { kind: "won" }, squares: { ann: [{}, { won: true }], bo: [{ won: true }, {}] } }));
  assert.deepEqual([won.unit, won.totals.ann], ["Won", [0, 0, 1]]);
});

test("a sport by categories is you against whoever you played, turned so yours is first", () => {
  const cats = [{ stat: "PTS", a: 10, b: 20, won: "b" }, { stat: "TO", a: 3, b: 3, won: null }];
  const p = pictureOf(game({ nights: { ann: [1], bo: [2], cy: [0] }, categories: { stats: ["PTS", "TO"], better: { TO: "lower" }, rates: [], weeks: [{ episode: 1, a: "bo", b: "ann", median: false, round: null, cats }, { episode: 1, a: "cy", b: null, median: false, round: null, cats: [] }] } }));
  assert.deepEqual(p.seats.map((s) => s.playerId), ["ann", "bo"]);
  assert.deepEqual(p.weeks, [[{ stat: "PTS", a: 20, b: 10, won: "a" }, { stat: "TO", a: 3, b: 3, won: null }]]);
});

// ---------- part (b): the kinds played a week at a time ----------

const week = (episode, started, bench = [], x = {}) => ({ episode, total: started.reduce((t, [, p]) => t + p, 0), predictions: 0, started: started.map(([id, points]) => ({ id, points, why: [] })), bench: bench.map(([id, points]) => ({ id, points })), ...x });

test("a lineup: who played and who sat each episode, and what the best of the bench would have made on top", () => {
  const rows = { ann: { team: ["a", "b", "c"], weeks: [week(1, [["a", 3], ["b", 1]], [["c", 5]]), week(2, [["a", 2], ["c", 2]], [["b", 0]])] }, bo: { team: ["d"], weeks: [week(1, [["d", 2]])] } };
  const nights = { ann: [4, 4], bo: [2, 0] };
  const p = pictureOf(game({ nights, rows, facts: { start: 2, each: 3 } }));
  assert.deepEqual([p.kind, p.how, p.money], ["lineup", "start", null]);
  assert.deepEqual(p.weeks.ann[0], { played: [{ id: "a", points: 3 }, { id: "b", points: 1 }], sat: [{ id: "c", points: 5 }], total: 4, left: 4, times: 1 });
  // The best two played: nothing left. A week someone wasn't in is empty, never a zero.
  assert.equal(p.weeks.ann[1].left, 0);
  assert.equal(p.weeks.bo[1], null);
  // The standings' rows say everyone's; the opened card draws the season.
  assert.deepEqual([hasLow(p), fitsClosed(p), hasRest(p), racePicture(game({ nights, rows })).kind], [true, true, false, "race"]);
});

test("a bench isn't priced where who could have played has its own rules: slots, the best counted for you; with a captain it is, against what each who played brought", () => {
  const weeks = [week(1, [["a", 1]], [["b", 9]], { captain: { id: "a", times: 2 } })];
  const g = (facts, more = {}) => pictureOf(game({ nights: { ann: [1], bo: [1] }, rows: { ann: { team: ["a", "b"], weeks } }, facts: { each: 2, ...facts }, ...more }));
  assert.deepEqual(g({ start: 1, captainTimes: 2 }).weeks.ann[0], { played: [{ id: "a", points: 1, times: 2 }], sat: [{ id: "b", points: 9 }], total: 1, left: 8, times: 1 });
  assert.equal(g({ start: 1 }, { slotPlan: { labels: [] } }).weeks.ann[0].left, 0);
  const best = g({ start: null, best: 1 });
  assert.deepEqual([best.kind, best.how, best.weeks.ann[0].left], ["lineup", "best", 0]);
  // Everyone on the team always counts: nobody to leave out, so it's a team kept.
  assert.equal(g({ start: null, best: 2 }).kind, "team");
});

test("money against points: an auction's prices as they were bid, a cap's as they'd be today, and it opens to what each made", () => {
  const rows = { ann: { team: ["a"], weeks: [week(1, [["a", 1]])] } };
  const g = (x) => pictureOf(game({ nights: { ann: [1], bo: [0] }, rows, facts: { start: 1, each: 1 }, ...x }));
  const auction = g({ prices: { budget: 100, paid: { a: { price: 40, filled: false } }, spent: {} } });
  assert.deepEqual([auction.money, hasRest(auction)], [{ of: 100, now: false, price: { a: 40 } }, true]);
  assert.deepEqual(g({ costs: { cap: 90, price: { a: 30 } } }).money, { of: 90, now: true, price: { a: 30 } });
});

test("head to head is the last match and the run of them; a pool played that way has its pick for a team", () => {
  const r = (xs) => xs.map(([x, us, them, against]) => ({ result: { r: x, us, them, against, median: against === null, round: null } }));
  const h2h = { nights: { ann: [1, 1], bo: [2, 1] }, plays: { kind: "result" }, squares: { ann: r([["L", 1, 2, "bo"], ["W", 1, 0.5, null]]), bo: r([["W", 2, 1, "ann"], ["T", 1, 1, null]]) } };
  const p = pictureOf(game(h2h));
  assert.equal(p.kind, "match");
  assert.deepEqual(p.matches.ann, [{ r: "L", us: 1, them: 2, against: "bo", median: false }, { r: "W", us: 1, them: 0.5, against: null, median: true }]);
  assert.equal(p.bracket, null);
  const picks = pictureOf(game({ ...h2h, rows: { ann: { picks: [{ episode: 1, castawayId: "x", correct: false }, { episode: 2, castawayId: "y", correct: null }] } } }));
  assert.deepEqual([picks.how, picks.weeks.ann], ["pick", [{ played: [{ id: "x", points: 0 }], sat: [], total: 0, left: 0, times: 1 }, null]]);
  // The playoffs once they're seeded, never who might be in them before.
  const po = (seeds) => ({ matchups: { playoffs: { seeds, bracket: [{ episode: 3, played: false, games: [{ a: "ann", b: "bo", aPoints: null, bPoints: null, winner: null }] }] } } });
  assert.equal(pictureOf(game({ ...h2h, ...po(null) })).bracket, null);
  assert.deepEqual(pictureOf(game({ ...h2h, ...po(["ann", "bo"]) })).bracket[0].games[0].a, "ann");
});

test("won by the most episodes: whose each one was", () => {
  const p = pictureOf(game({ nights: { ann: [1, 1], bo: [2, 1] }, plays: { kind: "won" }, squares: { ann: [{}, { won: true }], bo: [{ won: true }, { won: true }] } }));
  assert.deepEqual([p.kind, p.won], ["won", { ann: [false, true], bo: [true, true] }]);
});

const night = (episode, right, x = {}) => ({ episode, right, of: 1, got: right, ...x });
test("questions: right or wrong by whom they said, a count where there are several, points for a ranking; the bot's own row", () => {
  const nights = { ann: [1, 0], bo: [0, 0] };
  const g = (seats, more = {}, page = {}) => pictureOf(game({ nights, facts: { start: null }, asked: { seats, ...more }, page: { main: "ballot", ...page } }));
  const p = g({ ann: [night(1, 1, { who: "x" }), night(2, 0, { who: "y" })], bo: [night(2, 0, { who: "x" })] }, { bot: [night(1, 1, { who: "z" })] });
  assert.deepEqual([p.kind, p.by, p.vary, p.nights.bo, p.bot], ["asked", "right", false, [null, night(2, 0, { who: "x" })], [night(1, 1, { who: "z" }), null]]);
  assert.equal(g({ ann: [night(1, 2, { of: 3, got: 4 })], bo: [] }).by, "count");
  assert.deepEqual(((x) => [x.by, x.most])(g({ ann: [night(1, 1, { got: 14 })], bo: [night(1, 1, { got: 30 })] }, {}, { questions: [{ control: "confidence", section: "each" }] })), ["points", 30]);
});

test("a season call is on the card while it's still open, and gives way to the first night that pays", () => {
  const once = { ask: "Who wins?", named: { ann: ["x"], bo: ["y"] } };
  const p = pictureOf(game({ nights: { ann: [0], bo: [0] }, asked: { seats: { ann: [], bo: [] }, once } }));
  assert.deepEqual([p.kind, p.ask, p.named], ["calls", "Who wins?", { ann: ["x"], bo: ["y"] }]);
  assert.equal(pictureOf(game({ nights: { ann: [1], bo: [0] }, asked: { seats: { ann: [night(1, 1)], bo: [] }, once } })).kind, "asked");
});

test("a bank is what each night's bets did, from its start; bingo a card a night", () => {
  const bank = pictureOf(game({ nights: { ann: [20, -5], bo: [0, 0] }, facts: { start: null, bank: 100 }, asked: { seats: { ann: [night(1, 1, { got: 20, staked: 20 }), night(2, 0, { got: -5, staked: 5 })], bo: [] } } }));
  assert.deepEqual([bank.kind, bank.start, bank.bets.ann, bank.totals.ann, bank.bets.bo], ["bank", 100, [{ net: 20, staked: 20 }, { net: -5, staked: 5 }], [120, 115], [null, null]]);
  const card = { episode: 2, ticked: [0, 1, 2], counted: [0, 1, 2] };
  const cards = pictureOf(game({ nights: { ann: [0, 1], bo: [0, 0] }, facts: { start: null }, cards: { ann: [card], bo: [] } }));
  assert.deepEqual([cards.kind, cards.cards], ["cards", { ann: [null, card], bo: [null, null] }]);
});

test("a rule laid over any kind: bounties as they've moved, a role's existence and never its holder before it's out", () => {
  const rows = { ann: { team: ["a"] }, bo: { team: ["b"] } };
  const facts = { start: null, roles: { name: "Traitor", count: 1 }, bounty: { points: 2 } };
  const g = (more) => pictureOf(game({ nights: { ann: [1, 2], bo: [2, 2] }, rows, facts, ...more }));
  assert.deepEqual(g({ twists: { bounty: {} } }).over, { bounty: null, secret: { name: "Traitor", count: 1, out: null } });
  const out = g({ twists: { bounty: { ann: 2, bo: -2 } }, roles: { name: "Traitor", holders: [{ playerId: "bo", points: 6 }] } }).over;
  assert.deepEqual([out.bounty, out.secret.out], [{ ann: 2, bo: -2 }, [{ playerId: "bo", points: 6 }]]);
  assert.equal(pictureOf(game({ nights: NIGHTS })).over, undefined);
});

test("a team where going home is good is its own low picture", () => {
  const g = (reverse) => pictureOf(game({ nights: { ann: [1, 2], bo: [2, 2] }, rows: { ann: { team: ["a"] } }, facts: { start: null, reverse } }));
  assert.deepEqual([g(true).reverse, hasLow(g(true)), hasLow(g(false))], [true, true, false]);
});
