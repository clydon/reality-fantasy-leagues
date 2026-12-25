// Who's won (src/lib/game/whos-won.ts, whos-won-words.ts; docs/design-round/whos-won.md): what a win is, that the numbers add up to the games there were,
// who's beaten whom, what's still on for whoever's reading, and what the page says of it. No database: made-up tables. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { winsIn, winnersOf, sharedIn, tiedIn, betweenIn, seasonIn, leadingIn, withOwn } = jiti("../src/lib/game/whos-won.ts");
const W = jiti("../src/lib/game/whos-won-words.ts");
const { seasonYear } = jiti("../src/lib/sports/season-year.ts");
const { wonFrom } = require("./helpers/won.js");

const people = ["ann", "bo", "cy", "di"].map((n) => ({ userId: n, name: n[0].toUpperCase() + n.slice(1) }));
/** A game's table from names best first ("bo=ann" ties them; "*Ada" is a computer player, "-Dana" has left). */
const rows = (order, extra = {}) => {
  let at = 0;
  return order.flatMap((slot, i) => {
    const names = slot.split("=");
    const place = at + 1;
    at += names.length;
    return names.map((n) => {
      const who = n.replace(/^[*-]/, "");
      return { userId: /^[*-]/.test(n) ? null : who, name: who, place, rank: `${names.length > 1 ? "T" : ""}${place}`, total: 100 - i * 10, seat: `seat-${who}`, ...(n[0] === "*" ? { bot: true } : n[0] === "-" ? { left: true } : {}), ...(extra[who] || {}) };
    });
  });
};
const SEASONS = { s51: "Survivor 51", s50: "Survivor 50", s49: "Survivor 49", t4: "Traitors 4" };
const game = (id, seasonId, order, over = {}) => ({
  leagueId: id, name: over.name ?? id, gameName: "Outlast", gameType: over.gameType ?? "classic-draft", seasonId, showId: seasonId[0], showName: "", label: SEASONS[seasonId],
  span: null, artUrl: null, year: { s51: 2026, s50: 2026, s49: 2025, t4: 2026 }[seasonId], through: 13, from: 1, ended: true, rows: Array.isArray(order[0]) ? order[0] : rows(order), before: null, ...over,
});
const DAYS = { w1: "2026-09-24T01:00:00.000Z", w2: "2026-10-01T01:00:00.000Z", w3: "2026-10-08T01:00:00.000Z" };
const week = (id, n, order, over = {}) => game(id, "s51", order, { name: `Weekly Pick'em · Episode ${n}`, through: n, from: n, span: { from: n, to: n, name: `Episode ${n}` }, ...over });
const won = (w) => Object.fromEntries(winsIn(w).rows.map((r) => [r.id, r.won]));
const me = (w, id = "ann") => W.meIn(w, id);

test("a win is a finished game that ran longer than an episode; a season's one-episode games are one row, with a count of their own", () => {
  const w = wonFrom([game("cup", "s51", ["bo", "ann", "cy"]), week("w1", 1, ["ann", "bo"]), week("w2", 2, ["ann", "bo", "cy"]), week("w3", 3, ["bo=cy", "ann"]), game("t", "t4", ["ann", "bo"])], people, { day: DAYS });
  assert.deepEqual(won(w), { ann: 1, bo: 1, cy: 0 }, "three weeks are in nobody's wins");
  assert.equal(winsIn(w).total, 2);
  assert.deepEqual(w.games.map((g) => g.id), ["cup", "t"]);
  assert.deepEqual(w.runs.map((r) => [r.name, r.part[1], r.games.map((g) => g.when), r.played]), [["Weekly Pick'em", "episodes", ["Episode 1", "Episode 2", "Episode 3"], [3, 3, 2]]]);
  assert.equal(W.runSays(w, w.runs[0], [me(w), me(w, "bo"), me(w, "cy")], me(w)), "Weekly Pick'em, Survivor 51, 3 episodes: you won 2, Bo won 1, Cy won 1", "a shared week is each of theirs");
  // A couch that has finished nothing else counts those.
  const only = wonFrom([week("w1", 1, ["ann", "bo"]), week("w2", 2, ["ann", "bo"]), week("w3", 3, ["bo", "ann"])], people);
  assert.deepEqual([winsIn(only).short, winsIn(only).total, won(only)], [true, 3, { ann: 2, bo: 1 }]);
  assert.deepEqual(W.headOf(only, me(only)), { top: [me(only)], head: "You’ve won the most", line: "2 of 3 episodes." });
  // Two on one episode aren't an episode each.
  const two = wonFrom([week("a", 4, ["ann", "bo"]), week("b", 4, ["ann", "bo"], { name: "Split the Pot · Episode 4" })], people);
  assert.deepEqual([two.runs[0].name, two.runs[0].part], ["One-episode games", ["game", "games"]]);
});

test("the numbers add up to how many games there were, with what isn't in anybody's number said", () => {
  const w = wonFrom(
    [
      game("cup", "s51", ["bo", "ann", "cy"]),
      game("pool", "s51", ["ann=bo", "cy"]),
      game("old", "s50", ["-Dana", "ann", "bo"]),
      game("bots", "s50", ["*Ada", "ann", "*Bix"]),
      game("co", "s49", ["ann=bo"], { coop: { result: "won", lives: 1, of: 3 } }),
      game("zero", "s49", ["ann=bo"], { rows: rows(["ann=bo"], { ann: { total: 0 }, bo: { total: 0 } }) }),
      game("t", "t4", ["bo", "ann"]),
    ],
    people
  );
  const s = winsIn(w);
  assert.deepEqual([s.total, s.shared, s.together, s.nobody], [7, 1, 1, 1]);
  assert.deepEqual(won(w), { ann: 1, bo: 3, cy: 0 });
  assert.deepEqual(s.gone, [{ name: "Ada", gone: "bot", won: 1 }, { name: "Dana", gone: "left", won: 1 }]);
  // Everybody's wins, less the one counted twice, and the ones that are nobody's here.
  assert.equal(Object.values(won(w)).reduce((a, b) => a + b, 0) - s.shared + s.together + s.nobody + s.gone.reduce((n, g) => n + g.won, 0), s.total);
  assert.deepEqual(W.headOf(w, me(w)), { top: [me(w, "bo")], head: "Bo has won the most", line: "3 of 7 games. You’ve won one. You shared one. You played one together. Nobody scored in one. Bots won one. Dana, who’s left, won one." });
  assert.ok(!s.rows.some((r) => ["Dana", "Ada", "Bix"].includes(r.name)), "no column for anybody who isn't on the couch");
  assert.equal(W.wonWords(w, w.games.find((g) => g.id === "co"), me(w)), "You all won it, together");
  assert.equal(W.rowSays(w, w.games.find((g) => g.id === "old"), me(w)), "old, Survivor 50: Dana 1st, you 2nd, Bo 3rd");
  assert.equal(W.rowSays(w, w.games.find((g) => g.id === "zero"), me(w)), "zero, Survivor 49: nobody scored");
});

// A seat in one of the couch's games and no place on the couch is all that says so (docs/PLAN-ways-in.md).
test("somebody who's only in a game with them is in that one as themselves, with no column, and hasn't left", () => {
  const w = wonFrom([game("a", "s51", ["zed", "ann", "bo"]), game("b", "s50", ["ann", "bo"])], people);
  assert.deepEqual(w.people.filter((p) => p.gone), [{ id: "zed", name: "zed", gone: "guest" }], "by their own account, so with their own face");
  assert.deepEqual([won(w), winsIn(w).gone], [{ ann: 1, bo: 0 }, [{ name: "zed", gone: "guest", won: 1 }]]);
  assert.equal(W.rowSays(w, w.games.find((g) => g.id === "a"), me(w)), "a, Survivor 51: zed 1st, you 2nd, Bo 3rd");
  assert.deepEqual(W.headOf(w, me(w)), { top: [me(w)], head: "You’ve won the most", line: "1 of 2 games. zed won one." });
  // Out of a game is another thing, on the couch or off it.
  assert.deepEqual(wonFrom([game("a", "s51", ["-zed", "ann"])], people).people.filter((p) => p.gone), [{ id: "left:zed", name: "zed", gone: "left" }]);
});

test("a season's page has the game you're only in as well as your own couch's, and your couch's numbers don't", () => {
  const theirs = [{ userId: "theo", name: "Theo" }, { userId: "nell", name: "Nell" }];
  const mine = game("mine", "s51", ["nell", "theo"]);
  const dads = game("dads", "s51", ["theo", "riley", "alex"]);
  const w = wonFrom([mine], theirs);
  const own = wonFrom([dads, mine], [...theirs, { userId: "riley", name: "Riley" }, { userId: "alex", name: "Alex" }]);
  const page = withOwn(w, own, "theo");
  assert.deepEqual(page.games.map((g) => g.id).sort(), ["dads", "mine"]);
  assert.deepEqual(page.people.map((p) => [p.id, p.gone ?? null]), [["nell", null], ["theo", null], ["riley", "guest"], ["alex", "guest"]]);
  const at = (id) => Object.fromEntries(page.people.map((p, i) => [p.id, page.games.find((g) => g.id === id).at[i]]));
  assert.deepEqual([at("mine"), at("dads")], [{ nell: 1, theo: 2, riley: null, alex: null }, { nell: null, theo: 1, riley: 2, alex: 3 }]);
  assert.equal(W.seasonWords(seasonIn(page, "s51"), W.meIn(page, "theo")), "You and Nell won one each");
  assert.deepEqual(won(w), { nell: 1, theo: 0 }, "the couch's own page is as it was");
  assert.equal(withOwn(w, wonFrom([mine], theirs), "theo"), w, "nothing to add");
  // On a couch with nothing finished yet, you're still you.
  const alone = withOwn(wonFrom([], theirs), own, "nell");
  assert.deepEqual(alone.people.filter((p) => !p.gone).map((p) => p.id), ["nell"]);
  // One-week games go the same way, a card of their own.
  const weeks = wonFrom([week("w1", 1, ["riley", "theo"]), week("w2", 2, ["theo", "riley"])], [...theirs, { userId: "riley", name: "Riley" }], { day: DAYS });
  const both = withOwn(w, weeks, "theo");
  assert.deepEqual(both.runs.map((r) => r.games.map((g) => g.who.map((i) => both.people[i].id))), [[["riley"], ["theo"]]]);
  assert.ok(both.games.every((g) => g.at.length === both.people.length && g.at.every((p) => p !== undefined)));
});

test("when somebody who's gone has won more, it isn't said to be the most of all", () => {
  const w = wonFrom([game("a", "s51", ["*Ada", "ann", "bo"]), game("b", "s50", ["*Bix", "ann", "bo"]), game("c", "s49", ["bo", "ann"])], people);
  assert.deepEqual(W.headOf(w, me(w)), { top: [me(w, "bo")], head: "Bo has won 1 of 3", line: "The most on the couch. You’ve won none. Bots won 2." });
});

test("a team's win is each of its people's, and they never played each other; two sharing a seat are one", () => {
  const side = (id, n) => ({ side: id, sidePoints: n });
  const teams = game("teams", "s51", ["x"], { teams: true, rows: rows(["ann=bo", "cy=di"], { ann: side("t1", 60), bo: side("t1", 60), cy: side("t2", 50), di: side("t2", 50) }) });
  const seat = game("seat", "s50", ["x"], { rows: rows(["cy=di", "ann"], { cy: { seat: "one" }, di: { seat: "one" } }) });
  const w = wonFrom([teams, seat], people);
  assert.deepEqual(won(w), { ann: 1, bo: 1, cy: 1, di: 1 });
  assert.deepEqual([winsIn(w).shared, winsIn(w).teams], [0, 2], "a team's isn't shared between two who were level");
  assert.match(W.headOf(w, me(w)).line, /2 were teams’\./, "and is said, or four wins in two games wouldn't add up");
  const g = w.games.find((x) => x.id === "teams");
  assert.deepEqual([sharedIn(g), tiedIn(g, me(w)), winnersOf(g).length], [false, false, 2]);
  assert.equal(W.wonWords(w, g, me(w)), "You and Bo won");
  assert.equal(betweenIn(w, me(w), me(w, "bo")).games.length, 0);
  assert.deepEqual(betweenIn(w, me(w), me(w, "cy")).games.map((x) => [x.g.id, x.mine, x.theirs]), [["teams", 1, 3], ["seat", 3, 1]].map(([id, a, b]) => [id, a, id === "teams" ? w.games[0].at[me(w, "cy")] : b]));
});

test("it isn't over for you till it is: behind, waiting on somebody, or put away further on than you've seen", () => {
  const on = [
    game("behind", "s51", ["bo", "ann"], { ended: false, through: 9 }),
    game("open", "s51", ["ann", "bo"], { ended: true, through: 9, waiting: ["Cy"] }),
    game("away", "s51", ["cy", "ann"], { ended: true, through: 9, further: true }),
  ];
  const w = wonFrom([...on, game("done", "s50", ["ann", "bo"])], people);
  assert.deepEqual(w.games.map((g) => g.id), ["done"]);
  assert.deepEqual(w.on.map((g) => g.id).sort(), ["away", "behind", "open"]);
  assert.ok(w.on.every((g) => !g.ended && !g.twice && !g.how), "nothing of an end about any of them");
  const level = wonFrom([game("behind", "s51", ["bo=ann", "cy"], { ended: false, through: 9 })], people);
  assert.equal(level.on[0].how, undefined, "nor what they'd be level on");
  assert.equal(W.onWords(level, level.on, me(level)), "After Episode 9, you and Bo share the lead in behind");
  assert.equal(W.onWords(w, w.on, me(w)), "After Episode 9, you’re ahead in 1 of 3 games");
  // Whoever's level on it is said as the others are: the same words for a season that isn't over for anybody.
  const live = wonFrom([game("behind", "s51", ["bo", "ann"], { ended: false, through: 9 })], people);
  assert.equal(W.onWords(live, live.on, me(live)), "After Episode 9, Bo’s ahead in behind");
  assert.deepEqual(W.headOf(live, me(live)), { top: [], head: "Nobody’s won one yet", line: null }, "its one season says who's ahead, in its own row");
  const two = wonFrom([game("x", "s51", ["bo", "ann"], { ended: false, through: 9 }), game("y", "t4", ["bo", "ann"], { ended: false, through: 3 })], people);
  assert.equal(W.headOf(two, me(two)).line, "Bo’s ahead in both so far.");
  const three = wonFrom(["a", "b", "c"].map((k) => game(k, "s51", ["bo", "ann"], { ended: false, through: 12 })), people);
  assert.equal(W.onWords(three, three.on, me(three)), "After Episode 12, Bo’s ahead in all 3 games");
  assert.deepEqual(leadingIn(live).map((r) => [r.name, r.won]), [["Bo", 1], ["Ann", 0]]);
  // Put away where you'd got to is over where it stood.
  assert.deepEqual(wonFrom([game("away", "s51", ["cy", "ann"], { ended: true, through: 9 })], people).games.map((g) => g.id), ["away"]);
});

test("nothing counted yet, somebody alone in it, or a week's game still on: not on the page", () => {
  const w = wonFrom([game("new", "s51", ["ann=bo"], { ended: false, through: 0 }), game("later", "s51", ["ann", "bo"], { ended: false, from: 5, through: 4 }), game("alone", "s51", ["ann"]), week("w9", 9, ["ann", "bo"], { ended: false })], people);
  assert.deepEqual([w.games, w.runs, w.on], [[], [], []]);
  assert.deepEqual(W.headOf(w, -1), { top: [], head: "Nobody’s won one yet", line: null });
});

test("what the page says: all of them, level, the only one, you not in any", () => {
  const all = wonFrom([game("a", "s51", ["ann", "bo", "cy"]), game("b", "s50", ["ann", "bo"]), game("c", "s49", ["ann", "cy"])], people);
  assert.equal(W.headOf(all, me(all)).head, "You’ve won all 3 games");
  assert.deepEqual(W.headOf(all, me(all, "bo")), { top: [me(all)], head: "Ann has won all 3 games", line: "You’ve won none." });
  assert.equal(W.doorLine(all, me(all, "bo")), "Ann has won all 3 games");
  const level = wonFrom([game("a", "s51", ["ann", "bo"]), game("b", "s50", ["bo", "ann"])], people);
  assert.deepEqual(W.headOf(level, me(level)), { top: [me(level), me(level, "bo")], head: "You’re level", line: "1 each, of 2 games." });
  assert.equal(W.doorOf(level, me(level)), "You and Bo, 1 each of 2");
  const one = wonFrom([game("Couch Cup", "s51", ["bo", "ann"])], people);
  assert.deepEqual(W.headOf(one, me(one)), { top: [me(one, "bo")], head: "Bo won Couch Cup", line: "It’s the only one finished." });
  assert.equal(W.doorOf(one, me(one)), "Bo");
  const most = wonFrom([game("a", "s51", ["bo", "ann", "cy"]), game("b", "s50", ["bo", "ann"]), game("c", "s49", ["ann", "cy"])], people);
  assert.equal(W.doorLine(most, me(most)), "Bo has won the most, 2 of 3");
  assert.equal(W.headOf(most, -1).line, "2 of 3 games. You haven’t finished one.");
});

test("won again, and how: each as the engine says it, after who won", () => {
  const w = wonFrom([game("c51", "s51", ["bo", "ann"], { name: "Couch Cup" }), game("c50", "s50", ["bo", "ann"], { name: "Couch Cup" }), game("p", "t4", ["ann=bo"], { name: "Pool" }), game("l", "s49", ["ann", "bo"], { name: "Lives" })], people, { how: { c51: "won by 6 points", l: "won · last one standing" } });
  const said = (id) => W.wonLine(w, w.games.find((g) => g.id === id), me(w));
  assert.equal(said("c51"), "Bo won again by 6 points");
  assert.equal(said("p"), "You and Bo shared it, level on 100 points");
  assert.equal(said("l"), "You won, last one standing");
  assert.equal(W.howLine(w.games.find((g) => g.id === "c51")), "Couch Cup by 6 points");
});

test("how it was won, from the engine's own words, never saying won twice", () => {
  const { endHowOf } = jiti("../src/lib/game/modules.ts");
  const by = (x) => W.byWords(endHowOf(x));
  const seats = (...v) => v.map((value, i) => ({ place: i + 1, value }));
  assert.equal(by({ lead: "points-race", seats: seats(41, 35), unit: "points" }), "by 6 points");
  assert.equal(by({ lead: "race", raceTo: 50, seats: seats(51, 44) }), "reached 50 first");
  assert.equal(by({ lead: "streak", seats: seats(13, 9) }), "with 13 right in a row");
  assert.equal(by({ lead: "still-in", cut: true, seats: seats(1, 0) }), "last one standing");
  assert.equal(by({ lead: "head-to-head", final: "the final", seats: seats(9, 7) }), "in the final");
  assert.equal(by({ lead: "points-race", seats: [{ place: 1, value: 9 }, { place: 1, value: 9 }] }), null);
  assert.deepEqual([W.sayHow("Riley won", "by 6 points"), W.sayHow("You won", "last one standing"), W.sayHow("All 4 tied", null)], ["Riley won by 6 points", "You won, last one standing", "All 4 tied"]);
});

test("newest first by the day each ended, not by its show's name or number", () => {
  const w = wonFrom([game("a", "s51", ["ann", "bo"]), game("b", "s50", ["ann", "bo"]), game("t", "t4", ["bo", "ann"])], people, { day: { a: "2026-12-17T01:00:00.000Z", b: "2026-05-21T01:00:00.000Z", t: "2026-12-20T01:00:00.000Z" } });
  assert.deepEqual([w.games.map((g) => g.id), w.bands.map((b) => b.name)], [["t", "a", "b"], ["Traitors 4", "Survivor 51", "Survivor 50"]]);
  // An old season played now ended when it was played, not when it aired.
  const old = wonFrom([game("a", "s51", ["ann", "bo"]), game("b", "s49", ["ann", "bo"])], people, { day: { a: "2026-12-17T01:00:00.000Z", b: "2025-12-18T01:00:00.000Z" }, madeAt: Date.parse("2026-12-19T00:00:00Z") });
  assert.equal(old.games.find((g) => g.id === "b").ended, "2026-12-19T00:00:00.000Z");
});

test("you, and you against somebody", () => {
  const w = wonFrom([game("a", "s51", ["bo", "ann", "cy"]), game("b", "s50", ["ann", "bo", "cy"]), game("c", "s49", ["bo", "cy", "ann"]), game("d", "t4", ["ann=bo", "cy"])], people);
  const s = winsIn(w);
  assert.deepEqual(W.yoursOf(s, me(w)), { head: "You’ve won 2 of 4", line: "You usually finish 1st." });
  assert.deepEqual(W.yoursOf(s, me(w, "cy")), { head: "You’ve won none of 4", line: "You usually finish 3rd." });
  assert.deepEqual(W.yoursOf(s, -1), { head: "No games won yet", line: null });
  const b = betweenIn(w, me(w), me(w, "bo"));
  assert.deepEqual([b.you, b.them, b.level, b.games.map((x) => x.g.id)], [1, 2, 1, ["a", "b", "c", "d"]]);
  assert.deepEqual(W.beatWords("Bo", b), { head: "Bo’s beaten you twice", line: "You’ve beaten Bo once, in 4 games together." });
  assert.deepEqual(W.beatWords("Di", betweenIn(w, me(w), 99)), { head: "No game together yet", line: null });
  // "Usually" is one place more than any other, in half of three games or more; two are both said, and all of them won say it themselves.
  const finish = (...places) => W.finishWords(winsIn(wonFrom(places.map((p, k) => game(`g${k}`, "s51", ["bo", "cy", "di"].toSpliced(p - 1, 0, "ann"))), people)).rows.find((r) => r.id === "ann"));
  assert.deepEqual([finish(1, 3, 2, 3), finish(1, 1, 2, 2), finish(1, 2, 3), finish(2), finish(1, 2), finish(3, 3), finish(1, 1, 1)], ["You usually finish 3rd.", "You finish about 2nd on average (1.5).", "You finish about 2nd on average (2.0).", "You came 2nd.", "You came 1st and 2nd.", "You came 3rd both times.", null]);
  // Only weeks between you: how many each has won.
  const only = wonFrom([week("w1", 1, ["ann", "bo"]), week("w2", 2, ["bo", "ann"]), week("w3", 3, ["bo", "ann"])], people);
  const k = betweenIn(only, me(only), me(only, "bo"));
  assert.deepEqual([k.games.length, k.weeks.map((x) => [x.you, x.them])], [0, [[1, 2]]]);
  assert.deepEqual(W.beatWords("Bo", k), { head: "Bo’s won more than you", line: null });
});

test("a season's own page is its part of the same read", () => {
  const w = wonFrom([game("a", "s51", ["bo", "ann"]), game("b", "s51", ["ann", "bo"]), week("w1", 1, ["ann", "bo"]), game("c", "s50", ["ann", "bo"])], people);
  const s51 = seasonIn(w, "s51");
  assert.deepEqual([s51.games.map((g) => g.id), s51.runs.length, s51.bands.map((b) => b.name)], [["a", "b"], 1, ["Survivor 51"]]);
  assert.equal(W.seasonWords(s51, me(w)), "You and Bo won one each");
  assert.equal(W.seasonWords(seasonIn(w, "s50"), me(w)), "You won c");
  assert.equal(W.cameWords(w.games.find((g) => g.id === "a"), me(w)), "You came 2nd of 2");
});

test("a sport's teams, matchups and weeks are one year of its league, its one-game picks a row", () => {
  const nfl = (seasonName, over = {}) => ({ seasonNumber: null, seasonName, episodeCount: 17, premiereDate: "2026-09-10", sportsLeague: "football/nfl", show: { name: seasonName, artUrl: null, backdropUrl: null, terms: { episode: "Game" } }, ...over });
  const heads = { lg: nfl("NFL 2026", { sportsSlate: true, show: { name: "NFL 2026", artUrl: null, backdropUrl: null, terms: { episode: "Week" } } }), eagles: nfl("Eagles, 2026 season"), one: nfl("Chiefs at Rams, Jan 3", { episodeCount: 1, premiereDate: "2027-01-03" }) };
  const g = (id, seasonId, order, over) => ({ ...game(id, "s51", order), seasonId, part: ["week", "weeks"], label: heads[seasonId].seasonName, ...over });
  const w = wonFrom(
    [
      g("league", "lg", ["ann", "bo", "cy"], { name: "Sunday League", through: 17, label: "NFL 2026" }),
      g("birds", "eagles", ["bo", "ann"], { name: "Birds", through: 17, label: "Every Eagles game" }),
      g("pick", "eagles", ["ann", "bo"], { name: "Pick'em · Cowboys at Eagles, Week 12", from: 12, through: 12, span: { from: 12, to: 12, name: "Game 12" }, label: "Cowboys at Eagles", when: "Week 12" }),
      g("last", "one", ["bo", "ann"], { name: "Pick'em · Chiefs at Rams, Week 17", from: 1, through: 1, label: "Chiefs at Rams, Jan 3" }),
    ],
    people,
    { header: (x) => ({ seasonId: x.seasonId, ...heads[x.seasonId] }) }
  );
  assert.deepEqual(w.bands.map((b) => [b.name, b.league]), [["NFL 2026", "football/nfl"]], "a game in January is the year's before");
  assert.deepEqual(w.games.map((x) => [x.name, x.on ?? null, x.through]), [["Sunday League", null, "Week 17"], ["Birds", "Every Eagles game", "Game 17"]]);
  assert.deepEqual(w.runs.map((r) => [r.name, r.part, r.games.map((x) => x.when)]), [["Pick'em", ["game", "games"], ["Chiefs at Rams, Jan 3", "Cowboys at Eagles"]]]);
  assert.deepEqual(won(w), { ann: 1, bo: 1, cy: 0 });
});

test("the year a sport's season is known by", () => {
  assert.equal(seasonYear("football/nfl", "NFL 2026", "2026-09-10"), 2026);
  assert.equal(seasonYear("basketball/nba", "Celtics, 2026–27 season", "2026-10-20"), 2026);
  assert.equal(seasonYear("hockey/nhl", "Bruins at Rangers, Mar 2", "2027-03-02"), 2026);
  assert.equal(seasonYear("baseball/mlb", "Yankees at Red Sox, Apr 9", "2027-04-09"), 2027);
  assert.equal(seasonYear("basketball/wnba", "Aces at Sky, May 20", "2027-05-20"), 2027);
  assert.equal(seasonYear("golf/pga", null, null), null);
});
