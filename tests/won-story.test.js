// How a game was won, for the reveal's end slides (lane 8 part 2; src/lib/game/won-story.ts): the turning point's words and each kind of
// game's picture, from game views made by hand (no server, no database). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { leadTurn, runningTotals, wonStory } = jiti("../src/lib/game/won-story.ts");

const SEATS = [
  { id: "ann", name: "Ann" },
  { id: "bo", name: "Bo" },
  { id: "cy", name: "Cy" },
];
const EPS = [1, 2, 3, 4];
const W = { ep: (n) => `Ep ${n}`, last: "the finale", each: "episode" };
const turn = (totals, winners, w = W) => leadTurn(SEATS, totals, EPS, winners, w)?.words ?? null;

/** A game view's parts the story reads: `nights` each seat's points an episode; `total` where the table's isn't their sum. */
function game({ nights, total = {}, you = "ann", page = {}, plays = {}, rows = {}, ...rest }) {
  const ids = Object.keys(nights);
  const episodes = nights[ids[0]].map((_, i) => i + 1);
  const sum = (id) => total[id] ?? nights[id].reduce((a, b) => a + b, 0);
  const table = ids.map((id) => ({ playerId: id, userId: null, name: `${id[0].toUpperCase()}${id.slice(1)} Smith`, you: id === you, total: sum(id), picks: [], outAt: null, lives: undefined, side: null, ...(rows[id] ?? {}) }));
  for (const r of table) r.place = rows[r.playerId]?.place ?? 1 + table.filter((x) => x.total > r.total).length;
  const squares = Object.fromEntries(ids.map((id) => [id, episodes.map((n, i) => ({ episode: n, points: nights[id][i], total: nights[id].slice(0, i + 1).reduce((a, b) => a + b, 0) }))]));
  return { leagueId: "L", name: "Game", playerId: you, table, weeksWon: null, teams: null, coop: null, matchups: null, linePoints: null, page: { main: "points", rank: "points", facts: {}, questions: [], ...page }, plays: { kind: "points", blocks: ["lineup"], episodes, rows: squares, ...plays }, ...rest };
}

test("the turning point: who led until when, all season, level, went in front", () => {
  assert.equal(turn({ ann: [1, 2, 6, 9], bo: [3, 5, 5, 6], cy: [0, 0, 0, 0] }, ["ann"]), "Bo led until Ep 3");
  assert.equal(turn({ ann: [1, 2, 3, 9], bo: [3, 5, 5, 6], cy: [0, 0, 0, 0] }, ["ann"]), "Bo led until the finale");
  assert.equal(turn({ ann: [1, 2, 3, 9], bo: [3, 5, 5, 6], cy: [0, 0, 0, 0] }, ["ann"], { ...W, last: null }), "Bo led until Ep 4");
  assert.equal(turn({ ann: [3, 5, 6, 9], bo: [1, 5, 5, 6], cy: [0, 0, 0, 0] }, ["ann"]), "Ann led all season");
  // In front for most of the season: the winner's own line, never who led its first weeks.
  assert.equal(turn({ ann: [1, 6, 7, 9], bo: [3, 5, 5, 6], cy: [0, 0, 0, 0] }, ["ann"]), "Ann led from Ep 2 on");
  // A game that ends before its season does never says the season (a three-episode one's end slide, now that it comes up).
  assert.equal(leadTurn([{ id: "ann", name: "Ann" }, { id: "bo", name: "Bo" }], { ann: [3, 5, 6], bo: [1, 5, 5] }, [17, 18, 19], ["ann"], { ep: (n) => `Ep ${n}`, last: null, each: "episode", whole: "all the way" }).words, "Ann led all the way");
  // Nobody told apart in the first two: "all season" starts where someone was.
  assert.equal(turn({ ann: [0, 2, 6, 9], bo: [0, 2, 5, 6], cy: [0, 2, 0, 0] }, ["ann"]), "Ann led all season");
  // Bo was ahead for one night of three: the lead changed hands, so it's the winner's to tell.
  assert.equal(turn({ ann: [1, 2, 3, 9], bo: [0, 0, 5, 6], cy: [2, 3, 3, 3] }, ["ann"]), "Ann went in front in the finale");
  assert.equal(turn({ ann: [1, 2, 6, 6], bo: [3, 5, 5, 6], cy: [0, 0, 0, 0] }, ["ann", "bo"]), "Drew level in the finale");
  // A tie-break decided it, or nobody ever scored: nothing said.
  assert.equal(turn({ ann: [1, 1, 1, 1], bo: [3, 5, 5, 6], cy: [0, 0, 0, 0] }, ["ann"]), null);
  assert.equal(turn({ ann: [0, 0, 0, 0], bo: [0, 0, 0, 0], cy: [0, 0, 0, 0] }, ["ann"]), null);
});

test("running totals come to the table's own: a bank's start, a seat cut, points at the end, season calls none", () => {
  const bank = runningTotals(game({ nights: { ann: [10, 20], bo: [-5, 5] }, total: { ann: 530, bo: 500 } }), [1, 2]);
  assert.equal(bank.floor, 500);
  assert.deepEqual(bank.totals, { ann: [510, 530], bo: [495, 500] });
  const cut = runningTotals(game({ nights: { ann: [5, 5, 5], bo: [4, 4, 9] }, total: { bo: 8 }, rows: { bo: { outAt: 2 } } }), [1, 2, 3]);
  assert.deepEqual(cut.totals.bo, [4, 8, 8]);
  // A role's bonus at the end lands on the last night.
  assert.deepEqual(runningTotals(game({ nights: { ann: [10, 10], bo: [9, 9] }, total: { ann: 24 } }), [1, 2]).totals.ann, [10, 24]);
  assert.equal(runningTotals(game({ nights: { ann: [0, 0], bo: [0, 0] }, total: { ann: 42, bo: 38 } }), [1, 2]), null);
});

test("points are a race, yours named You; season calls are totals", () => {
  const s = wonStory(game({ nights: { ann: [1, 1, 9], bo: [3, 3, 1] } }), [], W);
  assert.equal(s.picture.kind, "race");
  assert.deepEqual(s.picture.race.lines.map((l) => [l.name, l.totals]), [["You", [0, 1, 2, 11]], ["Bo", [0, 3, 6, 7]]]);
  assert.deepEqual(s.turn, { words: "Bo led until the finale", who: ["bo"] });
  const calls = wonStory(game({ nights: { ann: [0, 0], bo: [0, 0] }, total: { ann: 42, bo: 38 }, plays: { blocks: ["answers"] } }), [], W);
  assert.equal(calls.picture.kind, "bars");
  assert.equal(calls.turn.words, "Every point came in the finale");
});

test("a game of questions shows what each night brought", () => {
  const s = wonStory(game({ nights: { ann: [2, 0, 4], bo: [1, 1, 1] }, plays: { blocks: ["answers"] } }), [], W);
  assert.equal(s.picture.kind, "nights");
  assert.deepEqual(s.picture.rows[0].cells.map((c) => c.h), [0.5, 0, 1]);
  assert.deepEqual(s.picture.rows[0].end, { n: 6 });
});

test("a pool: the streak that counted, and lives as they went", () => {
  const picks = (xs, more = {}) => xs.map((correct, i) => ({ episode: i + 1, castawayId: "c", correct, ...(more[i + 1] ?? {}) }));
  const nights = { ann: [0, 0, 0, 0], bo: [0, 0, 0, 0] };
  const run = wonStory(game({ nights, total: { ann: 4, bo: 2 }, plays: { kind: "pick", blocks: ["pick"] }, rows: { ann: { picks: picks([true, true, true, true]) }, bo: { picks: picks([true, true, false, true]) } } }), [], W);
  assert.deepEqual(run.picture.rows[1].cells.map((c) => c.state), ["on", "on", "lost", "off"]);
  assert.equal(run.turn.words, "You never missed");
  const lives = wonStory(
    game({
      nights,
      total: { ann: 4, bo: 2 },
      plays: { kind: "pick", blocks: ["pick"] },
      rows: { ann: { lives: 2, picks: picks([true, true, true, true], { 1: { lives: 2 } }) }, bo: { lives: 0, outAt: 3, picks: picks([false, true, false], { 1: { lives: 1, lifeLost: true }, 3: { lives: 0, lifeLost: true } }) } },
    }),
    [],
    W
  );
  assert.deepEqual(lives.picture.rows[1].cells.map((c) => c.state), ["lost", "on", "lost", "none"]);
  assert.deepEqual(lives.picture.rows.map((r) => r.end), [{ lives: 2, of: 2 }, { words: "Out Ep 3" }]);
  assert.equal(lives.turn.words, "Bo went out in Ep 3");
});

test("lives add up: a buyback where it happened, a mulligan spent, two lives on one night", () => {
  const s = wonStory(
    game({
      nights: { ann: [0, 0, 0, 0], bo: [0, 0, 0, 0] },
      total: { ann: 4, bo: 2 },
      plays: { kind: "pick", blocks: ["pick"] },
      rows: {
        ann: { lives: 3, picks: [1, 2, 3, 4].map((episode) => ({ episode, castawayId: "c", correct: episode !== 2, lives: 3, ...(episode === 2 ? { forgiven: true } : {}) })) },
        bo: { lives: 0, outAt: 4, picks: [{ episode: 1, correct: false, lives: 1, lifeLost: true }, { episode: 2, correct: false, lives: 1, lifeLost: true, boughtBack: 2 }, { episode: 3, correct: true, lives: 1 }, { episode: 4, correct: false, lives: 0, lifeLost: true }] },
      },
    }),
    [],
    W
  );
  assert.deepEqual(s.picture.rows.map((r) => r.cells.map((c) => c.state)), [["on", "saved", "on", "on"], ["lost", "back", "on", "lost"]]);
  assert.equal(s.picture.rows[1].cells[0].lives, 2);
});

test("a secret role is said once it's out: who, and what it paid", () => {
  const nights = { ann: [3, 5], bo: [4, 1] };
  const of = (holders, you) => wonStory(game({ nights, you, roles: { name: "Traitor", holders } }), [], W).secret;
  assert.deepEqual(of([{ playerId: "bo", points: 14 }], "ann"), { words: "Bo was the Traitor · it paid 14 points", who: ["bo"] });
  assert.equal(of([{ playerId: "ann", points: 0 }], "ann").words, "You were the Traitor · it paid nothing");
  const two = (a, b) => of([{ playerId: "ann", points: a }, { playerId: "bo", points: b }], "ann").words;
  assert.deepEqual([two(10, 10), two(10, 4), two(1, 1), two(0, 0)], ["You and Bo were the Traitors · it paid 10 points each", "You and Bo were the Traitors · it paid 10 and 4 points", "You and Bo were the Traitors · it paid 1 point each", "You and Bo were the Traitors · it paid nothing"]);
  assert.equal(wonStory(game({ nights }), [], W).secret, undefined);
});

test("a head to head's playoffs are its bracket", () => {
  const g = (a, b, aPoints, bPoints, winner) => ({ a, b, aPoints, bPoints, winner });
  const s = wonStory(
    game({
      nights: { ann: [1, 1], bo: [2, 2], cy: [0, 0] },
      page: { rank: "matchups" },
      plays: { kind: "result" },
      rows: { ann: { place: 1 }, bo: { place: 2 }, cy: { place: 3 } },
      matchups: { playoffs: { from: 1, rounds: 2, teams: 3, seeds: ["cy", "ann", "bo"], champion: "ann", bracket: [{ episode: 1, played: true, games: [g("cy", "bo", 1, 4, "bo"), g("ann", null, null, null, "ann")] }, { episode: 2, played: true, games: [g("ann", "bo", 5, 3, "ann")] }] } },
    }),
    [],
    W
  );
  assert.equal(s.picture.kind, "bracket");
  assert.deepEqual(s.picture.rounds.map((r) => r.name), ["Semifinal", "Final"]);
  assert.equal(s.picture.rounds[0].games[1].b, null);
  assert.equal(s.picture.rounds[1].games[0].winner, "ann");
  assert.deepEqual(s.turn, { words: "Cy had the best record, then went out in the semifinal", who: ["cy"] });
});

test("a sport's: categories plot the categories won, a tie a half, never their points' zeros; its playoffs end in its championship", () => {
  const SP = { ep: (n) => `Wk ${n}`, last: null, each: "week", final: "the championship" };
  const week = (episode, a, b, won) => ({ episode, a, b, median: false, round: null, cats: won.map((w, i) => ({ stat: `S${i}`, a: 1, b: 1, won: w })) });
  const rec = (wins, losses, ties) => ({ record: { wins, losses, ties } });
  const cats = game({
    nights: { ann: [0, 0], bo: [0, 0] },
    page: { main: "categories", rank: "categories" },
    plays: { kind: "result" },
    rows: { ann: { place: 2, ...rec(2, 3, 1) }, bo: { place: 1, ...rec(3, 2, 1) } },
    categories: { by: "categories", stats: ["S0", "S1", "S2"], better: {}, rates: [], weeks: [week(1, "ann", "bo", ["a", "a", "b"]), week(2, "bo", "ann", ["a", "a", null])] },
  });
  const s = wonStory(cats, [], SP);
  assert.deepEqual([s.picture.kind, s.picture.caption, s.picture.unit], ["race", "Categories won after each week", "Categories won"]);
  assert.deepEqual(s.picture.race.lines.map((l) => [l.name, l.totals]), [["Bo", [0, 1, 3.5]], ["You", [0, 2, 2.5]]]);
  assert.equal(s.turn.words, "You led until Wk 2");
  // Roto's weeks keep no running total: its totals, in roto points.
  const roto = wonStory(game({ nights: { ann: [0, 0], bo: [0, 0] }, total: { ann: 21, bo: 17 }, page: { main: "categories", rank: "roto" }, plays: { kind: "points" }, categories: { by: "roto", stats: ["S0"], better: {}, rates: [] } }), [], SP);
  assert.deepEqual([roto.picture.kind, roto.picture.caption, roto.picture.rows.map((r) => r.total)], ["bars", "Roto points", [21, 17]]);
  const po = { nights: { ann: [1, 1], bo: [2, 2] }, page: { rank: "matchups" }, plays: { kind: "result" }, rows: { ann: { place: 1 }, bo: { place: 2 } }, matchups: { playoffs: { from: 2, rounds: 1, teams: 2, seeds: ["bo", "ann"], champion: "ann", bracket: [{ episode: 2, played: true, games: [{ a: "bo", b: "ann", aPoints: 1, bPoints: 3, winner: "ann" }] }] } } };
  const title = wonStory(game(po), [], SP);
  assert.deepEqual([title.picture.rounds[0].name, title.turn.words], ["Championship", "Bo had the best record, then lost the championship"]);
  assert.deepEqual([wonStory(game(po), [], W).picture.rounds[0].name, wonStory(game(po), [], W).turn.words], ["Final", "Bo had the best record, then lost the final"]);
});

test("Together: everyone's right answers, and the nights the couch lost a life", () => {
  const answers = (a, b) => [{ seat: "ann", answer: "x", right: a }, { seat: "bo", answer: "y", right: b }];
  const s = wonStory(game({ nights: { ann: [1, 0], bo: [1, 0] }, coop: { lives: 1, of: 2, result: "won", lost: [{ episode: 2, question: "q" }], nights: [{ episode: 1, question: "q", answers: answers(true, null), saved: true }, { episode: 2, question: "q", answers: answers(false, false), saved: false }] } }), [], W);
  assert.deepEqual(s.picture.rows.map((r) => r.cells.map((c) => c.state)), [["on", "off"], ["none", "off"]]);
  assert.deepEqual(s.picture.couch, { of: 2, lost: [2] });
  assert.equal(s.turn.words, "Nobody saw it coming in the finale");
});

test("a game in stages is its stages' nights, one after the other", () => {
  const one = game({ nights: { ann: [3, 3], bo: [4, 4] }, leagueId: "A", stageOf: "L" });
  const two = game({ nights: { ann: [9, 0], bo: [1, 1] }, leagueId: "B", stageOf: "L" });
  two.plays.episodes = [3, 4];
  for (const sq of Object.values(two.plays.rows)) sq.forEach((x) => (x.episode += 2));
  const whole = game({ nights: { ann: [], bo: [] }, total: { ann: 15, bo: 10 }, page: { main: "stages" }, plays: { kind: "staged", blocks: [], episodes: [] } });
  const s = wonStory(whole, [whole, one, two], W);
  assert.deepEqual(s.picture.race.lines.map((l) => l.totals), [[0, 3, 6, 15, 15], [0, 4, 8, 9, 10]]);
  assert.equal(s.turn.words, "Bo led until Ep 3");
});
