// A rulebook's moments priced again (db/prices.js, migration 0557): the app's own numbers move to where their kind stands, one somebody chose never does, and going over a
// list again changes nothing. Made-up lists and answers. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const P = require("../db/prices.js");
const { reviewScores } = require("../src/lib/game/formats/rulebook-scores.js");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { FORMATS } = require("../src/lib/game/formats/index.js");
const { SCALE } = require("../src/lib/game/formats/scale.js");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");

/** A show with secret roles as research makes one, with nothing priced yet. */
const made = () => {
  const b = JSON.parse(JSON.stringify(BUILT_IN_BLOCKS.traitors.blocks));
  delete b.points;
  for (const s of b.segments) delete s.momentsOff;
  b.customMoments = [{ id: "ledTheTalk", label: "Led the talk at the table", counted: "yesNo", answeredBy: "research", reliability: "usually" }];
  return b;
};
/** What an answer of the time said, and the list with it in as it was priced then. */
const said = { scores: { roundTableSurvivedVotes: { rung: "earned", rarity: "someEpisodes" }, roundTableVotedAgainstMajority: { rung: "slip", rarity: "someEpisodes" }, shieldsGot: { rung: "earned", rarity: "someEpisodes" }, ledTheTalk: { rung: "earned", rarity: "someEpisodes" } } };
const pricedThen = () => reviewScores(said, made(), { asWas: true }).blocks;
const answers = [JSON.stringify(said)];
/** A list from before points were scaled (0559), priced again: its numbers go in in steps and come out in points. */
const again = (blocks, given = answers, counts = {}) => P.repriced(blocks, given, counts, { steps: true });
const at = (b, id) => momentsFor(b).find((m) => m.id === id).defaultPoints;

test("an answer's prices move to their kind's, an added one keeps its rung, and going over it again moves nothing", () => {
  const then = pricedThen();
  assert.deepEqual([at(then, "roundTableSurvivedVotes"), at(then, "roundTableVotedAgainstMajority")], [{ exclusive: 2.5, shared: 3 }, -0.5]);
  const now = again(then);
  assert.deepEqual(now.kept, []);
  assert.deepEqual([at(now.blocks, "roundTableSurvivedVotes"), at(now.blocks, "roundTableVotedAgainstMajority"), at(now.blocks, "traitorsWrongAtRoundTable")], [{ exclusive: 2, shared: 2 }, 0, -1]);
  assert.deepEqual(at(now.blocks, "ledTheTalk"), { exclusive: 5, shared: 6 }, "what it was, in points");
  assert.ok(!now.moved.some((m) => m.id === "ledTheTalk"));
  assert.deepEqual(P.repriced(now.blocks, answers, {}).moved, []);
  // With enough results, how rare it is comes from them, for one somebody's answer added too.
  assert.equal(again(then, answers, { ledTheTalk: { episodes: 12, times: 9 } }).blocks.points.ledTheTalk.exclusive, 4);
});

/** The desk's History of a list, newest first, as beforeOurs asks for it. */
const history = (...rows) => ({ query: async () => ({ rows }) });
const ours = (blocks) => ({ text: "What scores: 3 moments priced again", userId: null, blocks });

test("a list an earlier pass priced ends the same as one it never got to, and what somebody chose before or since stays", async () => {
  const then = pricedThen();
  then.points.shieldsGot = 9;
  const straight = again(then).blocks;
  const passed = reviewScores({ scores: {} }, then, { asWas: "5.65", settled: { shieldsGot: "used", ledTheTalk: "used" } }).blocks;
  assert.notDeepEqual(passed.points, straight.points);
  const start = async (blocks, ...rows) => (await P.beforeOurs(history(...rows), { id: "a", blocks })).blocks;
  assert.deepEqual(again(await start(passed, ours(then))).blocks, straight);
  // Gone over twice before, the last time as 5.66 did.
  const twice = reviewScores({ scores: {} }, passed, { asWas: "5.66", settled: { shieldsGot: "used", ledTheTalk: "used" } }).blocks;
  assert.deepEqual(again(await start(twice, ours(passed), ours(then))).blocks, straight);
  // Somebody's number since: theirs, and the rest still ours to take back.
  const hand = { ...passed, points: { ...passed.points, roundTableZeroVotes: 7 } };
  const kept = again(await start(hand, { text: "Fixed a mistake: x", userId: "u", blocks: passed }, ours(then))).blocks;
  assert.deepEqual(kept.points, { ...straight.points, roundTableZeroVotes: 14 });
  // Never gone over: as it is.
  assert.equal(await start(then), then);
});

test("what only the hidden side gets to do for being it is worth what going along is, by who the results say did it", () => {
  const then = pricedThen();
  const by = (people, hidden) => again(then, answers, { ledTheTalk: { episodes: 4, times: 3, people, hidden } }).blocks.points.ledTheTalk;
  assert.deepEqual(by(4, 3), { exclusive: 1, shared: 1 });
  assert.deepEqual(by(6, 3), { exclusive: 5, shared: 6 }, "both sides do it");
  assert.deepEqual(by(1, 1), { exclusive: 5, shared: 6 }, "once says nothing");
});

test("an answer given since built moments went by their kind is read by what each release made of it", () => {
  const worth = (b) => momentsFor(b).map((m) => [m.id, m.defaultPoints.exclusive ?? m.defaultPoints, m.defaultPoints.shared ?? m.defaultPoints]);
  for (const asWas of ["5.64", "5.65", "5.66"]) {
    const lately = reviewScores(said, made(), { asWas, counts: { shieldsGot: { episodes: 10, times: 9 } } }).blocks;
    const straight = P.repriced(made(), answers, {}).blocks;
    const now = again(lately, [{ answer: answers[0], at: "2026-12-30T20:00:00Z" }]);
    assert.deepEqual(now.kept, [], asWas);
    assert.deepEqual(worth(now.blocks), worth(straight), asWas);
  }
});

test("a number somebody chose stays, whatever its kind is worth", () => {
  const then = pricedThen();
  then.points.shieldsGot = 9;
  const now = again(then);
  assert.deepEqual(now.kept.map((k) => k.id), ["shieldsGot"]);
  assert.equal(at(now.blocks, "shieldsGot"), 18, "as many times bigger as everything else");
  assert.ok(!now.moved.some((m) => m.id === "shieldsGot"));
  // Written in one number for both kinds of league, as an answer's were at first: still the answer's.
  const single = pricedThen();
  single.points.roundTableSurvivedVotes = 2.5;
  assert.ok(again(single).moved.some((m) => m.id === "roundTableSurvivedVotes"));
});

test("Survivor worked out by hand: its code, its blocks and the migration that puts them on every season say the same, one number each, all of them chosen", () => {
  const b = BUILT_IN_BLOCKS.survivor;
  const sql = fs.readFileSync(path.join(__dirname, "../db/migrations/0560_survivor_worked_out.sql"), "utf8");
  const sets = JSON.parse(/'(\{[^']+\})'::jsonb/.exec(sql)[1]);
  assert.deepEqual(sets, b.blocks.points);
  const moments = momentsFor(b.blocks);
  assert.deepEqual(moments.map((m) => m.id).sort(), Object.keys(sets).sort(), "every moment it has");
  assert.ok(moments.every((m) => typeof m.defaultPoints === "number" && b.blocks.momentNotes[m.id].fixed));
  const events = new Map(FORMATS.survivor.events.map((e) => [e.id, e.defaultPoints]));
  for (const m of moments) assert.equal(events.get(b.aliases.events[m.id] ?? m.id), m.defaultPoints, m.id);
});

test("a price a person chose for good (momentNotes.fixed) is moved by no answer and no pass, and moves nothing beside it", () => {
  const b = JSON.parse(JSON.stringify(BUILT_IN_BLOCKS.survivor.blocks));
  const finish = { finalist: 3, soleSurvivor: 3, finaleJuryVote: 1, finaleNoJuryVotes: 0 };
  const reads = (x) => Object.fromEntries(Object.keys(finish).map((id) => [id, at(x, id)]));
  assert.deepEqual(reads(b), finish, "3 for the final, 3 more for winning, a point a jury vote, nothing off for none");
  const answer = { scores: Object.fromEntries(momentsFor(b).map((m) => [m.id, { rung: "edge", rarity: "oncePerSeason" }])) };
  // A fresh answer about every moment, and the passes that go over a list: as often as they like.
  const fresh = reviewScores(answer, b);
  assert.deepEqual(reads(fresh.blocks), finish);
  assert.ok(Object.keys(finish).every((id) => !fresh.rows.find((r) => r.id === id).changed));
  assert.ok(!fresh.warnings.some((w) => Object.keys(finish).some((id) => String(w.at).includes(id))), "nor called left out");
  const once = P.repriced(fresh.blocks, [JSON.stringify(answer)], {});
  const twice = P.repriced(once.blocks, [JSON.stringify(answer)], {});
  assert.deepEqual([reads(once.blocks), reads(twice.blocks)], [finish, finish]);
  assert.deepEqual(twice.blocks, once.blocks);
  // Take the mark off, and the same answer prices them as any show's.
  const open = JSON.parse(JSON.stringify(b));
  for (const id of Object.keys(finish)) delete open.momentNotes[id];
  const theirs = reviewScores(answer, open);
  assert.notDeepEqual(reads(theirs.blocks), finish);
  const rest = (x) => Object.fromEntries(momentsFor(x).filter((m) => !(m.id in finish)).map((m) => [m.id, m.defaultPoints]));
  assert.deepEqual(rest(fresh.blocks), rest(theirs.blocks), "every other moment's price is the same either way");
});

test("a list with numbers no answer gave is somebody's whole: the ones the app ships, and one mostly written by hand", () => {
  for (const f of ["survivor", "traitors", "challenge"]) {
    const { blocks } = BUILT_IN_BLOCKS[f];
    assert.equal(P.repriced(blocks, [], {}).blocks, blocks, f);
  }
  const { blocks } = BUILT_IN_BLOCKS.survivor;
  assert.equal(P.repriced(blocks, [JSON.stringify({ scores: { chosenForReward: { rung: "along", rarity: "mostEpisodes" } } })], {}).blocks, blocks);
  // One nobody has priced starts from its kinds.
  assert.ok(P.repriced(made(), [], {}).moved.length > 0);
});

test("a game's own points: the table an older game was made with isn't choosing, one number of somebody's is", () => {
  const blocks = pricedThen();
  const formats = Object.values(FORMATS);
  // As it was made then: in steps, a play worth 1 whatever it did.
  const old = { steps: true };
  const given = { ...Object.fromEntries(FORMATS.survivor.events.filter((e) => !e.instead).map((e) => [e.id, (typeof e.defaultPoints === "object" ? e.defaultPoints.exclusive : e.defaultPoints) / SCALE])), idolPlayed: 1 };
  assert.equal(P.gamesOwn(given, blocks, blocks.points, formats, old), false);
  assert.equal(P.gamesOwn({}, blocks, null, formats, old), false);
  assert.equal(P.gamesOwn({ roundTableSurvivedVotes: 2.5 }, blocks, blocks.points, formats, old), false, "what the show gave before");
  assert.equal(P.gamesOwn({ traitorsCaughtAtRoundTable: 3 }, blocks, [null, blocks.points], formats, old), false, "what it started at then");
  assert.equal(P.gamesOwn({ ...given, votedOut: -7 }, blocks, null, formats, old), true);
  // One made since, with everything in points.
  const now = Object.fromEntries(FORMATS.survivor.events.map((e) => [e.id, typeof e.defaultPoints === "object" ? e.defaultPoints.shared : e.defaultPoints]));
  assert.equal(P.gamesOwn(now, again(blocks).blocks, null, formats), false);
  assert.equal(P.gamesOwn({ ...now, votedOut: -7 }, again(blocks).blocks, null, formats), true);
});

test("a play of an advantage: what the app started it at follows, and somebody's own number for cancelling votes is what it's still worth, and the least that saving somebody is", () => {
  const { blocks } = BUILT_IN_BLOCKS.survivor;
  const id = blocks.twists.find((t) => (t.does ?? []).includes("cancelsVotes")).id;
  const [played, cancelled, saved] = ["Played", "CancelledVotes", "SavedFromVote"].map((x) => `${id}${x}`);
  const worth = (points) => {
    const b = P.repriced({ ...blocks, points }, [], {}, { steps: true }).blocks;
    return [played, cancelled, saved].map((x) => at(b, x));
  };
  assert.deepEqual(worth({ [played]: 1, [cancelled]: 2 }), [0, 4, 10], "the app's own");
  assert.deepEqual(worth({ [played]: 2, [cancelled]: 3 }), [4, 6, 10], "somebody's");
  assert.deepEqual(worth({ [cancelled]: 6 }), [0, 12, 12], "more than saving somebody starts at");
  // A game's own table says it by the names its list gives them.
  const given = P.givenBy(blocks, null, Object.values(FORMATS), { steps: true });
  const own = P.gameInPoints({ idolPlayed: 1, votesNegated: 6, votedOut: -3 }, blocks, given, BUILT_IN_BLOCKS.survivor.aliases);
  assert.deepEqual(own, { votesNegated: 12, votedOut: -6, [saved]: 12 });
});

test("a rulebook made from another has only the answers that one had been given by then", async () => {
  const day = (n) => new Date(Date.UTC(2026, 10, n));
  const books = { child: { id: "child", parentKind: "rulebook", parentId: "top", at: day(5) }, top: { id: "top", parentKind: "none", parentId: null, at: day(1) } };
  const given = [["top", day(3), "early"], ["top", day(9), "late"], ["child", day(12), "own"]];
  const db = {
    query: async (sql, [a, b]) => (sql.includes("rulebook_answers") ? { rows: given.filter(([id, t]) => id === a && (b === null || t <= b)).sort((x, y) => y[1] - x[1]).map(([, , answer]) => ({ answer })) } : { rows: [{ ...books[a], by: books[b].at }] }),
  };
  assert.deepEqual((await P.answersFor(db, books.child)).map((a) => a.answer), ["early", "own"]);
});

test("winning the week's own contest is never worth nothing, however a group's win is counted", () => {
  for (const f of Object.keys(BUILT_IN_BLOCKS)) {
    const base = BUILT_IN_BLOCKS[f].blocks;
    if (!base) continue;
    for (const groupWin of ["won", "own"]) {
      const b = JSON.parse(JSON.stringify(base));
      delete b.points;
      for (const s of b.segments) {
        delete s.momentsOff;
        if (s.groupWin !== undefined || (s.takesPart === "groupsThenEach" && s.decidedBy === "result")) s.groupWin = groupWin;
      }
      const now = P.repriced(b, [], {}).blocks;
      for (const s of b.segments.filter((x) => x.onTheLine === "safety" && x.decidedBy === "result")) {
        const m = momentsFor(now).find((x) => x.id === `${s.id}Won`);
        if (!m) continue;
        const p = m.defaultPoints;
        assert.ok((typeof p === "object" ? p.exclusive : p) >= 4, `${f}, ${groupWin}: ${m.label} is ${JSON.stringify(p)}`);
      }
    }
  }
});

test("a contest only teams play, every episode, is worth earning for whoever's in the team that wins it", () => {
  const b = JSON.parse(JSON.stringify(BUILT_IN_BLOCKS.challenge.blocks));
  delete b.points;
  const daily = b.segments.find((s) => s.decidedBy === "result" && s.often === "everyEpisode");
  Object.assign(daily, { takesPart: "groups", groupWin: "won", onTheLine: "nothing" });
  for (const s of b.segments) delete s.momentsOff;
  if (!b.cast.groups) b.cast.groups = { type: "teams", singular: "team", change: "never" };
  const p = momentsFor(P.repriced(b, [], {}).blocks).find((m) => m.id === `${daily.id}Won`).defaultPoints;
  assert.equal(typeof p === "object" ? p.exclusive : p, 4);
});
