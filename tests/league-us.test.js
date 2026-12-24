/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// The words and the order of a league's Games tab (src/lib/sports/us.ts; docs/design-round/league-games-spec.md, 3 to 6). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { bigSays, duePlate, nothingDue, countOf, saidTable, onNow, dayWords, gamesWords, lengthOf, lineName, iconOf, whosIn, moveLine, leftList, ownDue, cameOf, pairOf, pairAside, rightIn, sheetUnder, seasonOrder, raceOf, wonEach, orderSaid, nightsOf, nightSays } = jiti("../src/lib/sports/us.ts");

const TZ = "America/New_York";
const THURSDAY = Date.parse("2026-12-24T17:00:00Z"); // noon
const w16 = { key: "2026-12-23", label: "Week 16", said: "This week", short: "16" };
const picks = (o = {}) => ({ round: w16, games: 16, left: 16, begun: false, next: "2026-12-25T01:15:00Z", ...o });
const due = (o = {}) => duePlate({ picks: null, unit: "week", sheets: new Set(), moves: [], next: null, now: THURSDAY, tz: TZ, ...o });
const move = (o = {}) => ({ leagueId: "l", text: "Set your lineup (2 empty slots)", leagueName: "Season league", deadline: "2026-12-25T01:15:00Z", ...o });

test("the week's picks: how many, when the first one starts, and what the button says as they're made", () => {
  assert.deepEqual(due({ picks: picks() }), { kind: "picks", tag: "Week 16", head: "16 winners to pick", line: "The first game starts at 8:15 PM tonight", go: "Make your picks", done: false, then: null });
  const some = due({ picks: picks({ left: 6 }) });
  assert.deepEqual([some.head, some.line, some.go], ["6 winners left to pick", "The first of them starts at 8:15 PM tonight", "Finish your picks"]);
  const sunday = due({ picks: picks({ left: 1, begun: true, next: "2026-12-28T18:00:00Z" }) });
  assert.deepEqual([sunday.head, sunday.line, sunday.go], ["1 winner left to pick", "That game starts Mon 1 PM", "Pick who wins"]);
  const begun = due({ picks: picks({ games: 14, left: 14, begun: true }) });
  assert.deepEqual([begun.head, begun.go], ["14 winners to pick", "Make your picks"], "none of those left picked: nothing to finish");
});

test("all picked: the way back to them, and never the yellow; one game a week says it as one", () => {
  const all = due({ picks: picks({ left: 0 }) });
  assert.deepEqual([all.head, all.line, all.go, all.done], ["All 16 picked", "Change one until its game starts", "See your picks", true]);
  assert.equal(due({ picks: picks({ games: 3, left: 0, begun: true }) }).head, "All picked", "some of the week's have gone: 3 isn't the week");
  const bowl = due({ picks: picks({ round: { ...w16, label: "Super Bowl" }, games: 1, left: 1, next: "2026-12-24T23:30:00Z" }) });
  assert.deepEqual([bowl.tag, bowl.head, bowl.line, bowl.go], ["Super Bowl", "One winner to pick", "It starts at 6:30 PM tonight", "Pick who wins"]);
  assert.deepEqual([due({ picks: picks({ games: 1, left: 0 }) }).head, due({ picks: picks({ games: 1, left: 0 }) }).go], ["You’ve picked it", "See your pick"]);
});

test("whatever stops being mine soonest leads, a draft waiting on me first; the rest follow in a line", () => {
  const lineup = move({ deadline: "2026-12-24T23:00:00Z" });
  const first = due({ picks: picks(), moves: [lineup] });
  assert.deepEqual([first.kind, first.leagueId, first.head, first.line, first.go, first.then], ["move", "l", "Season league", "by 6 PM tonight", "Set your lineup", "Then pick 16 winners"]);
  const after = due({ picks: picks(), moves: [move({ deadline: "2026-12-27T18:00:00Z" })] });
  assert.deepEqual([after.kind, after.then], ["picks", "Then set your lineup in Season league"]);
  const draft = due({ picks: picks(), moves: [lineup, move({ leagueId: "d", kind: "draftTurn", text: "Your turn to draft", leagueName: "A draft", deadline: null })] });
  assert.deepEqual([draft.leagueId, draft.line, draft.then], ["d", "Everybody’s waiting on you", "Then pick 16 winners, and 1 more"]);
  assert.equal(due({ picks: picks({ left: 0 }), moves: [move()] }).kind, "move", "all picked gives its place to something due");
  assert.equal(due({ moves: [move({ deadline: null })] }).line, "", "a move with no time says none");
});

test("the week's sheet is those picks: its move is never said beside them", () => {
  const sheet = move({ leagueId: "sheet", text: "Pick 16 more (0 of 16)", leagueName: "Pick'em · Week 16", deadline: "2026-12-24T18:00:00Z" });
  const p = due({ picks: picks(), sheets: new Set(["sheet"]), moves: [sheet] });
  assert.deepEqual([p.kind, p.then], ["picks", null]);
});

test("a league with a game most nights owes nobody a night; nothing due says what's next, or nothing", () => {
  assert.equal(due({ picks: picks(), unit: "night" }), null);
  assert.equal(nothingDue({ next: { label: "Week 17", at: "2027-01-01T01:15:00Z" }, now: THURSDAY, tz: TZ }), "Nothing to do. Week 17 starts Thu, Dec 31, 8:15 PM.");
  assert.equal(nothingDue({ next: null, now: THURSDAY, tz: TZ }), null);
});

test("a day everybody knows: what a pick is, who else has picked, then how many you have", () => {
  const says = (o) => bigSays({ games: 5, open: 5, mine: 0, others: [], ...o });
  assert.equal(says({}), "Tap who you think wins.");
  assert.equal(says({ others: ["Riley"] }), "Tap who you think wins. Riley has picked.");
  assert.equal(says({ others: ["Riley", "Sam"] }), "Tap who you think wins. Riley and Sam have picked.");
  assert.equal(says({ others: ["Riley", "Sam", "Mo", "Jo"] }), "Tap who you think wins. Riley, Sam and 2 more have picked.");
  assert.equal(says({ mine: 2, others: ["Riley"] }), "You’ve picked 2 of 5. Riley has picked.");
  assert.equal(says({ mine: 5, others: ["Riley"] }), "All 5 picked. Change one until it starts.");
  assert.equal(says({ open: 0, mine: 5 }), null, "all of them begun: the rows say the rest");
  assert.equal(says({ games: 1, open: 1, mine: 1, others: ["Riley"] }), "You’ve picked it. Change it until it starts.", "a night with one game is never \"All 1\"");
});

test("a league nobody's ever made the list of: what's due by the phone's own", () => {
  const g = (id, at, o = {}) => ({ id, at, state: "pre", called: null, ...o });
  const games = [g("c", "2026-12-27T18:00:00Z"), g("a", "2026-12-24T01:00:00Z", { state: "post" }), g("b", "2026-12-25T01:15:00Z"), g("off", "2026-12-27T18:00:00Z", { called: "postponed" })];
  const d = ownDue(games, (id) => id === "c", { key: "2026-12-23", label: "Week 16" }, THURSDAY);
  assert.deepEqual([d.games, d.left, d.begun, d.next, d.sheet, d.round.short], [2, 1, true, "2026-12-25T01:15:00Z", null, "16"]);
  assert.equal(ownDue([games[1]], () => false, { key: "k", label: "Week 16" }, THURSDAY), null, "all of it's begun");
});

const n = (right, of, o = {}) => ({ right, of, ties: 0, held: 0, picked: of, ...o });

test("a number: how many of how many, held, not yet, or an empty place; never a nought for somebody who didn't pick", () => {
  const o = { best: 9, open: false };
  assert.deepEqual(countOf(n(9, 15), o), { n: 9, of: 15, yet: false, held: false, lit: true });
  assert.equal(countOf(n(5, 9), o).lit, false);
  assert.equal(countOf(n(0, 4), o).n, 0, "picked four and got none: that's a nought");
  assert.deepEqual(countOf(n(0, 0, { held: 2, picked: 2 }), o), { n: null, of: null, yet: false, held: true, lit: false });
  assert.deepEqual([countOf(n(0, 0), o).yet, countOf(n(0, 0), { best: 9, open: true }).yet, countOf(n(0, 0, { picked: 3 }), o).yet], [false, true, true]);
  assert.equal(countOf(n(3, 9), { best: null, open: false }).lit, true, "the season: nobody stands out, so nobody's dimmed");
});

test("the table as it's said: the week that's going, who has picks left (a count, a friend's alone), and where a tap goes", () => {
  const person = (id, cols, o = {}) => ({ id, name: id, cols, rounds: [], left: null, ...o });
  const t = saidTable({
    unit: "week",
    cols: [{ key: "now", label: "This week", rounds: [w16.key] }, { key: "last", label: "Last week", rounds: ["2026-12-16"] }, { key: "season", label: "Season", rounds: null }],
    rounds: [],
    people: [person("Riley", [n(1, 2), n(9, 15), n(10, 17)], { left: 6 }), person("me", [n(0, 0), n(5, 9), n(10, 18)], { you: true, left: 16 }), person("Mo", [n(0, 0), n(0, 0), n(2, 4)])],
    due: picks({ left: 16, begun: true }),
  });
  assert.deepEqual(t.people.map((p) => [p.name, p.you, p.line]), [["Riley", false, "6 left to pick"], ["You", true, null], ["Mo", false, null]]);
  assert.deepEqual(t.people[2].counts.map((c) => [c.n, c.yet]), [[null, true], [null, false], [2, false]], "this week he still could; last week he didn't");
  assert.deepEqual(t.cols.map((c) => c.round), [w16.key, "2026-12-16", null]);
  assert.deepEqual(t.latest, { round: w16.key, label: "This week" });
  assert.equal(gamesWords("Last week"), "Last week’s games");
  const held = saidTable({ unit: "week", cols: [{ key: "last", label: "Last week", rounds: ["2026-12-16"] }, { key: "season", label: "Season", rounds: null }], rounds: [], people: [person("me", [n(0, 0, { held: 3, picked: 3 }), n(4, 6)], { you: true })], due: null });
  assert.deepEqual([held.held, held.latest.label, held.people[0].counts[0].held], [true, "Last week", true]);
});

// A round as the read says it: each game "away home", its state and who won.
const real = (id, state, winner = null) => ({ id, at: null, away: `${id}A`, home: `${id}B`, state, score: null, winner: winner && (winner === "tie" ? "tie" : `${id}${winner}`), fav: null });
const round = (games, picks) => ({ games, picks: picks.map(([who, game, side]) => ({ who, game, side: side === "draw" ? side : `${game}${side}` })) });

test("me and a friend: every game either of us has picked, split by whether we took the same team", () => {
  const w = round(
    [real("a", "final", "A"), real("b", "final", "B"), real("c", "final", "tie"), real("d", "final", "A"), real("e", "on"), real("later", "to come"), real("off", "off")],
    [["me", "a", "A"], ["riley", "a", "B"], ["me", "b", "B"], ["riley", "b", "B"], ["riley", "c", "A"], ["me", "d", "B"], ["me", "e", "A"], ["riley", "e", "B"], ["me", "later", "A"], ["me", "off", "A"], ["riley", "off", "A"]]
  );
  const x = pairOf(w, "me", "riley");
  assert.deepEqual(Object.fromEntries(Object.entries(x).map(([k, xs]) => [k, xs.map((g) => g.id)])), { differ: ["a", "e"], same: ["b"], onlyThem: ["c"], onlyYou: ["d", "later"] }, "a game called off is nobody's");
  const riley = { id: "riley", name: "Riley" };
  assert.deepEqual(["differ", "same", "onlyThem", "onlyYou"].map((k) => pairAside(w, x, k, "me", riley)), ["You got 1, Riley got 0", "1 right", null, "0 right"], "a tie's nobody's, so there's nothing to say of it");
});

test("a pick on a game I'm holding says nothing of how it went, nor does any count with it in", () => {
  const w = round([real("a", "final", "A"), real("h", "held")], [["me", "a", "A"], ["riley", "a", "B"], ["me", "h", "A"], ["riley", "h", "B"]]);
  assert.equal(cameOf(w.games[1], "hA"), "held");
  const x = pairOf(w, "me", "riley");
  assert.deepEqual([x.differ.length, pairAside(w, x, "differ", "me", { id: "riley", name: "Riley" }), rightIn(w, "me", x.differ)], [2, null, null]);
});

test("what came of a pick, a draw among them; what stands under somebody's number", () => {
  assert.deepEqual([cameOf(real("a", "final", "A"), "aA"), cameOf(real("a", "final", "A"), "aB"), cameOf(real("a", "final", "tie"), "aA"), cameOf(real("a", "final", "tie"), "draw"), cameOf(real("a", "final", "A"), "draw"), cameOf(real("a", "on"), "aA")], ["right", "wrong", "tie", "right", "wrong", "waiting"]);
  const none = n(0, 0);
  assert.deepEqual([sheetUnder(n(9, 15), true), sheetUnder({ ...none, held: 3, picked: 3 }, true), sheetUnder({ ...none, picked: 10 }, true), sheetUnder(none, true), sheetUnder(none, false)], ["of 15", "hidden", "picked", "not yet", undefined], "a nought reads as a bad week, so nothing's said");
});

/** A season as the read says it: each person's right and of by week, the last of them still going. */
const seasonIs = (people) => {
  const weeks = [12, 13, 14, 15].map((w) => ({ key: `w${w}`, label: `Week ${w}`, said: `Week ${w}`, short: String(w), ...(w === 15 ? { open: true } : {}) }));
  const line = ([id, ...each], i) => {
    const rounds = each.map((x) => (x === null ? n(0, 0) : typeof x === "number" ? { ...n(0, 0), held: x, picked: x } : n(x[0], x[1])));
    return { id, name: id, ...(i === 0 ? { you: true } : {}), rounds, cols: [rounds.reduce((t, r) => ({ ...t, right: t.right + r.right, of: t.of + r.of, held: t.held + r.held, picked: t.picked + r.picked }), n(0, 0))], left: null };
  };
  return { unit: "week", cols: [{ key: "season", label: "Season", rounds: null }], rounds: weeks, people: people.map(line), due: null, justPicks: [] };
};

test("the season: whoever's ahead first, each line from where they started, and only so many of them, mine always", () => {
  const t = seasonIs([["me", [0, 2], [4, 7], [0, 4], [1, 2]], ["Riley", null, null, [9, 15], [1, 1]], ["Mo", null, [4, 5], [1, 3], null], ["Sam", [2, 2], [5, 9], [1, 3], null], ["Casey", null, null, null, null]]);
  assert.deepEqual(seasonOrder(t).map((p) => p.id), ["Riley", "Sam", "Mo", "me"], "five right of eight before five of fifteen; nobody who never picked");
  const r = raceOf(t, 3);
  assert.deepEqual(r.lines.map((l) => [l.id, l.at, l.from]), [["Riley", [0, 0, 9, 10], 1], ["Sam", [2, 7, 8, 8], 0], ["me", [0, 4, 4, 5], 0]]);
  assert.deepEqual(wonEach(t).map((x) => [x.short, x.who.map((p) => p.name)]), [["12", ["Sam"]], ["13", ["Sam"]], ["14", ["Riley"]]], "nobody's won a week that's still going");
});

test("the season with a week held: in nobody's line, and nobody won it, as far as I may be told", () => {
  const t = seasonIs([["me", [1, 2], [2, 3], 4, null], ["Riley", [2, 2], [2, 4], [3, 3], null]]);
  assert.deepEqual(wonEach(t).map((x) => [x.short, x.who.map((p) => p.name)]), [["12", ["Riley"]], ["13", ["You", "Riley"]], ["14", []]]);
  assert.deepEqual(raceOf(seasonIs([["me", 3, 4, null, null]]), 5).lines, [], "nothing to draw yet");
});

test("who's clearly ahead: five each at least, and five in a hundred", () => {
  const { aheadOf } = jiti("../src/lib/game/clearly-ahead.ts");
  const c = (right, of) => ({ right, of });
  assert.deepEqual([aheadOf([c(9, 15), c(9, 22)]), aheadOf([c(3, 4), c(9, 22)]), aheadOf([c(12, 22), c(10, 18)]), aheadOf([c(9, 15), null]), aheadOf([c(9, 15)])], [0, null, null, null, null]);
});

test("what's on: now, then a day at a time, then this week's, then the season's; what's over isn't on", () => {
  const game = (id, o) => ({ id, name: id, mine: true, long: "day", week: null, at: null, live: false, over: false, ...o });
  const groups = onNow(
    [
      game("fantasy", { long: "season", at: "2026-12-25T01:15:00Z" }),
      game("squares sat", { at: "2026-12-26T21:00:00Z" }),
      game("confidence", { long: "week", week: "Week 16" }),
      game("a friend's tonight", { mine: false, at: "2026-12-25T01:00:00Z" }),
      game("draft tonight", { at: "2026-12-25T01:15:00Z" }),
      game("done", { at: "2026-12-22T01:15:00Z", over: true }),
      game("on it", { at: "2026-12-24T16:00:00Z", live: true }),
      game("next week's", { long: "week", week: "Week 17" }),
      game("tomorrow", { at: "2026-12-25T18:00:00Z" }),
    ],
    { week: "Week 16", now: THURSDAY, tz: TZ }
  );
  assert.deepEqual(groups.map((x) => [x.label, x.games.map((g) => g.id)]), [["On now", ["on it"]], ["Tonight", ["draft tonight", "a friend's tonight"]], ["Tomorrow", ["tomorrow"]], ["Saturday", ["squares sat"]], ["This week", ["confidence"]], ["Week 17", ["next week's"]], ["All season", ["fantasy"]]]);
});

test("one that's done says how it went until the morning, its week turns, or a week has gone by", () => {
  const left = (long, last, now, week = "Week 16") => leftList({ long, week: long === "week" ? "Week 16" : null, last }, { week, now: Date.parse(now), tz: TZ });
  assert.equal(left("day", "2026-12-25T01:15:00Z", "2026-12-25T04:30:00Z"), false, "half past eleven that night");
  assert.equal(left("day", "2026-12-25T01:15:00Z", "2026-12-25T08:30:00Z"), false, "half past three");
  assert.equal(left("day", "2026-12-25T01:15:00Z", "2026-12-25T09:30:00Z"), true, "half past four: the night's over");
  assert.equal(left("day", "2026-12-25T05:30:00Z", "2026-12-25T15:00:00Z"), true, "one that began past midnight is last night's");
  assert.equal(left("week", "2026-12-29T01:15:00Z", "2026-12-29T15:00:00Z"), false, "the day after its last game, and still its week");
  assert.equal(left("week", "2026-12-29T01:15:00Z", "2026-12-30T15:00:00Z", "Week 17"), true);
  assert.equal(left("season", "2026-12-29T01:15:00Z", "2027-01-03T15:00:00Z", "Week 17"), false);
  assert.equal(left("season", "2026-12-29T01:15:00Z", "2027-01-08T15:00:00Z", "Week 18"), true);
});

test("how long a game lasts, from what it's on; its name on its line, its picture, and who's in it", () => {
  const weeks = ["Week 16", "Wild Card"];
  const long = (event, what) => ((x) => [x.long, x.week])(lengthOf({ event, what, weeks }));
  assert.deepEqual([long(null, "Christmas"), long("1", "Bills at Packers"), long(null, "Week 16"), long(null, "Wild Card"), long(null, "Wed, Dec 23"), long(null, "Every Patriots game"), long(null, "3 Patriots games"), long(null, null)], [["day", null], ["day", null], ["week", "Week 16"], ["week", "Wild Card"], ["day", null], ["season", null], ["season", null], ["season", null]]);
  assert.deepEqual([lineName("Squares · Bills at Packers"), lineName("More than 48 points? · Lions at Vikings"), lineName("Season league · NFL 2026", "season"), lineName("Prop sheet · Every Patriots game", "season"), lineName("Pick'em · Wild Card", "week"), lineName("Every Patriots game", "season")], ["Squares, Bills at Packers", "Lions at Vikings: More than 48 points?", "Season league", "Prop sheet, Every Patriots game", "Pick'em", "Every Patriots game"]);
  const named = { "Squares · Bills at Packers": "s-squares", "Who wins · Bills at Packers": "picks", "Week 16 picks": "picks", "Every Patriots game": "picks", "Head-to-head pick'em": "h2hpicks", "Confidence pool": "confidence", "More than 37 points?": "overunder", "Over/under": "overunder", "Pick a few": "most", "Most passing yards": "most", "Betting pool": "bank", "A draft · Bills at Packers": "fantasy", "Season league": "fantasy", "Guillotine league": "guillotine", "Best ball": "bestball", "Mo's thing": "sheet" };
  assert.deepEqual(Object.fromEntries(Object.keys(named).map((n) => [n, iconOf(n)])), named);
  assert.deepEqual([whosIn(["Riley"]), whosIn(["Riley", "Mo"]), whosIn(["Riley", "Mo", "Sam", "Jo"])], ["Riley’s in", "Riley and Mo are in", "Riley, Mo and 2 more are in"]);
  assert.equal(moveLine({ text: "Set your episode 6 lineup (2 empty slots)", deadline: "2026-12-25T01:15:00Z" }, THURSDAY, TZ), "Set your lineup by 8:15 PM tonight");
  assert.equal(moveLine({ text: "Your turn to draft", deadline: null }, THURSDAY, TZ), "Make your draft pick");
});

test("Start a game offers only what the catalog has for that sport, as the catalog has it", () => {
  const { kindsFor, seasonCovers } = jiti("../src/lib/sports/us-start.ts");
  const { scoreWord } = jiti("../src/lib/sports/make-game.ts");
  const catalog = require("../src/lib/game/start-gallery/sports.json").bases;
  const pictures = require("fs").readFileSync(path.join(__dirname, "../src/new/couch/gallery-bold/icons.tsx"), "utf8");
  for (const league of ["football/nfl", "basketball/nba", "baseball/mlb", "hockey/nhl", "soccer/eng.1"]) {
    const sport = league.split("/")[0];
    const kinds = kindsFor(league);
    for (const long of ["night", "week", "season"]) assert.ok(kinds.some((k) => k.long === long), `${league}: something for ${long}`);
    for (const k of kinds) {
      const b = catalog.find((x) => x.id === k.id);
      assert.ok(b && !b.coming && b.sports.includes(sport), `${league}: ${k.id} can be played`);
      assert.ok(b.on.includes(k.long === "night" ? "game" : "slate"), `${k.id} runs that long`);
      assert.ok(new RegExp(`^  "?${k.icon}"?: `, "m").test(pictures), `${k.icon} is drawn`);
    }
    const ou = kinds.find((k) => k.id === "sp-ou");
    assert.ok(ou.line.includes(` ${sport === "soccer" ? "goals" : scoreWord(league)} `), ou.line);
    const bank = catalog.find((x) => x.id === "sp-bank");
    assert.equal((bank.by?.[sport]?.spec ?? bank.spec).score.bank.start, 500, "what the pool's line says everybody gets");
  }
  assert.deepEqual(kindsFor("golf/pga"), []);
  const weeks = ["Week 16", "Week 17", "Week 18", "Wild Card"].map((label) => ({ label, from: "", to: "" }));
  const now = { pre: false, back: null, stage: "regular", week: "Week 16", weeks, regular: { from: "2026-09-09", to: "2027-01-10", weeks: 18 } };
  assert.deepEqual([seasonCovers(now), seasonCovers({ ...now, week: "Week 18" }), seasonCovers({ ...now, stage: "post", week: "Wild Card" }), seasonCovers({ ...now, weeks: [], week: "Week 9" }), seasonCovers({ ...now, pre: true, back: "2026-09-09" }), seasonCovers(null)], ["Week 16 to Week 18", "Week 18", "The playoffs", "From now to January 10", "It starts September 9", "From now to the end"]);
});

test("the list says which of its columns it goes by, where there's more than one", () => {
  const cols = (...labels) => labels.map((label) => ({ label }));
  assert.deepEqual([orderSaid(cols("This week", "Last week", "Season")), orderSaid(cols("Last night", "Season")), orderSaid(cols("Season")), orderSaid([])], ["Best this week first", "Best last night first", null, null]);
});

test("a game we watch together: one that's on first, somebody in it or not, then one to come; and never a word of one that's held", () => {
  // Sunday, a quarter past one in the East: two on, one to come, one tomorrow.
  const now = Date.parse("2026-12-27T18:15:00Z");
  const games = [["early", "2026-12-27T18:00:00Z"], ["other", "2026-12-27T18:00:00Z"], ["night", "2026-12-28T01:20:00Z"], ["monday", "2026-12-29T01:15:00Z"], ["off", "2026-12-27T21:00:00Z", { called: "postponed" }]].map(([id, at, o = {}]) => ({ id, at, called: null, ...o }));
  const by = (o = {}) => nightsOf(games, { now, begun: (g) => Date.parse(g.at) <= now, over: () => false, open: () => true, here: [], said: [], mine: () => false, ...o }).map((n) => [n.game.id, n.on, n.here.join(), n.said.join()]);
  const at = (game, ...who) => who.map((userId) => ({ game, userId }));
  assert.deepEqual(by(), [["night", false, "", ""]], "nobody's in any: the night's own game, the only one left today");
  assert.deepEqual(nightsOf([...games, { id: "late", at: "2026-12-27T21:25:00Z", called: null }], { now, begun: () => false, over: () => false, open: () => true, here: [], said: [], mine: () => false }), [], "a day of them and none my team's: none to pick out");
  assert.deepEqual(by({ mine: (g) => g.id !== "early" }), [["other", true, "", ""], ["night", false, "", ""]], "my team's, on now, then my next one today: not tomorrow's");
  assert.deepEqual(by({ mine: (g) => g.at > games[0].at, said: at("night", "riley") }), [["night", false, "", "riley"]], "one somebody's in for goes before my own team's");
  assert.deepEqual(by({ mine: (g) => g.id === "other", here: at("early", "riley") }), [["early", true, "riley", ""]], "and one somebody's watching before mine that's on");
  assert.deepEqual(by({ mine: (g) => g.id === "early", said: at("night", "riley") }), [["early", true, "", ""], ["night", false, "", "riley"]], "mine's on and nobody's opened it: it's still first");
  assert.deepEqual(by({ here: at("early", "riley"), said: [...at("early", "sam"), ...at("night", "sam")] }), [["early", true, "riley", "sam"], ["night", false, "", "sam"]], "the one that's on first");
  assert.deepEqual(by({ here: [...at("early", "a"), ...at("other", "b"), ...at("night", "c")] }).map((x) => x[0]), ["early", "other"], "two of them at most");
  assert.deepEqual(by({ here: at("night", "riley") }), [["night", false, "", "riley"]], "there before it starts: in for it");
  // Held: who's watching goes as it ends, so only what was said before it started is told.
  assert.deepEqual(by({ open: () => false, here: at("early", "riley"), said: at("early", "sam") }), [["early", true, "", "sam"]]);
  const left = [["night", false, "", ""]];
  assert.deepEqual(by({ open: () => false, here: at("early", "riley") }), left);
  assert.deepEqual(by({ over: (g) => g.id === "early", said: at("early", "sam") }), [["other", true, "", ""], ...left], "over, it goes; and the only one still on is the one to come for");
  assert.deepEqual(by({ now: now + 6.5 * 3_600_000, mine: (g) => g.id === "early", said: at("early", "sam") }), [["night", false, "", ""]], "nor does one stay on all night because nobody's answered for it since");
});

test("who's in, and who's watching, as a friend would say it", () => {
  const before = (...said) => nightSays({ on: false, open: true, here: [], said });
  assert.deepEqual([before(), before("You"), before("Riley"), before("You", "Riley"), before("Mo", "Sam", "Jo", "Kit")], ["Nobody’s in yet", "Just you so far", "Riley’s in", "You and Riley are in", "Mo, Sam and 2 more are in"]);
  const on = (here, said = [], open = true) => nightSays({ on: true, open, here, said });
  assert.deepEqual([on(["Riley"], ["Sam"]), on(["You"]), on(["You", "Riley"]), on([], ["Sam"]), on([], ["You"])], ["Riley’s watching", "You’re watching", "You and Riley are watching", "Sam’s in", "You’re in"]);
  assert.deepEqual([on([]), on([], [], false), on([], ["Sam"], false)], ["Nobody’s watching yet", "", "Sam’s in"], "held, nobody watching isn't said: it's what a game looks like once it's over");
});

test("Start a game opens on one of this turn's games, yours against a friend's first", () => {
  const { firstGame } = jiti("../src/lib/sports/us-start.ts");
  const g = (id, sides, soon = true) => ({ id, sides, soon });
  const who = { NE: "me", NYJ: "riley", DAL: "sam", NYG: "jordan" };
  const o = { soon: (x) => x.soon, yours: (x) => x.sides.some((s) => who[s] === "me"), between: (x) => x.sides.every((s) => who[s]) };
  const first = (...games) => firstGame(games, o)?.id ?? null;
  const [tonight, monday, theirs, next] = [g("tonight", ["DET", "MIN"]), g("monday", ["NE", "KC"]), g("theirs", ["DAL", "NYG"]), g("next", ["NE", "NYJ"], false)];
  assert.equal(first(tonight, monday, theirs, next), "monday", "your own game this week before your rivalry the next");
  assert.equal(first(tonight, monday, theirs, { ...next, soon: true }), "next", "your team against a friend's, in the same week");
  assert.equal(first(tonight, theirs, next), "theirs", "yours has played: two of theirs");
  assert.equal(first(tonight, next), "tonight", "none of ours is left this week: whatever's on tonight, never next week's");
  assert.equal(first(g("a", ["DET", "MIN"], false), next), "next", "nothing left this week: the same order over the next");
  assert.equal(first(), null);
});

test("what's next to play on, for somebody here only for a sport: the next day with any to start, theirs first, or what's on once today has none left", () => {
  const { nextUp } = jiti("../src/lib/sports/us-start.ts");
  const g = (id, at, mine = false) => ({ id, at, mine });
  const o = { day: (at) => at.slice(0, 10), today: "2026-12-27", yours: (x) => x.mine, most: 2 };
  const said = (up, live) => ((x) => [x.games.map((y) => y.id).join(), x.first?.id ?? null, x.all, x.live])(nextUp(up, live, o));
  const [one, late, monday] = [g("one", "2026-12-27T18:00"), g("late", "2026-12-27T21:25", true), g("monday", "2026-12-28T01:15")];
  assert.deepEqual(said([one, g("two", "2026-12-27T18:00"), late, monday], []), ["late,one", "one", 3, false], "today's three, two of them, mine first; it's called by the first to start");
  assert.deepEqual(said([late, monday], [one]), ["late", "late", 1, false], "one's on, but there's one to come today to pick");
  assert.deepEqual(said([monday], [one, late]), ["late,one", "one", 2, true], "none left to start today: what's on");
  assert.deepEqual([said([monday], []), said([], [])], [["monday", "monday", 1, false], ["", null, 0, false]]);
});

test("a day is the reader's own, across a clock change too", () => {
  assert.equal(dayWords("2026-12-24T18:00:00Z", THURSDAY, TZ), "Today", "one in the afternoon isn't tonight");
  assert.equal(dayWords("2026-12-25T04:30:00Z", THURSDAY, TZ), "Tonight", "half past eleven is still tonight");
  assert.equal(dayWords("2026-12-25T04:30:00Z", THURSDAY, "Europe/London"), "Tomorrow", "half past four in the morning, over there");
  assert.equal(dayWords("2027-01-01T18:00:00Z", THURSDAY, TZ), "Fri, Jan 1");
  // Clocks go back on Sunday, November 1: Saturday noon to Sunday noon is 25 hours, and still a day.
  assert.equal(dayWords("2026-11-01T17:00:00Z", Date.parse("2026-10-31T16:00:00Z"), TZ), "Tomorrow");
});
