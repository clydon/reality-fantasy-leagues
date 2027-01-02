/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// What the reveal says of each game you're in (src/lib/game/reveal-cards.ts), from what everybody in it did (reveal-facts.ts): docs/design-round/reveal-and-bets-spec.md. Every kind of game Start a
// game has, played by 2, 4 and 12 made-up people (fixtures/couch-night.js), and then the words that only come up now and then, from facts written by hand.
// Who mayn't see what: tests/reveal-private.test.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const C = require("../src/lib/game/start-gallery/index.js");
const { world, standIn, SEASON } = require("./fixtures/couch-night.js");
const { pool } = jiti("../src/lib/server/db.ts");
const { revealSeason } = jiti("../src/lib/server/season-episodes.ts");
const { contextOf } = jiti("../src/lib/game/question-choices.ts");
const { cardOf, guessesOf, nightOf } = jiti("../src/lib/game/reveal-cards.ts");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
const ctx = contextOf(BUILT_IN_BLOCKS.survivor);
const SEATS = ["ann", "bo", "cy", "di", "ed", "flo", "gus", "hal", "ivy", "jan", "kit", "lou"];
const of = (x) => Number(String(x).replace("−", "-").replace(/[+,$]/g, ""));
const sum = (l) => Math.round(l.reduce((t, x) => t + x, 0) * 10) / 10;

async function facts(base, { n = 6, people = 4, late = {} } = {}) {
  const seats = SEATS.slice(0, people), w = world(base, { ctx, seats, through: n });
  standIn(pool, { ...w, marks: Object.fromEntries(seats.map((s) => [s, late[s] ?? n])) });
  const r = await revealSeason({ id: "u-ann", name: "ann" }, SEASON, null, n, { replay: true });
  assert.equal(r.cards.length, 1, `${base.id}: a card, whatever kind it is`);
  return { f: r.cards[0], r };
}
const say = (f, o) => cardOf(f, { episode: `Episode ${f.episode}`, ...o });
const base = (id) => C.BASES.find((b) => b.id === id);

for (const b of C.BASES.filter((x) => x.spec)) {
  // (With two of you, one out is the end of it.)
  const sizes = ["guillotine", "norepeat"].includes(b.id) ? [4, 12] : [2, 4, 12];
  test(`${b.name}: you first, everybody once, and every column adds up`, async () => {
    for (const people of sizes) {
      const n = { guillotine: 2, coop: 1 }[b.id] ?? 6, { f, r } = await facts(b, { n, people }), c = say(f), at = `${b.id}, ${people} people`;
      assert.doesNotMatch(JSON.stringify(c), /undefined|NaN|\[object|null[a-z ]/i, at);
      assert.ok(c.headline && c.line, `${at}: something to say`);
      assert.equal(c.cols[0].who.you, true, at);
      assert.equal(c.cols.length, people, at);
      assert.equal(new Set(c.cols.map((x) => x.who.id)).size, people, at);
      // (What everybody has is the table's own.)
      for (const row of r.slides[0].table.rows) {
        const p = f.people.find((x) => x.id === row.playerId);
        assert.equal(p.total, row.weeks ? row.weeks.after : row.after.total, `${at}: ${p.name}`);
      }
      for (const col of c.cols) {
        const who = `${at}: ${col.who.name}`;
        if (c.kind === "stack" && col.slices.some((s) => s.worth)) assert.equal(sum([...col.slices, ...(col.under ?? [])].map((s) => of(s.worth))), of(col.top), who);
        if (c.kind === "stack") assert.ok((col.under ?? []).length <= 2, `${who}: no more under the line than there's room for`);
        if (col.cells) assert.equal(col.cells.length, c.rows.length, `${who}: a cell a row`);
      }
    }
  });
}

test("with the lowest out, that's what the night says: theirs, yours, and nothing of it while somebody hasn't watched", async () => {
  const { f } = await facts(base("guillotine"), { n: 2 }), last = f.people.find((p) => p.cut === 2);
  assert.ok(last, "the lowest's out");
  assert.match(say(f).headline, new RegExp(`^(${last.name} is|You’re) out$`));
  const yours = { ...f, people: f.people.map((p) => ({ ...p, cut: p.you ? 2 : undefined })) };
  assert.equal(say(yours).headline, "You’re out");
  const after = say({ ...f, episode: 3, people: f.people.map((p) => ({ ...p, cut: p.you ? 2 : undefined })) });
  assert.equal(after.headline, "You went out in Ep 2");
  assert.equal(after.cols[0].none, "Out in Ep 2");
  const waits = (await facts(base("guillotine"), { n: 2, late: { bo: 1 } })).f;
  assert.ok(waits.people.every((p) => p.cut === undefined));
  assert.doesNotMatch(say(waits).headline, / out$/);
});

test("a market's in dollars: what your people went up and down by, and what trading cost", async () => {
  const { f } = await facts(base("market")), c = say(f);
  assert.equal(f.unit, "worth");
  assert.match(c.headline, /^((Up|Down) \$[\d.]+|No change)/);
  for (const p of c.cols) assert.match(p.who.total, /^−?\$/);
  assert.match(c.foot[1], /^(\$|Level)/);
});

test("the couch in two teams: where your team stands, never a place among everybody", async () => {
  const { f } = await facts(base("teams")), c = say(f);
  assert.match(c.foot[0], /^Your team(s are level| leads|’s behind)$/);
  assert.ok(c.cols.every((x) => x.who.place === 0));
  assert.deepEqual(c.cols.map((x) => x.who.unit), [undefined, "your team", "other team", "other team"]);
});

test("where the sooner yours go the better, it's asked that way round", async () => {
  const c = say((await facts(base("reverse"))).f);
  assert.equal(c.ask.ask, "Who goes home first?");
  assert.doesNotMatch(`${c.headline} ${c.line}`, /safe|[Ll]ost/);
  assert.equal(say((await facts(base("hat"))).f).ask.ask, "Who lasts longest?");
});

// ---------- by hand ----------
const cast = { c1: { name: "Ada", photo: null }, c2: { name: "Ben", photo: null, out: 6 }, c3: { name: "Cleo", photo: null }, c4: { name: "Dov", photo: null, out: 3 } };
const somebody = (id, more = {}) => ({ id, face: `u-${id}`, name: id, total: 0, before: 0, place: 1, was: 1, night: 0, ...more });
const night = (more) => ({ leagueId: "l1", name: "The game", kind: "stack", episode: 6, unit: "points", cast, people: [], ...more });
const scored = (...l) => l.map(([id, points]) => ({ id, points, why: [] }));

test("a night of nothing, or less, is never a place among the most", () => {
  const on = (mine, theirs) => say(night({ people: [somebody("ann", { you: true, night: mine, total: 9 + mine, scored: scored(["c1", mine]) }), somebody("bo", { night: theirs, total: theirs, place: 2, was: 2, scored: scored(["c3", theirs]) })] })).headline;
  assert.equal(on(8, 3), "8 points, the most tonight");
  assert.equal(on(3, 8), "3 points, 2nd most tonight");
  assert.equal(on(3, 3), "3 points, nobody had more");
  assert.equal(on(0, 8), "No points tonight");
  assert.equal(on(-3, 8), "−3 points tonight");
  assert.equal(on(0, 0), "No points for anybody tonight");
});

test("more than one under the line are said together, and a tap has each", () => {
  const c = say(night({ people: [somebody("ann", { you: true, night: 4, total: 4, scored: scored(["c1", 6], ["c2", -2], ["c3", 0]), more: [] })] })).cols[0];
  assert.deepEqual(c.under.map((s) => [s.name, s.worth]), [["2 people", "−2"]]);
  assert.deepEqual(c.lines.map((l) => [l.name, l.p]), [["Ada", 6], ["Cleo", 0], ["Ben", -2]]);
  assert.deepEqual(say(night({ people: [somebody("ann", { you: true, night: 4, total: 4, scored: scored(["c1", 6], ["c2", -2]) })] })).cols[0].under.map((s) => s.name), ["Ben"]);
});

test("nobody left to play isn't a lineup somebody forgot", () => {
  const two = (mine, theirs) => say(night({ people: [somebody("ann", { you: true, ...mine }), somebody("bo", { place: 2, was: 2, ...theirs })] }));
  const c = two({ night: 4, total: 9, scored: scored(["c1", 4]) }, { scored: [], spent: true });
  assert.deepEqual(c.cols.map((x) => x.none), [undefined, "Nobody left"]);
  const me = two({ scored: [], spent: true }, { night: 4, total: 9, scored: scored(["c1", 4]) });
  assert.deepEqual([me.headline, me.line], ["You’ve nobody left", "You’ve nobody left"]);
  const forgot = two({ scored: [] }, { night: 4, total: 9, scored: scored(["c1", 4]) });
  assert.deepEqual([forgot.headline, forgot.cols[0].none], ["No lineup this time", "No lineup"]);
});

test("a season's last night: whoever won it is never said to be lost, nor drawn as gone, and a finalist is where they finished", () => {
  const last = { c1: { name: "Ada", photo: null, out: 6, place: 1 }, c2: { name: "Ben", photo: null, out: 6 }, c3: { name: "Cleo", photo: null, out: 6, place: 3 }, c4: { name: "Dov", photo: null, out: 3 } };
  const mine = (...l) => say(night({ cast: last, people: [somebody("ann", { you: true, night: 8, total: 8, scored: scored(...l) }), somebody("bo", { night: 2, total: 2, place: 2, was: 2, scored: scored(["c4", 2]) })] }));
  const has = mine(["c1", 12], ["c2", -4]);
  assert.deepEqual([has.line, has.about.gone, has.news], ["8 points, Ada won", false, true]);
  assert.equal(mine(["c3", 8], ["c4", 0]).line, "8 points, Cleo finished 3rd");
  assert.equal(mine(["c2", 8]).line, "8 points, lost Ben");
  const draft = say(night({ kind: "grid", lasts: true, crown: ["c1"], cast: last, asks: [{ id: "night", ask: "", was: ["c2"] }], people: [somebody("ann", { you: true, team: ["c1", "c2"] }), somebody("bo", { place: 2, was: 2, team: ["c3", "c4"] })] }));
  assert.deepEqual([draft.headline, draft.about.gone], ["Ada won it all", false]);
  assert.deepEqual(draft.cols.map((c) => c.cells.map((x) => [x.name, x.tag, x.state])), [[["Ada", "Won", undefined], ["Ben", "Out", "gone"]], [["Cleo", "3rd", "gone"], ["Dov", "Ep 3", "gone"]]]);
  // (Gone that very night isn't "before the finale".)
  const team = (...ids) => say(night({ kind: "grid", lasts: true, crown: ["c1"], cast: last, asks: [{ id: "night", ask: "", was: ["c2"] }], people: [somebody("ann", { you: true, team: ids }), somebody("bo", { place: 2, was: 2, team: ["c1"] })] })).headline;
  assert.deepEqual([team("c2", "c4"), team("c4"), team("c3", "c2")], ["Ben went home", "Yours went before the finale", "Cleo finished 3rd"]);
  // (Nor does "Four went home" say who stayed.)
  const streak = say(night({ kind: "weeks", unit: "streak", lasts: true, crown: ["c1"], cast: last, asks: [{ id: "night", ask: "Who stays?", was: ["c2", "c3"] }], people: [somebody("ann", { you: true, total: 1, run: 1, weeks: [{ episode: 6, ids: ["c1"], stayed: true }] })] }));
  assert.deepEqual([streak.ask.was, streak.headline, streak.line], ["Ada won", "Ada won it all", "Ada won it all"]);
});

test("a pick that stayed in is news, as one that went home is; one still to come isn't", () => {
  const on = (stayed, run) => say(night({ kind: "weeks", unit: "streak", lasts: true, asks: [{ id: "night", ask: "Who stays?", was: ["c2"] }], people: [somebody("ann", { you: true, total: 3, before: 2, run, weeks: [{ episode: 5, ids: ["c3"], stayed: true }, { episode: 6, ids: [stayed === false ? "c2" : "c1"], stayed }] }), somebody("bo", { total: 1, place: 2, was: 2, weeks: [null, null] })] }));
  assert.deepEqual([on(true, 3).news, on(true, 3).line, on(true, 3).headline], [true, "Ada: 3 in a row", "Ada stayed: 3 in a row"]);
  assert.deepEqual([on(false, 0).news, on(false, 0).line], [true, "Ben went home"]);
  assert.equal(on(null, 2).news, false);
});

const asked = (more = {}) => night({
  kind: "grid", asks: [{ id: "q", ask: "Who goes home?", was: ["c2"] }, { id: "w", ask: "Does it rain?", was: ["yes"] }], cast: { ...cast, yes: { name: "Yes", photo: null }, no: { name: "No", photo: null } },
  people: [
    somebody("ann", { you: true, night: 2, total: 5, before: 3, answers: [{ ask: "q", ids: ["c2"], right: true, net: 1 }, { ask: "w", ids: ["yes"], right: true, net: 1 }] }),
    somebody("bo", { night: 1, total: 4, before: 3, place: 2, was: 1, answers: [{ ask: "q", ids: ["c1"], right: false, net: 0 }, { ask: "w", ids: ["yes"], right: true, net: 1 }] }),
  ],
  ...more,
});

test("an episode somebody won says who, and by how much", () => {
  assert.equal(say(asked({ unit: "episodes", won: ["ann"] })).headline, "You won Episode 6 by 1");
  const f = asked({ unit: "episodes", won: ["bo"] });
  f.people = f.people.map((p) => ({ ...p, night: p.you ? 1 : 2 }));
  assert.match(say(f).headline, /^bo won Episode 6/);
  // (Not by how much while somebody could still pass them.)
  const late = asked({ unit: "episodes", won: ["ann"] });
  late.people = [...late.people, { ...somebody("cy", { place: 0, was: 0, late: { upTo: 5 } }), night: undefined }];
  assert.doesNotMatch(say(late).headline, / by /);
});

test("what we guessed for you is said to be ours, under yours and under somebody else's, and never called", () => {
  const f = asked();
  f.people = f.people.map((p) => ({ ...p, guessed: true, answers: p.answers.map((a) => ({ ...a, guessed: true })) }));
  const c = say(f);
  assert.match(c.secret, /^We guessed for you/);
  assert.ok(c.cols.every((x) => x.who.guessed));
  assert.doesNotMatch(c.headline, /called/i);
});

test("somebody who hasn't watched is in the row with where they've got to, and the night is so far", () => {
  const f = night({ people: [somebody("ann", { you: true, night: 8, total: 8, scored: scored(["c1", 8]) }), { ...somebody("bo", { total: 20, before: 20, place: 0, was: 0, late: { upTo: 4 } }), night: undefined }] });
  const c = say(f);
  assert.match(c.headline, /so far$/);
  assert.deepEqual([c.cols[1].none, c.cols[1].who.upTo, c.cols[1].slices], ["Hasn’t watched yet", "Ep 4", []]);
  assert.match(say({ ...f, people: [f.people[0], { ...f.people[1], late: { upTo: null } }] }).cols[1].none, /Hasn’t watched yet/);
});

test("your guesses are everybody's games' in one place: one question once, each answer with what it paid and where from", () => {
  const other = asked({ leagueId: "l2", name: "Another" });
  other.people = other.people.map((p) => ({ ...p, answers: p.answers.slice(0, 1).map((a) => ({ ...a, ids: ["c1"], right: false, net: 0 })) }));
  const t = nightOf([asked(), other], { n: 6, episode: "Episode 6", colour: () => "#fff" });
  assert.deepEqual(t.guesses.map((g) => [g.ask, g.was?.name, g.said.map((s) => [s.name, s.state])]), [["Who goes home?", "Ben", [["Ben", "right"], ["Ada", "wrong"]]], ["Does it rain?", "Yes", [["Yes", "right"]]]]);
});

test("a night no place of yours changed says that, and never that you held on: somebody of yours may have gone home", () => {
  const still = asked({ people: [somebody("ann", { you: true }), somebody("bo", { place: 2, was: 2 })] }), headline = (l) => nightOf(l, { n: 6, episode: "Episode 6", colour: () => "#fff" }).headline;
  assert.deepEqual([headline([still]), headline([still, { ...still, leagueId: "other" }])], ["You kept your place", "You kept every place"]);
});

test("what you called while you watched is in your guesses, and everybody's right ones are counted with it", () => {
  const calls = { mine: [{ ask: "Who wins immunity?", was: [{ name: "Cleo", photo: null }], said: { name: "Cleo", photo: null, state: "right", paid: "" }, from: "Watch along" }], right: { "u-bo": 2 } };
  const without = nightOf([asked()], { n: 6, episode: "Episode 6", colour: () => "#fff" }), t = nightOf([asked()], { n: 6, episode: "Episode 6", colour: () => "#fff", calls });
  assert.equal(t.called, true);
  assert.equal(t.guesses.length, without.guesses.length + 1);
  const right = (x, id) => x.rightOf.find((p) => p.id === id)?.n ?? 0;
  assert.equal(right(t, "u-ann"), right(without, "u-ann") + 1);
  assert.equal(right(t, "u-bo"), right(without, "u-bo") + 2);
});

test("a card of squares: your lines, everybody's beside it, and the ones that wait for somebody else", () => {
  const f = night({ kind: "bingo", unit: "lines", waits: 2, people: [somebody("ann", { you: true, night: 1, total: 4, bingo: { on: [0, 1, 2, 4], line: [0, 1, 2], words: Array(9).fill("A thing") } }), somebody("bo", { total: 3, place: 2, was: 2 })] });
  const c = say(f);
  assert.equal(c.headline, "You got a line");
  assert.match(c.secret, /^2 full lines wait/);
  assert.equal(c.cols[1].none, "No card");
  assert.equal(say({ ...f, people: f.people.map((p) => ({ ...p, bingo: undefined })) }).headline, "No card this time");
});

test("who had the best night is the whole cast's, whoever's watched", async () => {
  const all = (await facts(base("picks"))).f, some = (await facts(base("picks"), { late: { di: 4, cy: 5 } })).f;
  assert.ok(all.best.ids.length);
  assert.deepEqual(some.best, all.best);
  assert.match(say(some).ask.was, /\d$/);
});

test("the first episode anything's counted in moves nobody up or down", async () => {
  const { f } = await facts(base("picks"), { n: 1 });
  assert.ok(f.people.every((p) => p.was === 0));
  assert.doesNotMatch(say(f).foot[0], /Up|Down|Still/);
});

test("lives are the number, so somebody who hasn't watched has none beside them", async () => {
  const c = say((await facts(base("lives"), { late: { di: 4 } })).f), di = c.cols.find((x) => x.who.name === "di");
  assert.equal(di.who.total, "");
  assert.equal(di.who.upTo, "Ep 4");
});

test("a game that was over before tonight has no card, and the night it ended has one", async () => {
  const seats = SEATS.slice(0, 4), b = base("coop");
  const cards = async (n) => {
    const w = world(b, { ctx, seats, through: n });
    standIn(pool, { ...w, marks: Object.fromEntries(seats.map((s) => [s, n])) });
    return (await revealSeason({ id: "u-ann", name: "ann" }, SEASON, null, n, { replay: true })).cards;
  };
  const nights = [];
  for (let n = 1; n <= 6; n++) nights.push((await cards(n))[0]?.hearts ?? null);
  const last = nights.findIndex((h) => h?.to === 0);
  assert.ok(last >= 0 && last < 5, JSON.stringify(nights));
  assert.ok(nights.slice(last + 1).every((h) => h === null), JSON.stringify(nights));
});

test("whoever went home wasn't on your list, or on somebody else's: it says so", () => {
  const f = night({ kind: "rank", of: 5, asks: [{ id: "r", ask: "Who’s most likely to go home?", was: ["c2"] }], people: [somebody("ann", { you: true, answers: [{ ask: "r", ids: [], right: null, net: 0 }] }), somebody("bo", { night: 4, total: 4, answers: [{ ask: "r", ids: ["c2"], at: 2, right: true, net: 4 }] }), somebody("cy", { answers: [{ ask: "r", ids: [], right: null, net: 0 }] })] });
  const c = say(f);
  assert.deepEqual(c.cols.map((x) => x.none), ["Not in your five", undefined, "Not in their five"]);
});

test("everybody level on a bank they didn't start with has a place; on the one they did, nobody has", async () => {
  const b = base("bank"), seats = SEATS.slice(0, 2), on = async (n) => {
    const w = world(b, { ctx, seats, through: n });
    // (Both say just what the other does.)
    for (const a of w.rows) if (a.player_id === "bo") { const mine = w.rows.find((x) => x.player_id === "ann" && x.question === a.question && x.episode === a.episode); if (mine) a.answer = mine.answer; }
    standIn(pool, { ...w, marks: { ann: n, bo: n } });
    return (await revealSeason({ id: "u-ann", name: "ann" }, SEASON, null, n, { replay: true })).cards[0];
  };
  const f = await on(5);
  assert.equal(f.people[0].total, f.people[1].total);
  assert.notEqual(f.people[0].total, b.spec.score.bank.start);
  assert.deepEqual(f.people.map((p) => p.place), [1, 1]);
});

test("a ballot says who each of you had by name, and an award somebody left is filled in and never called theirs", async () => {
  const seats = SEATS.slice(0, 2), w = world(base("winners"), { ctx, seats, through: 1 });
  // (Ann leaves one of them.)
  const mine = w.rows.find((r) => r.player_id === "ann" && r.episode === 1), had = { ...mine.answer };
  delete mine.answer["aw-1"];
  standIn(pool, { ...w, marks: { ann: 1, bo: 1 } });
  const f = (await revealSeason({ id: "u-ann", name: "ann" }, SEASON, null, 1, { replay: true })).cards[0], ann = f.people[0];
  assert.deepEqual(f.asks.slice(0, 2).map((a) => a.ask), ["Picture", "Directing"]);
  const named = Object.values(f.cast).map((c) => c.name);
  assert.ok(named.length && named.every((n) => /^[A-Z]/.test(n)), `a film's name, not its key: ${named}`);
  assert.deepEqual(ann.answers.filter((a) => a.left).map((a) => a.ask), ["see:aw-1"]);
  const c = say(f);
  assert.deepEqual(c.cols[0].cells.map((x) => !!x?.left), Object.keys(had).map((k) => k === "aw-1"));
  assert.equal(ann.answers.filter((a) => a.right).length, ann.total, "the ones right are the points");
  assert.ok(guessesOf([f]).find((g) => g.ask === "Directing").said.every((s) => /our guess/.test(s.from)));
});

test("a night of bets that cost you says what it cost, whatever one of them won", () => {
  const bets = (...l) => l.map(([ask, x, net, stake]) => ({ ask, ids: [x], right: net > 0, net, stake }));
  const of = (answers, n) => say(night({ kind: "bets", unit: "bank", asks: [{ id: "a", ask: "Who goes home?", was: ["c1"] }, { id: "b", ask: "Who wins immunity?", was: ["c2"] }], people: [somebody("ann", { you: true, before: 500, total: 500 + n, night: n, answers }), somebody("bo", { total: 500, before: 500, night: 0 })] })).headline;
  assert.equal(of(bets(["a", "c1", 10, 10], ["b", "c3", -150, 150]), -140), "You lost 140");
  assert.match(of(bets(["a", "c1", 200, 40], ["b", "c3", -50, 50]), 150), / won you 200$/);
});
