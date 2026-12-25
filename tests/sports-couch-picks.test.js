/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
"use strict";
// The couch's picks on who wins (src/lib/sports/couch-picks.ts, src/lib/server/sports/couch-picks.ts; docs/design-round/league-games-spec.md, 3, 4
// and 10): what each number means, and everything the answer may never say. Each of those is asked the same way: two couches alike but for the one
// thing nobody's to be told, and the whole answer has to come out the same, to the letter. Take a guard away and they differ. A friend's pick isn't one of
// them: it shows as it's made (the user, 2026-12-19: "Don't hide picks until kickoff").
//
// The first half needs nothing. The second asks the real question of a local database (a made-up couch, rolled back), for what's kept from ever
// leaving it: skipped without one. Run with `npm test`, or `AUTH_DATABASE_URL=... node --test tests/sports-couch-picks.test.js`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { tableOf, roundOf, seasonOf } = jiti("../src/lib/sports/couch-picks.ts");

const NFL = "football/nfl";
const WEEKS = [
  ["Week 14", "2026-12-09", "2026-12-15"],
  ["Week 15", "2026-12-16", "2026-12-22"],
  ["Week 16", "2026-12-23", "2026-12-29"],
].map(([label, from, to]) => ({ label, from, to }));
/** The league's season with week `n` going. */
const football = (n) => ({ league: NFL, leagueName: "NFL", season: "2026", on: true, pre: false, stage: "regular", week: WEEKS[n].label, from: WEEKS[n].from, to: WEEKS[n].to, back: null, weeks: WEEKS, days: [], regular: { from: "2026-09-06", to: "2027-01-12", weeks: 18 } });
const at = (s) => Date.parse(s);
/** Midnight in the East as a week begins: the hold window's start for it. */
const window = (n) => at(`${WEEKS[n].from}T05:00:00Z`);

/** A game, A away and B at home: `score` once it's over. */
const game = (id, start, score = null, o = {}) => ({
  id, at: start, state: score ? "post" : "pre", final: !!score, called: null, line: null,
  sides: [
    { id: `${id}A`, name: `${id} Aways`, abbreviation: `${id}A`, home: false, score: score ? score[0] : null, winner: score ? score[0] > score[1] : null },
    { id: `${id}B`, name: `${id} Homes`, abbreviation: `${id}B`, home: true, score: score ? score[1] : null, winner: score ? score[1] > score[0] : null },
  ],
  ...o,
});
/** Somebody's switches: the account's, and any of their own ({ waits, games: { id: waits } } on this league). */
const switches = (hides, { waits = null, games = {} } = {}) => ({ switches: { hides, own: { seasons: {}, leagues: { [NFL]: { waits, games: Object.fromEntries(Object.entries(games).map(([g, w]) => [g, { waits: w, at: null }])) } } } } });
const open = { ...switches(false), shown: [], taped: [], behind: [] };
const holding = { ...open, ...switches(true) };
const pick = (who, id, side) => ({ who, game: id, side: side && `${id}${side}` });
const couch = (o) => ({ people: [{ id: "me", name: "Alex" }, { id: "riley", name: "Riley" }], picks: [], games: [], slate: null, reader: open, ...o });
const ctx = (now, n, o = {}) => ({ league: NFL, now: at(now), me: "me", lnow: football(n), windowFrom: window(n), ...o });
/** Everything there is to be asked: the table, each week opened, and the season. */
const everything = (raw, c) => ({ table: tableOf(raw, c), weeks: WEEKS.map((w) => roundOf(raw, c, w.from)), season: seasonOf(raw, c) });
const of = (t, id) => t.people.find((p) => p.id === id);
const said = ({ right, of: n, ties, held }) => ({ right, of: n, ties, held });

// Week 15 is over and it's Thursday, 12:43 AM in the East: the user's own moment.
const THURSDAY = "2026-12-24T05:43:00Z";
const WEEK15 = [game("a", "2026-12-18T01:15:00Z", [31, 21]), game("b", "2026-12-20T18:00:00Z", [17, 25]), game("tie", "2026-12-20T18:00:00Z", [13, 13]), game("c", "2026-12-22T01:15:00Z", [23, 20])];

test("right, of how many: a tie is in neither number, and somebody's picks that say two things count as neither", () => {
  const raw = couch({ games: WEEK15, picks: [pick("me", "a", "A"), pick("me", "b", "A"), pick("me", "tie", "B"), pick("me", "c", null), pick("riley", "a", "A"), pick("riley", "b", "B"), pick("riley", "tie", "A"), pick("riley", "c", "B")] });
  const t = tableOf(raw, ctx(THURSDAY, 2));
  assert.deepEqual(t.cols.map((c) => c.label), ["Last week", "Season"]);
  assert.deepEqual(of(t, "me").cols[0], { right: 1, of: 2, ties: 1, held: 0, picked: 4 });
  assert.deepEqual(of(t, "riley").cols[0], { right: 2, of: 3, ties: 1, held: 0, picked: 4 });
  assert.deepEqual(t.people.map((p) => p.id), ["riley", "me"], "the most right first");
  const w = roundOf(raw, ctx(THURSDAY, 2), "2026-12-16");
  assert.deepEqual(w.people.map((p) => p.id), ["me", "riley"], "opened, you're on the left");
  assert.equal(w.games.find((g) => g.id === "tie").winner, "tie");
  const lined = (line) => roundOf(couch({ games: [game("a", "2026-12-18T01:15:00Z", [31, 21], { line })], picks: [pick("me", "a", "A")] }), ctx(THURSDAY, 2), "2026-12-16").games[0].fav;
  assert.deepEqual([lined("aA -9.5"), lined("aB -155"), lined("EVEN"), lined(null)], [{ team: "aA", by: 9.5 }, { team: "aB", by: null }, null, null], "who was favored");
  assert.ok(!w.picks.some((p) => p.who === "me" && p.game === "c"), "two things said: neither is said");
});

test("a question that takes a draw has it right on a tie, and a side wrong", () => {
  const draws = (p) => ({ ...p, draws: true });
  const raw = couch({ games: WEEK15, picks: [draws({ who: "me", game: "tie", side: "draw" }), draws(pick("riley", "tie", "A"))] });
  const t = tableOf(raw, ctx(THURSDAY, 2));
  assert.deepEqual(said(of(t, "me").cols[0]), { right: 1, of: 1, ties: 0, held: 0 });
  assert.deepEqual(said(of(t, "riley").cols[0]), { right: 0, of: 1, ties: 0, held: 0 });
});

test("this week leads from its first final, column and order; until then last week does", () => {
  const games = [...WEEK15, game("d", "2026-12-25T01:15:00Z"), game("e", "2026-12-27T18:00:00Z")];
  const picks = [pick("me", "a", "A"), pick("riley", "a", "A"), pick("riley", "c", "A"), pick("me", "d", "A"), pick("riley", "d", "B")];
  const before = tableOf(couch({ games, picks }), ctx("2026-12-25T03:00:00Z", 2));
  assert.deepEqual(before.cols.map((c) => c.key), ["last", "season"], "on, and nothing over yet");
  assert.deepEqual(before.people.map((p) => p.id), ["riley", "me"]);
  const over = games.map((g) => (g.id === "d" ? game("d", g.at, [24, 20]) : g));
  const after = tableOf(couch({ games: over, picks }), ctx("2026-12-25T05:00:00Z", 2));
  assert.deepEqual(after.cols.map((c) => [c.key, c.rounds]), [["now", ["2026-12-23"]], ["last", ["2026-12-16"]], ["season", null]]);
  assert.deepEqual(after.people.map((p) => p.id), ["me", "riley"], "the order goes by it");
  assert.deepEqual(after.rounds.map((r) => [r.label, !!r.open]), [["Week 15", false], ["Week 16", true]], "and nobody's won a week with a game to come");
});

test("what's due: how many the week has left, how many are yours to pick, and how many a friend who's begun has left", () => {
  const games = [...WEEK15, game("d", "2026-12-25T01:15:00Z"), game("e", "2026-12-27T18:00:00Z"), game("f", "2026-12-27T21:00:00Z"), game("off", "2026-12-27T21:00:00Z", null, { called: "postponed", state: "post" })];
  const slate = ["d", "e", "f", "off"];
  const c = ctx(THURSDAY, 2);
  const t = tableOf(couch({ games, slate, picks: [pick("me", "a", "A"), pick("riley", "a", "A")] }), c);
  assert.deepEqual([t.due.round.label, t.due.games, t.due.left, t.due.begun, t.due.next], ["Week 16", 3, 3, false, "2026-12-25T01:15:00Z"]);
  assert.equal(of(t, "riley").left, null, "not begun on it: nothing's said of her");
  const begun = tableOf(couch({ games, slate, picks: [pick("me", "d", "A"), pick("riley", "e", null)] }), c);
  assert.deepEqual([begun.due.left, of(begun, "me").left, of(begun, "riley").left], [2, 2, 2], "two different picks on one are a pick made");
  assert.equal(begun.due.next, "2026-12-27T18:00:00Z", "tonight's is picked: the next of mine to go is Sunday's");
  // Everything of the week begun: nothing's due till the league's week turns.
  assert.equal(tableOf(couch({ games, slate, picks: [pick("me", "d", "A")] }), ctx("2026-12-28T05:00:00Z", 2)).due, null);
  // Nobody's ever made the league's slate: nothing here knows what a week has in it.
  assert.equal(tableOf(couch({ games, picks: [pick("me", "a", "A")] }), c).due, null);
});

test("a friend who tapped one winner, or only Christmas's, isn't said to have the rest of the week left", () => {
  const games = [game("d", "2026-12-25T01:15:00Z"), game("x", "2026-12-25T18:00:00Z"), game("y", "2026-12-26T01:15:00Z"), game("e", "2026-12-27T18:00:00Z"), game("f", "2026-12-27T21:00:00Z")];
  const left = (...picked) => of(tableOf(couch({ games, slate: games.map((g) => g.id), picks: picked.map((id) => pick("riley", id, "A")) }), ctx(THURSDAY, 2)), "riley")?.left ?? null;
  assert.deepEqual([left("e"), left("x"), left("x", "y"), left("x", "e"), left("e", "f")], [null, null, null, 3, 3]);
  // One who came for the week's picks (its link, its button) has the rest of it left from their first.
  const came = (...who) => of(tableOf(couch({ games, slate: games.map((g) => g.id), picks: [pick("riley", "e", "A")], plain: [{ id: "wk", season: "s", mine: true, once: true, games: games.map((g) => g.id), came: who }] }), ctx(THURSDAY, 2)), "riley").left;
  assert.deepEqual([came("riley"), came("alex"), came()], [4, null, null]);
});

test("the game that asks for what's due: yours before one to join, then the most of it; one game of it alone isn't the week's sheet", () => {
  const games = ["d", "e", "f"].map((g) => game(g, "2026-12-27T18:00:00Z"));
  const sheet = (...plain) => tableOf(couch({ games, slate: ["d", "e", "f"], plain }), ctx(THURSDAY, 2)).due.sheet;
  const has = (id, its, o = {}) => ({ id, season: `s-${id}`, mine: false, once: true, games: its, ...o });
  assert.equal(sheet(), null, "nobody's started one");
  assert.equal(sheet(has("single", ["d"], { mine: true })), null);
  assert.deepEqual(sheet(has("rileys", ["d", "e", "f"])), { leagueId: "rileys", seasonId: "s-rileys", mine: false });
  assert.equal(sheet(has("rileys", ["d", "e", "f"]), has("mine", ["d", "e"], { mine: true })).leagueId, "mine");
  assert.equal(sheet(has("two", ["d", "e"], { mine: true }), has("three", ["d", "e", "f"], { mine: true })).leagueId, "three");
  assert.equal(sheet(has("last week's", [])), null);
  const one = tableOf(couch({ games: [games[0]], slate: ["d"], plain: [has("single", ["d"], { mine: true })] }), ctx(THURSDAY, 2)).due;
  assert.equal(one.sheet.leagueId, "single", "a week of one game: that's its sheet");
  // Said again nowhere else: those over one turn. A season of picks is a game of its own.
  assert.deepEqual(tableOf(couch({ games, slate: ["d", "e", "f"], plain: [has("a week", ["d", "e"]), has("a season", ["d", "e", "f"], { once: false })] }), ctx(THURSDAY, 2)).justPicks, ["a week"]);
});

test("a friend's pick on a game to come shows as it's made, and how many they've left", () => {
  const games = [...WEEK15, game("d", "2026-12-25T01:15:00Z"), game("e", "2026-12-27T18:00:00Z"), game("f", "2026-12-27T21:00:00Z")];
  const c = ctx(THURSDAY, 2);
  const x = everything(couch({ games, slate: ["d", "e", "f"], picks: [pick("me", "d", "A"), pick("riley", "e", "B"), pick("riley", "f", null)] }), c);
  assert.deepEqual(x.weeks[2].picks.map((p) => [p.who, p.side]), [["me", "dA"], ["riley", "eB"]], "two that say different things are still neither");
  assert.deepEqual([of(x.table, "me").left, of(x.table, "riley").left], [2, 1]);
  assert.deepEqual(x.weeks[2].games.map((g) => g.id), ["d", "e", "f"], "and all of the week's are there to pick");
  // A week she's picked ahead in is one the arrows go to.
  const ahead = everything(couch({ games, picks: [pick("me", "a", "A"), pick("riley", "e", "A")] }), { ...c, lnow: football(1) });
  assert.equal(ahead.weeks[1].after, "2026-12-23");
  // In a league by the night, a game to come is there for being picked, whoever by.
  const night = { league: "basketball/nba", now: at("2026-12-24T17:00:00Z"), me: "me", lnow: { ...football(2), weeks: [], days: ["2026-12-25"], from: "2026-12-21", to: "2026-12-27" }, windowFrom: null };
  const nba = couch({ games: [game("x", "2026-12-25T17:00:00Z"), game("y", "2026-12-25T19:30:00Z")], slate: ["x", "y"], picks: [pick("riley", "x", "A")] });
  assert.deepEqual(roundOf(nba, night, "2026-12-25").games.map((g) => g.id), ["x"]);
});

// ---------- a held score ----------

// It's Friday; Thursday's game of the week is the one held. Whatever became of it, a reader holding it is told one thing.
const FRIDAY = "2026-12-25T14:00:00Z";
const START = "2026-12-25T01:15:00Z";
const WENT = { "the away side won": game("d", START, [24, 20], { line: "dA -3.5" }), "the home side won": game("d", START, [20, 24], { line: "dA -3.5" }), "a tie": game("d", START, [20, 20]), "still on": game("d", START, null, { state: "in", line: "dB -20.5" }) };
const HELD_PICKS = [pick("me", "a", "A"), pick("riley", "a", "B"), pick("me", "d", "A"), pick("riley", "d", "B")];
const wentAs = (how, reader, o = {}) => everything(couch({ games: [...WEEK15, WENT[how], game("e", "2026-12-27T18:00:00Z")], slate: ["d", "e"], picks: HELD_PICKS, reader }), ctx(FRIDAY, 2, o));
const sameHoweverItWent = (reader, o, why) => {
  const told = Object.keys(WENT).map((how) => wentAs(how, reader, o));
  for (const [i, x] of told.entries()) assert.deepEqual(x, told[0], `${why}: ${Object.keys(WENT)[i]}`);
  return told[0];
};
/** Not held: how it went is there to be told, or the test above would pass on an answer that says nothing. */
const saysHowItWent = (reader, o, why) => {
  assert.notDeepEqual(wentAs("the away side won", reader, o), wentAs("the home side won", reader, o), why);
  assert.equal(of(wentAs("the away side won", reader, o).table, "me").cols[0].right, 1, why);
};

test("holding a game's score: not right, not wrong, not a tie, not that it's over, not in the season's number, nor in the order", () => {
  const x = sameHoweverItWent(holding, {}, "hiding sports scores");
  assert.deepEqual(x.table.cols.map((c) => c.key), ["now", "last", "season"], "its column's there by the clock alone");
  assert.deepEqual(said(of(x.table, "me").cols[0]), { right: 0, of: 0, ties: 0, held: 1 });
  assert.deepEqual(said(of(x.table, "me").cols[2]), { right: 1, of: 1, ties: 0, held: 1 }, "the season's");
  const d = x.weeks[2].games.find((g) => g.id === "d");
  assert.deepEqual([d.state, d.score, d.winner], ["held", null, null]);
  assert.equal(x.weeks[2].picks.filter((p) => p.game === "d").length, 2, "what was picked isn't a result: it shows");
  saysHowItWent(open, {}, "showing sports scores");
});

test("each of the reader's switches holds it, and only what they've shown opens it", () => {
  // (Which of their switches has a game is hide.ts scoreWaits: tests/score-switch.test.js.)
  sameHoweverItWent({ ...open, ...switches(false, { waits: true }) }, {}, "this league waits, though scores show");
  sameHoweverItWent({ ...open, ...switches(false, { games: { d: true } }) }, {}, "a season of it with this game in it waits");
  sameHoweverItWent({ ...open, ...switches(false, { waits: false, games: { d: true } }) }, {}, "and goes before its league's");
  sameHoweverItWent({ ...open, taped: ["d"] }, {}, "watching it as if live");
  sameHoweverItWent({ ...holding, taped: ["d"], shown: ["d"] }, {}, "as if live, a score shown before");
  sameHoweverItWent({ ...open, behind: ["d"] }, {}, "behind live on it, on their own clock");
  sameHoweverItWent(holding, { windowFrom: null }, "its hold window can't be read: held");
  saysHowItWent({ ...holding, shown: ["d"] }, {}, "shown");
  saysHowItWent({ ...open, ...switches(true, { waits: false }) }, {}, "this league straight away, though scores wait");
  saysHowItWent({ ...open, ...switches(false, { games: { e: true } }) }, {}, "another season's waiting is another season's");
  // Older than the window: seen by its age, as every other screen has it.
  const aged = tableOf(couch({ games: WEEK15, picks: HELD_PICKS.slice(0, 2), reader: holding }), ctx(FRIDAY, 2));
  assert.deepEqual(said(of(aged, "me").cols[0]), { right: 1, of: 1, ties: 0, held: 0 });
});

test("one of ours over a held game is over by the clock, never by its ending", () => {
  const ours = [{ id: "sq", season: "s", name: "Squares", type: "questions", who: ["me"], games: ["d"], first: START, last: START }];
  const over = (how, reader, now) => roundOf(couch({ games: [WENT[how]], slate: ["d"], picks: HELD_PICKS.slice(2), reader, ours }), ctx(now, 2), "2026-12-23").ours[0].over;
  assert.equal(over("the away side won", open, "2026-12-25T04:30:00Z"), true);
  assert.equal(over("the away side won", holding, "2026-12-25T04:30:00Z"), false, "over in three hours: a holder isn't told");
  assert.equal(over("still on", holding, FRIDAY), true, "by the morning it's over for anybody");
});

test("one of ours is the week's it ended in: a season's game nowhere while it's going, and on its last week once it's done", () => {
  const g = (id, first, last, games) => ({ id, season: "s", name: id, type: "active-roster", who: ["me"], games, first, last });
  const ours = [g("in it", "2026-12-20T18:00:00Z", "2026-12-20T18:00:00Z", ["b"]), g("the season", "2026-12-10T18:00:00Z", "2026-12-22T01:15:00Z", ["a", "c"]), g("next week's", "2026-12-25T01:15:00Z", "2026-12-25T01:15:00Z", ["d"])];
  const listed = (games, now, n) => roundOf(couch({ games, picks: [pick("me", "a", "A")], ours }), ctx(now, n), "2026-12-16").ours.map((o) => o.id);
  assert.deepEqual(listed(WEEK15, THURSDAY, 2), ["in it", "the season"]);
  assert.deepEqual(listed(WEEK15.map((x) => (x.id === "c" ? game("c", x.at) : x)), "2026-12-21T12:00:00Z", 1), ["in it"]);
});

test("how often we're right: the favorite, the underdog, our own team's games; what's decided and nothing else", () => {
  const lined = (id, score, line) => game(id, "2026-12-20T18:00:00Z", score, { line });
  const games = [lined("a", [31, 21], "aA -3"), lined("b", [17, 25], "bA -3"), lined("tie", [13, 13], "tieA -1"), lined("even", [20, 10], "EVEN"), lined("bare", [20, 10], null), lined("later", null, "laterA -7")];
  const picks = [...["a", "b", "tie", "even", "bare", "later"].map((g) => pick("me", g, "A")), pick("riley", "a", "B"), pick("riley", "b", "B"), pick("riley", "even", null)];
  const s = seasonOf(couch({ games, picks, own: { me: ["aA", "tieB"], riley: ["bA"] }, people: [{ id: "me", name: "Alex" }, { id: "riley", name: "Riley" }, { id: "mo", name: "Mo" }] }), ctx(THURSDAY, 2));
  assert.deepEqual(s.people, [
    { id: "me", name: "Alex", you: true, splits: { favorite: { right: 1, of: 2 }, underdog: { right: 0, of: 0 }, own: { right: 1, of: 1 } } },
    { id: "riley", name: "Riley", splits: { favorite: { right: 0, of: 0 }, underdog: { right: 1, of: 2 }, own: { right: 1, of: 1 } } },
  ]);
});

test("a league by the night: last night, this week, the season, and its weeks for the graph", () => {
  const lnow = { ...football(2), weeks: [], days: ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-25"], from: "2026-12-21", to: "2026-12-27", regular: { from: "2026-10-20", to: "2027-04-11", weeks: 25 } };
  const games = [game("p", "2026-12-15T00:00:00Z", [100, 90]), game("q", "2026-12-22T00:00:00Z", [100, 90]), game("r", "2026-12-24T00:30:00Z", [90, 100]), game("s", "2026-12-25T17:00:00Z"), game("t", "2026-12-25T19:30:00Z")];
  const t = tableOf(couch({ games, slate: ["q", "r", "s", "t"], picks: [pick("me", "p", "A"), pick("me", "q", "A"), pick("me", "r", "A"), pick("me", "s", "A")] }), { league: "basketball/nba", now: at("2026-12-24T17:00:00Z"), me: "me", lnow, windowFrom: null });
  assert.deepEqual(t.cols.map((c) => [c.label, c.rounds]), [["Last night", ["2026-12-23"]], ["This week", ["2026-12-21", "2026-12-23"]], ["Season", null]]);
  assert.deepEqual(of(t, "me").cols.map((x) => `${x.right} of ${x.of}`), ["0 of 1", "1 of 2", "2 of 3"]);
  assert.deepEqual(t.rounds.map((r) => r.said), ["Week of Dec 14", "This week"]);
  assert.deepEqual([t.due.round.label, t.due.games, t.due.left, of(t, "me").left], ["Christmas", 2, 1, null], "a night by its date, but this one; and nobody owes the rest of one");
});

test("the league's calendar can't be read: the season alone, and nothing opened", () => {
  const raw = couch({ games: WEEK15, picks: [pick("me", "a", "A")] });
  const t = tableOf(raw, ctx(THURSDAY, 2, { lnow: null }));
  assert.deepEqual([t.cols.map((c) => c.key), t.rounds, t.due], [["season"], [], null]);
  assert.equal(roundOf(raw, ctx(THURSDAY, 2, { lnow: null }), "2026-12-16"), null);
});

// ---------- the question itself, on a database ----------

const DB = process.env.AUTH_DATABASE_URL || "";
const LOCAL = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB);
const LEAGUE = "football/zt-picks";
/** A league that's nobody's, by weeks: ESPN is never asked. */
const provider = (() => {
  const week = (w) => ({ label: w.label, type: 2, detail: "", from: `${w.from}T08:00Z`, to: `${new Date(at(`${w.to}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)}T07:59Z` });
  const calendar = { season: 2026, label: "2026", now: 2, days: [], weeks: WEEKS.map(week), stages: [{ type: 2, name: "Regular Season", stage: "regular", from: "2026-12-09T08:00Z", to: "2026-12-30T07:59Z" }], leagueName: null };
  return { id: "espn", calendar: async () => calendar, eventsOn: async () => [], teams: async () => null };
})();

test("what never leaves the database (a made-up couch, rolled back)", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const { Pool } = require("pg");
  const { couchTable, couchRound, couchSeason } = jiti("../src/lib/server/sports/couch-picks.ts");
  const pool = new Pool({ connectionString: DB, max: 1 });
  let c;
  try {
    c = await pool.connect();
  } catch (e) {
    await pool.end();
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  }
  const id = async (sql, p) => (await c.query(sql, p)).rows[0].id;
  try {
    await c.query("BEGIN");
    for (const who of ["me", "riley", "sam", "gone", "out"]) await c.query(`INSERT INTO "user" (id, name, email, "emailVerified", username) VALUES ($1, $2, $3, true, $1)`, [`zt_cp_${who}`, who, `zt_cp_${who}@zt.invalid`]);
    const couchId = await id("INSERT INTO couches (name) VALUES ('ZT picks') RETURNING id");
    const other = await id("INSERT INTO couches (name) VALUES ('ZT other') RETURNING id");
    for (const [x, who] of [[couchId, "me"], [couchId, "riley"], [couchId, "sam"], [other, "me"], [other, "riley"]]) await c.query("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [x, `zt_cp_${who}`]);
    const show = await id("INSERT INTO shows (slug, name, kind, sports_league) VALUES ('zt-cp', 'ZT league', 'sport', $1) RETURNING id", [`espn:${LEAGUE}`]);
    // The league's own season, Weeks 15 and 16 of it: three games each, the first week's over.
    const season = await id("INSERT INTO show_seasons (show_id, season_number, name) VALUES ($1, 1, 'ZT 2026') RETURNING id", [show]);
    for (const n of [15, 16]) await c.query("INSERT INTO season_episodes (season_id, number) VALUES ($1, $2)", [season, n]);
    await c.query("INSERT INTO sports_slates (season_id, provider, league, season, stage, cadence, windows, key) VALUES ($1, 'espn', $2, 2026, 'regular', 'week', '[]', 'zt-cp')", [season, LEAGUE]);
    const played = async (n, g, start, score) => {
      const teams = [{ id: `${g}A`, name: `${g} Aways`, abbreviation: `${g}A`, home: false }, { id: `${g}B`, name: `${g} Homes`, abbreviation: `${g}B`, home: true }].map((s, i) => (score ? { ...s, score: score[i], winner: score[i] > score[1 - i] } : s));
      await c.query("INSERT INTO season_events (season_id, episode, provider, league, event_id, starts_at, teams) VALUES ($1, $2, 'espn', $3, $4, $5, $6)", [season, n, LEAGUE, `zt-${g}`, start, JSON.stringify(teams)]);
      await c.query("INSERT INTO sports_events (provider, league, event_id, starts_at, state, final, teams) VALUES ('espn', $1, $2, $3, $4, $5, $6)", [LEAGUE, `zt-${g}`, start, score ? "post" : "pre", !!score, JSON.stringify(teams)]);
    };
    await played(15, "a", "2026-12-20T18:00:00Z", [31, 21]);
    await played(15, "b", "2026-12-20T18:00:00Z", [17, 25]);
    await played(15, "c", "2026-12-20T21:25:00Z", [23, 20]);
    for (const g of ["d", "e", "f"]) await played(16, g, "2026-12-27T18:00:00Z");
    const WINNER = { id: "winner", ask: "Who wins?", answer: "side", settle: { by: "final", take: "winner" }, points: 1 };
    let made = 0;
    /** One of a couch's games: its people, each with an answer a question. */
    const play = async (on, answers, { questions = [WINNER], episode = 15, settings = {}, deleted = false, name = "ZT game" } = {}) => {
      const n = ++made;
      const state = { settings: { showId: "zt-cp", wikiSeason: "1", leagueTypeId: "questions", startEpisode: episode, endEpisode: episode, allowLateJoiners: true, questions, ...settings } };
      const l = await id("INSERT INTO leagues (name, slug, join_code, state, couch_id, deleted_at) VALUES ($1, $2, $2, $3, $4, $5) RETURNING id", [name, `zt-cp-${n}`, JSON.stringify(state), on, deleted ? new Date() : null]);
      for (const [who, said] of Object.entries(answers)) {
        await c.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'member')", [l, `zt_cp_${who}`, `p_${who}`]);
        for (const [q, answer] of Object.entries(said)) await c.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer) VALUES ($1, $2, $3, $4, $5)", [l, `p_${who}`, q, episode, JSON.stringify(answer)]);
      }
      return l;
    };
    const sheet = (o) => ({ winner: Object.fromEntries(Object.entries(o).map(([g, side]) => [`zt-${g}`, side])) });
    const EACH = { ...WINNER, each: "game" };
    const o = { db: c, now: at(THURSDAY), providers: [provider], tag: "zt-cp" };
    const table = (who, x = couchId) => couchTable(`zt_cp_${who}`, x, LEAGUE, o);
    const week = (who, key = "2026-12-16") => couchRound(`zt_cp_${who}`, couchId, LEAGUE, key, o);
    const counts = (x, who) => ((p) => p && `${p.cols[0].right} of ${p.cols[0].of}`)(x.people.find((y) => y.id === `zt_cp_${who}`));
    /** Tries something and puts it back. */
    const trying = async (f) => {
      await c.query("SAVEPOINT zt_try");
      try {
        await f();
      } finally {
        await c.query("ROLLBACK TO SAVEPOINT zt_try");
      }
    };

    // Everybody's week: mine a sheet, Riley's a sheet and the same games one at a time, two of them the other way.
    const mine = await play(couchId, { me: sheet({ a: "aA", b: "bA" }), riley: sheet({ a: "aA", b: { answer: "bB", confidence: 2 } }) }, { questions: [EACH], name: "ZT the week" });
    assert.deepEqual([counts(await table("me"), "me"), counts(await table("me"), "riley")], ["1 of 2", "2 of 2"]);
    assert.deepEqual(((w) => [w.round.said, w.games.length, w.picks.length, w.teams.aA.abbr])(await week("me")), ["Last week", 2, 4, "aA"]);

    await t.test("a football game counts once, and the week's sheet wins over a single", () =>
      trying(async () => {
        for (const side of ["aA", "aB"]) await play(couchId, { riley: { winner: side } });
        assert.equal(counts(await table("me"), "riley"), "2 of 2");
        assert.equal((await table("me")).people.find((p) => p.id === "zt_cp_riley").cols[0].picked, 2, "nor is a side a pick on the week's other games");
        assert.deepEqual((await week("me")).picks.filter((p) => p.who === "zt_cp_riley").map((p) => p.side), ["aA", "bB"]);
      }));
    await t.test("two different picks and no sheet count as neither; two sheets that differ, the same", () =>
      trying(async () => {
        await play(couchId, { riley: sheet({ a: "aB" }) }, { questions: [EACH] });
        assert.equal(counts(await table("me"), "riley"), "1 of 1");
        await c.query("DELETE FROM game_answers WHERE player_id = 'p_riley'");
        for (const side of ["aA", "aB"]) await play(couchId, { sam: { winner: side } });
        assert.equal(counts(await table("me"), "sam"), "0 of 0");
      }));
    await t.test("only who wins a whole game: not a total, a half, a bet", () =>
      trying(async () => {
        const [half, total, bet] = [{ settings: { gamePart: { from: { kind: "start" }, to: { kind: "period", period: 2 } } } }, { questions: [{ ...WINNER, answer: "overUnder", settle: { by: "final", take: "total" } }] }, { questions: [{ ...WINNER, wager: "total" }] }];
        for (const x of [half, total, bet]) await play(couchId, { sam: sheet({ a: "aA", b: "bB", c: "cA" }) }, { questions: [EACH], ...x });
        assert.equal(counts(await table("me"), "sam"), undefined, "nothing to say of him");
      }));
    await t.test("what Home says of a week's picks: how many are mine and who else has any, never what they took; not one who keeps the league to themselves, nor a week that's over", () =>
      trying(async () => {
        const { picksIn } = jiti("../src/lib/server/sports/picks-in.ts");
        const l = await play(couchId, { riley: sheet({ d: "dB" }), me: sheet({ d: "dA", e: "eA" }), sam: {} }, { questions: [EACH], episode: 16 });
        const home = (who, o1 = {}) => picksIn(`zt_cp_${who}`, [{ leagueId: l, seasonId: season, couchId, span: { from: 16 }, on: { what: "Week 16" } }], new Set(o1.mine === false ? [] : [l]), new Set(o1.follows ?? []), { db: c, now: o1.now ?? at(THURSDAY) });
        const [me] = await home("me");
        assert.deepEqual([me.league, me.label, me.mine, me.in, me.of, me.few, me.who, me.last], [LEAGUE, "Week 16", true, 2, 3, undefined, ["zt_cp_riley"], "2026-12-27T18:00:00.000Z"]);
        assert.ok(!/"d[AB]"|"eA"/.test(JSON.stringify(me)), "a side never leaves");
        const [sam] = await home("sam");
        assert.deepEqual([sam.in, [...sam.who].sort()], [0, ["zt_cp_me", "zt_cp_riley"]], "in it with none: who has");
        assert.deepEqual([(await home("sam", { mine: false })).length, (await home("sam", { mine: false, follows: [LEAGUE] }))[0].mine], [0, false], "one I'm not in only where the league's mine");
        await c.query("INSERT INTO show_follows (user_id, season_id, following, private) VALUES ('zt_cp_riley', $1, true, true) ON CONFLICT (user_id, season_id) DO UPDATE SET private = true", [season]);
        assert.deepEqual([(await home("me"))[0].who, (await home("riley"))[0].in], [[], 1], "her own are still hers");
        assert.deepEqual(await home("me", { now: at("2026-12-28T06:00:00Z") }), [], "its last game's over");
      }));
    await t.test("anybody who isn't on the couch gets nothing", async () => {
      assert.equal(await table("out"), null);
      assert.equal(await week("out"), undefined);
      await trying(async () => {
        await c.query("UPDATE couches SET deleted_at = now() WHERE id = $1", [couchId]);
        assert.equal(await table("me"), null, "nor does anybody once the couch is gone");
      });
    });
    await t.test("somebody who's left the couch is in none of it", () =>
      trying(async () => {
        await c.query("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = 'zt_cp_riley'", [couchId]);
        assert.ok(!JSON.stringify([await table("me"), await week("me")]).includes("riley"));
      }));
    await t.test("a game from another couch you're both on counts there and not here", () =>
      trying(async () => {
        await play(other, { me: { winner: { "zt-c": "cA" } }, riley: { winner: { "zt-c": "cB" } } }, { questions: [EACH], name: "ZT elsewhere" });
        assert.equal(counts(await table("me"), "riley"), "2 of 2");
        assert.equal(counts(await table("me", other), "riley"), "0 of 1");
        assert.ok(!JSON.stringify(await week("me")).includes("elsewhere"));
      }));
    await t.test("a game made Just me is nobody's to hear of, its maker's own line the same as everybody else's", () =>
      trying(async () => {
        const before = [await table("me"), await week("me"), await table("riley"), await week("riley")];
        await play(couchId, { riley: sheet({ c: "cA" }) }, { questions: [EACH, { id: "total", answer: "overUnder", settle: { by: "final", take: "total" } }], settings: { allowLateJoiners: false }, name: "ZT alone" });
        assert.deepEqual([await table("me"), await week("me"), await table("riley"), await week("riley")], before);
        // Closed to anybody new with two of them in it, it's theirs together, and the couch's as ever.
        await c.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) SELECT id, 'zt_cp_sam', 'p_sam', 'member' FROM leagues WHERE name = 'ZT alone'");
        assert.equal(counts(await table("me"), "riley"), "3 of 3");
      }));
    await t.test("somebody who watches the league privately is on nobody's table but their own", () =>
      trying(async () => {
        const TOTAL = { id: "total", answer: "overUnder", settle: { by: "final", take: "total" } };
        await play(couchId, { riley: { total: "over" } }, { questions: [TOTAL], name: "ZT hers alone" });
        await play(couchId, { riley: { total: "over" }, sam: { total: "under" } }, { questions: [TOTAL], name: "ZT the two of them" });
        await c.query("INSERT INTO show_follows (user_id, season_id, private) VALUES ('zt_cp_riley', $1, true)", [season]);
        const told = JSON.stringify([await table("me"), await week("me")]);
        assert.ok(!told.includes("riley") && !told.includes("hers alone"), "neither her picks, nor that she's in a game of ours");
        assert.deepEqual((await week("me")).ours.map((x) => x.who), [["zt_cp_sam"]]);
        assert.equal(counts(await table("me"), "riley"), undefined);
        assert.equal(counts(await table("riley"), "riley"), "2 of 2");
      }));
    await t.test("a deleted game is gone from it", () =>
      trying(async () => {
        await c.query("UPDATE leagues SET deleted_at = now() WHERE id = $1", [mine]);
        assert.deepEqual((await table("me")).people.map((p) => p.cols), [[]]);
      }));
    await t.test("a friend's pick on a game to come, from a game nobody else is in, as it's made; and how many she has left", () =>
      trying(async () => {
        await play(couchId, { riley: sheet({ d: "dA" }) }, { questions: [EACH], episode: 16 });
        const t0 = await table("me");
        assert.deepEqual([t0.due.games, t0.due.left, t0.people.find((p) => p.id === "zt_cp_riley").left], [3, 3, 2]);
        assert.deepEqual((await week("me", "2026-12-23")).picks, [{ who: "zt_cp_riley", game: "zt-d", side: "dA" }]);
        // Just for herself, it's nobody's to hear of, made or not.
        await c.query("DELETE FROM leagues WHERE state->'settings'->>'startEpisode' = '16'");
        await play(couchId, { riley: sheet({ d: "dA" }) }, { questions: [EACH], episode: 16, settings: { allowLateJoiners: false } });
        assert.deepEqual((await week("me", "2026-12-23")).picks, []);
      }));
    await t.test("the week's own sheet, and which games are its picks and nothing more", () =>
      trying(async () => {
        const read = async () => ((x) => ({ sheet: x.due.sheet && [x.due.sheet.leagueId, x.due.sheet.mine], just: x.justPicks.length }))(await table("me"));
        const next = { questions: [EACH], episode: 16 };
        const before = (await read()).just;
        assert.equal((await read()).sheet, null, "nobody's started this week's");
        // What a tap can't put you in, or that asks something else: never the sheet, and never said to be the picks.
        await play(couchId, { riley: {}, sam: {} }, { ...next, settings: { allowLateJoiners: false } });
        await play(couchId, { riley: {} }, { ...next, settings: { joinMode: "ask" } });
        await play(couchId, { riley: {} }, { ...next, questions: [{ ...EACH, confidence: true }] });
        await play(couchId, { riley: {} }, { ...next, settings: { game: { ask: [EACH], rank: { by: "matchups" } } } });
        await play(couchId, { riley: {} }, { ...next, questions: [EACH, { id: "total", answer: "overUnder", each: "game", settle: { by: "final", take: "total" } }] });
        await play(couchId, { riley: {} }, { ...next, settings: { archivedAt: "2026-12-20" } });
        assert.deepEqual(await read(), { sheet: null, just: before });
        const rileys = await play(couchId, { riley: {} }, next);
        assert.deepEqual(await read(), { sheet: [rileys, false], just: before + 1 });
        // A season of picks holds this week's too: the sheet, once you're in it, and a game of its own.
        const whole = await play(couchId, { me: {} }, { ...next, settings: { startEpisode: 15, endEpisode: 16 } });
        assert.deepEqual(await read(), { sheet: [whole, true], just: before + 1 });
      }));
    await t.test("the reader's own switches, as they're kept: nothing of a held game in any number", () =>
      trying(async () => {
        const [now, league] = [at("2026-12-21T15:00:00Z"), LEAGUE];
        const on = { ...o, now, tag: "zt-cp-hold" };
        const everythingFor = async () => JSON.stringify([await couchTable("zt_cp_me", couchId, league, on), await couchRound("zt_cp_me", couchId, league, "2026-12-16", on), await couchSeason("zt_cp_me", couchId, league, on)]);
        const flip = (won) => c.query("UPDATE sports_events SET teams = (SELECT jsonb_agg(CASE WHEN t->>'home' = 'true' THEN t || jsonb_build_object('score', 20, 'winner', NOT $2) ELSE t || jsonb_build_object('score', CASE WHEN $2 THEN 30 ELSE 10 END, 'winner', $2) END) FROM jsonb_array_elements(teams) t) WHERE league = $1 AND event_id = 'zt-a'", [league, won]);
        const same = async (why) => {
          await flip(true);
          const x = await everythingFor();
          await flip(false);
          assert.equal(await everythingFor(), x, why);
        };
        const told = async (why) => {
          await flip(true);
          const x = await everythingFor();
          await flip(false);
          assert.notEqual(await everythingFor(), x, why);
        };
        await same("no settings of their own: held, as everywhere");
        await c.query("INSERT INTO user_settings (user_id, hide_sports_scores) VALUES ('zt_cp_me', false)");
        await told("showing sports scores");
        await c.query("INSERT INTO show_follows (user_id, season_id, results) VALUES ('zt_cp_me', $1, 'wait')", [season]);
        await same("this league's own switch waits");
        await c.query("INSERT INTO sports_shown (user_id, league, event_id) VALUES ('zt_cp_me', $1, 'zt-a')", [league]);
        await told("the game shown");
        await c.query("INSERT INTO sports_recordings (user_id, league, game_id) VALUES ('zt_cp_me', $1, 'zt-a')", [league]);
        await same("watching it as if live");
        await c.query("DELETE FROM sports_recordings WHERE user_id = 'zt_cp_me'");
        await c.query("DELETE FROM sports_shown WHERE user_id = 'zt_cp_me'");
        await c.query("DELETE FROM show_follows WHERE user_id = 'zt_cp_me'");
        await c.query("INSERT INTO sports_places (user_id, game_id, league, place, updated_at) VALUES ('zt_cp_me', 'zt-a', $1, $2, $3)", [league, JSON.stringify({ wall: now, moment: now, words: null, mode: "synced", running: true }), new Date(now)]);
        await same("behind live on their own clock");
      }));
    await t.test("the season: a favorite by its line, and whose team is whose; nobody's who isn't on the couch", () =>
      trying(async () => {
        await c.query("UPDATE sports_events SET odds = $2 WHERE league = $1 AND event_id = 'zt-a'", [LEAGUE, JSON.stringify({ details: "aA -3.5" })]);
        await c.query("INSERT INTO user_settings (user_id, hide_sports_scores) VALUES ('zt_cp_me', false)");
        const follow = (who, id, mine) => c.query("INSERT INTO team_follows (user_id, league, team_id, name, short, my_team) VALUES ($1, $2, $3, $3, $3, $4)", [`zt_cp_${who}`, LEAGUE, id, mine]);
        await follow("me", "aA", false);
        await follow("riley", "aB", false);
        await follow("riley", "bA", true);
        const s = await couchSeason("zt_cp_me", couchId, LEAGUE, o);
        const splits = (who) => ((x) => Object.values(x.splits).map((n) => `${n.right} of ${n.of}`))(s.people.find((p) => p.id === `zt_cp_${who}`));
        assert.deepEqual([splits("me"), splits("riley")], [["1 of 1", "0 of 0", "1 of 1"], ["1 of 1", "0 of 0", "1 of 1"]], "the only team I follow is mine; of two, the one she's said is hers");
        assert.equal(await couchSeason("zt_cp_out", couchId, LEAGUE, o), null);
      }));
    await t.test("our other games, each in the week it ended in, and the arrows that reach them", () =>
      trying(async () => {
        const TOTAL = { id: "total", answer: "overUnder", settle: { by: "final", take: "total" } };
        await play(couchId, { sam: { total: "over" } }, { questions: [TOTAL], name: "ZT over or under" });
        await play(couchId, { sam: {} }, { episode: 16, settings: { startEpisode: 15, endEpisode: 16, leagueTypeId: "active-roster" }, questions: [], name: "ZT two weeks" });
        const w = await week("me");
        assert.deepEqual(w.ours.map((x) => [x.name, x.over, x.who]), [["ZT over or under", true, ["zt_cp_sam"]]], "the picks' own game isn't one, nor one still going");
        assert.equal(w.after, "2026-12-23");
      }));
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
});
