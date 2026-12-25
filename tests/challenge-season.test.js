// A season of The Challenge read off its two wikis (src/lib/game/sources/wiki-challenge.js, challenge-season.js; docs/SURVEY-challenge.md), on a season
// that never happened: six people in two teams, five weeks (the second shown over two episodes) and a finale.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const Wiki = require("../src/lib/game/sources/wiki-challenge.js");
const Season = require("../src/lib/game/sources/challenge-season.js");

const page = (text) => ({ parse: { title: "The Challenge: Moat", text } });
const team = (name, rows) => `<table><caption>${name} team</caption><tr><th>Player</th><th>Original season</th><th>Finish</th></tr>${rows.map(([n, f]) => `<tr><td>${n}</td><td>The Real Moat</td><td>${f}</td></tr>`).join("")}</table>`;
const CAST = `<table><tr><td>${team("Red", [["Ann Moat", "Winner"], ['Ben "Tower" Keep', "Runner-up"], ["Cal Gate", "Episode 3"]])}</td><td>${team("Blue", [["Dee Hall", "Episode 3[a]"], ["Eli Spire", "Episode 1"], ["Fay Weir", "Runner-up"]])}</td></tr></table>`;
const COLOUR = { won: "deepskyblue", safe: "", elim: "yellow", out: "salmon", quit: "#f4a460", first: "lime", lost: "orange", saved: "tan" };
const cell = ([word, k]) => `<td${COLOUR[k] ? ` style="background:${COLOUR[k]}"` : ""}>${word}</td>`;
const chart = (labels, rows) =>
  `<table><tr><th rowspan="2">Contestants</th><th colspan="${labels.length}">Episodes</th></tr><tr>${labels.map((l) => `<th>${l}</th>`).join("")}</tr>${rows.map(([who, ...cells]) => `<tr><td>${who}</td>${cells.map(cell).join("")}</tr>`).join("")}</table>`;
const LEGEND = {
  won: "The contestant won the daily challenge and was safe from the Keep",
  elim: "The contestant won in the Arena",
  out: "The contestant lost in the Arena and was eliminated",
  quit: "The contestant withdrew from the competition due to injury",
  first: "The contestant won the final challenge",
  lost: "The contestant did not win the final challenge",
  saved: "The contestant was nominated for the Arena, but did not have to compete",
};
const legend = (swatch) => `<dl>${Object.entries(LEGEND).map(([k, t]) => `<dd>${swatch(COLOUR[k])} ${t}</dd>`).join("")}</dl>`;
const S = ["SAFE", "safe"], W = ["WIN", "won"], E = ["ELIM", "elim"], O = ["OUT", "out"], N = ["", "out"];
const ROWS = [
  ["Ann", W, W, S, S, S, ["WINNER", "first"]],
  ["Tower", W, W, E, S, S, ["SECOND", "lost"]],
  ["Cal", W, W, O, N, N, N],
  ["Dee", S, S, ["MED", "quit"], N, N, N],
  ["Fay", E, ["NOM", "saved"], S, S, S, ["SECOND", "lost"]],
  ["Eli", O, N, N, N, N, N],
];
const GUIDE = `<table><tr><th colspan="2">Episode</th><th rowspan="2">Winners</th><th colspan="2">Arena outcome</th></tr><tr><th>#</th><th>Challenge</th><th>Winner</th><th>Eliminated</th></tr><tr><td>1</td><td>Moat Swim</td><td>Red</td><td>Fay</td><td>Eli</td></tr><tr><td>3</td><td>Rope</td><td>Red</td><td>Tower</td><td>Cal</td></tr></table>`;
const wikipedia = page(CAST + GUIDE + chart(["1", "2/3", "3", "4", "5", "Finale"], ROWS) + legend((c) => `<span class="legend-color" style="border:1px; background-color:${c}; color:black;">&#160;</span>`));
const fan = page(chart(["1", "2/3", "3", "4", "5", "Finale"], ROWS).replace(/style="background:([^"]+)"/g, 'bgcolor="$1"') + legend((c) => `<span style="background-color:${c};">&#160;&#160;</span>`));

test("a cell is what its colour's own sentence says, whatever its word", () => {
  const m = (s) => Wiki.meaning(s);
  assert.deepEqual(m("The contestant won in the Ruins"), { elim: "won", named: true });
  assert.deepEqual(m("The contestant lost the Gulag and was eliminated."), { elim: "lost", left: "out", named: true });
  assert.deepEqual(m("The contestant's team won the challenge and was safe from the Gulag"), { daily: true, safe: true });
  assert.equal(m("The contestant won the challenge and an advantage in the Final Challenge").end, undefined);
  assert.deepEqual(m("The contestant did not win the final challenge"), { end: "lost" });
  assert.deepEqual(m("The contestant's team won the competition"), { end: "won" });
  assert.deepEqual(m("The contestant won the Gulag by default after their opponent was disqualified."), { elim: "won", named: true });
  assert.deepEqual(m("The contestant was nominated for the Arena, but did not have to compete"), { named: true, safe: true });
  assert.deepEqual(m("The contestant was nominated but not selected to go into the Inferno"), { named: true, safe: true });
  assert.equal(m("The contestant withdrew from the competition").left, "quit");
  assert.equal(m("The contestant was removed from the competition due to injury").left, "medical");
  assert.equal(m("The contestant was eliminated but was saved by the Life Saver").left, undefined);
  assert.equal(m("The contestant was eliminated at the challenge").left, "daily");
  const partner = m("A contestant withdrew from the competition, but one partner later received a replacement teammate");
  assert.equal(partner.one, true);
});

test("both pages' charts, coloured two ways, read the same", () => {
  const [a, b] = [Wiki.chartOf(wikipedia), Wiki.chartOf(fan)];
  assert.deepEqual(a.columns.map((c) => [c.label, c.from, c.to, c.finale]), [["1", 1, 1, false], ["2/3", 2, 3, false], ["3", 3, 3, false], ["4", 4, 4, false], ["5", 5, 5, false], ["Finale", null, null, true]]);
  const r = Wiki.agree(a, b);
  assert.equal(r.differ.length, 0);
  assert.ok(r.cells > 60);
});

test("the cast has its two teams, and what the charts call them", () => {
  const read = Season.factsOf({ wikipedia, "fan-wiki": fan });
  const cast = Season.libraryCast(read, new Map([["ann moat", "Woman"]]));
  assert.deepEqual(cast.map((c) => [c.name, c.goesBy, c.startingGroup]), [
    ["Ann Moat", "", "Red"],
    ["Ben Keep", "Tower", "Red"],
    ["Cal Gate", "", "Red"],
    ["Dee Hall", "", "Blue"],
    ["Eli Spire", "", "Blue"],
    ["Fay Weir", "", "Blue"],
  ]);
  assert.equal(cast[0].properties.gender, "Woman");
  assert.deepEqual(cast[1].properties, {});
});

test("what happened is by person and episode, held against the cast table and the guide", () => {
  const pages = { wikipedia, "fan-wiki": fan };
  const read = Season.factsOf(pages);
  assert.deepEqual(read.odd, []);
  assert.equal(read.how.split, 0);
  assert.equal(read.how.lone, 0);
  const of = (name, key) => read.facts.filter((f) => f.name === name && f.key === key).map((f) => [f.n, f.value]);
  assert.deepEqual(of("Eli Spire", "left"), [[1, "out"]]);
  assert.deepEqual(of("Dee Hall", "left"), [[3, "medical"]]);
  // A week over two episodes: its daily is in the first, and who was named for it in the second.
  assert.deepEqual(of("Ann Moat", "daily"), [[1, true], [2, true]]);
  assert.deepEqual(of("Fay Weir", "named"), [[1, true], [3, true]]);
  assert.deepEqual(of("Ann Moat", "end"), [[null, "won"]]);
  const g = Season.againstGuide(pages, read);
  assert.deepEqual([g.same, g.differ], [4, []]);
});

test("everybody in the order they went, whoever won last", () => {
  assert.deepEqual(Season.outOrder(Season.factsOf({ wikipedia, "fan-wiki": fan })), ["Eli Spire", "Dee Hall", "Cal Gate", "Fay Weir", "Ben Keep", "Ann Moat"]);
});

test("an exit the cast table puts in another episode is said, and so is a name nobody in the cast has", () => {
  const off = page(wikipedia.parse.text.replace("<td>Episode 1</td>", "<td>Episode 2</td>").replace("<td>Fay</td>", "<td>Gus</td>"));
  const { odd } = Season.factsOf({ wikipedia: off, "fan-wiki": null });
  assert.ok(odd.some((x) => /another episode/.test(x.what)));
});

test("a season's address is asked of either wiki", () => {
  assert.match(Wiki.urlOf("wikipedia", "34"), /en\.wikipedia\.org.*War%20of%20the%20Worlds%202/);
  assert.match(Wiki.urlOf("fan-wiki", "USA2"), /thechallenge\.fandom\.com.*USA%202/);
  assert.equal(Wiki.urlOf("wikipedia", "99"), null);
});

test("what happened is poured into the season's own questions, by the listing's numbers", () => {
  const Rules = require("../src/lib/game/sources/challenge-rules.js");
  const { compileRulebook } = require("../src/lib/game/formats/rulebook-compile.js");
  const { blocksProblems } = require("../src/lib/game/formats/rulebook-schema.js");
  const read = Season.factsOf({ wikipedia, "fan-wiki": fan });
  const names = new Map(read.cast.map((c) => [c.name, Season.fullOf(c.name)]));
  const days = Season.daysOf({ wikipedia, "fan-wiki": fan }, read.cast);
  for (const x of [...read.facts, ...read.cells, ...read.cast]) x.name = names.get(x.name);
  read.days = days;
  // The listing has a launch special first, and a reunion last.
  const nights = { to: new Map([1, 2, 3, 4, 5, 6].map((n) => [n, n + 1])), nights: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ n, kind: n === 1 ? "recap" : n === 8 ? "reunion" : "played" })) };
  const blocks = Rules.rulesFor("15", { size: 6, teams: ["Blue", "Red"] });
  assert.deepEqual(blocksProblems(blocks), []);
  assert.match(blocks.premise, /Two teams, Blue and Red, compete/);
  const { data = null, ...rest } = compileRulebook(blocks, { id: "t", name: "t" });
  const checklist = (data ?? rest.format ?? rest).research.checklist;
  const people = [...names.values()];
  const at = (n) => Rules.answersFor("15", read, nights, n, { people, checklist }, blocks).people;
  assert.deepEqual(at(1)["Ann Moat"], {});
  assert.deepEqual([at(2)["Eli Spire"].leftTheGame, at(2)["Eli Spire"].exitMethod], ["yes", "Lost The Gauntlet"]);
  assert.deepEqual([at(2)["Ann Moat"].dailyChallengeGroupWon, at(2)["Ann Moat"].dailyChallengeWon, at(2)["Fay Weir"].eliminationWon, at(2)["Fay Weir"].nominationPicked], ["yes", "no", "yes", "yes"]);
  assert.equal(at(4)["Dee Hall"].exitMethod, "Medically removed");
  // A week the guide has nobody's day in is not known, and never that nobody won it.
  assert.equal("dailyChallengeGroupWon" in at(5)["Ann Moat"], false);
  assert.deepEqual([at(7)["Ann Moat"].exitMethod, at(7)["Fay Weir"].exitMethod], ["Winner", "Finalist"]);
  for (const k of Object.keys(Rules.SEASONS)) assert.deepEqual(blocksProblems(Rules.rulesFor(k, { size: 24 })), [], k);
});

test("a team's day is everybody's on it that week, though the chart marks only the three it chose", () => {
  const cast = [["Ann Moat", "Red"], ["Ben Keep", "Red"], ["Cal Gate", "Blue"], ["Dee Hall", "Blue"]].map(([name, side]) => ({ name, side }));
  // Ann changes sides after the second.
  cast[0].weeks = [{ from: 1, to: 2, side: "Red" }, { from: 3, to: 3, side: "Blue" }];
  const guide = (rows) => page(`<table><tr><th colspan="2">Episode</th><th colspan="2">Winners</th><th>Arena outcome</th></tr><tr><th>#</th><th>Challenge</th><th>Team</th><th>Tribunal</th><th>Eliminated</th></tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`);
  const theirs = [["1", "Moat Swim", "Team Red", "Ben", "Eli"], ["1", "Moat Swim", "Team Red", "Ben", "Fay"], ["2", "Rope", "Team Blue", "Cal", ""], ["3", "Hoist", "Team Blue", "Dee", ""], ["4", "Final Challenge", "Team Red", "", ""]];
  const days = Season.daysOf({ wikipedia: guide(theirs), "fan-wiki": guide(theirs.map((r) => (r[1] === "Rope" ? ["2", "Rope", "Team Red", "Ben", ""] : r))) }, cast);
  // Said once each, the final left to itself; and the two pages differ on the second.
  assert.deepEqual(days.map((d) => [d.from, d.side, d.how]), [[1, "Red", "agreed"], [2, "Blue", "split"], [3, "Blue", "agreed"]]);
  assert.deepEqual([1, 3].map((n) => cast.filter((c) => Season.sideIn(c, n) === days.find((d) => d.from === n).side).map((c) => c.name)), [["Ann Moat", "Ben Keep"], ["Ann Moat", "Cal Gate", "Dee Hall"]]);
  // A column a team, where that's how a page has them.
  const teams = Wiki.teamsOf(page(`<table><tr><th>Round</th><th>Red Team</th><th>Blue Team</th></tr>${[["1", "Ann", "Cal"], ["2", "Ben", "Dee"], ["3", "Eli", "Fay"]].map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`));
  assert.deepEqual([...teams], [["Ann", "Red Team"], ["Cal", "Blue Team"], ["Ben", "Red Team"], ["Dee", "Blue Team"], ["Eli", "Red Team"], ["Fay", "Blue Team"]]);
});

test("the first seasons are missions between two teams: whose each was, the day's best, somebody gone and somebody in for them", () => {
  const Rules = require("../src/lib/game/sources/challenge-rules.js");
  const { blocksProblems } = require("../src/lib/game/formats/rulebook-schema.js");
  const roster = (side, names) => `<table><caption>${side} team</caption><tr><th>Player</th><th>Original season</th></tr>${names.map((n) => `<tr><td>${n}</td><td>Moat One</td></tr>`).join("")}</table>`;
  const guide = (rows) => `<table><tr><th colspan="2">Episodes</th><th colspan="2">Mission outcome</th><th rowspan="2">Mission MVP</th></tr><tr><th>#</th><th>Challenge</th><th>Winners</th><th>Losers</th></tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
  const eps = `<table><tr><th>No. in season</th><th>Title</th><th>Original air date</th></tr>${["One", "Two", "Three", "The End"].map((t, i) => `<tr><td>${i + 1}</td><td>"${t}"</td><td>January ${i + 1}, 2001</td></tr>`).join("")}</table>`;
  const finish = (kind, rows) => `<table><caption>${kind} contestants</caption><tr><th colspan="2">Contestant</th><th>Finish</th></tr>${rows.map(([n, f]) => `<tr><td></td><td>${n}</td><td>${f}</td></tr>`).join("")}</table>`;
  const wikipedia = page(roster("Red", ["Ann Moat", 'Benjamin "Ben" Keep']) + roster("Blue", ["Cal Gate", "Dee Hall", "Eli Spire"]) + eps + guide([["1", "Moat Swim", "Red", "Blue", "Ann"], ["2", "Rope", "Blue", "Red", "—"], ["3", "Hoist", "Blue", "Red", "Eli"], ["4", "The End", "Red", "Blue", "—"]]) + guide([["1", "Coin", "Blue", "Red", ""]]));
  const fan = page(finish("Male", [["Ben Keep<br>Moat One", "Winners<br>in The End"], ["Cal Gate<br>Moat One", "Disqualified<br>in Two"], ["Eli Spire<br>Moat One<br>Replacement", "Runners-up<br>in The End"]]) + finish("Female", [["Ann Moat<br>Moat One", "Winners<br>in The End"], ["Dee Hall<br>Moat One", "Runners-up<br>in The End"]]));
  const read = Season.missionsOf({ wikipedia, "fan-wiki": fan });
  assert.deepEqual(read.odd, []);
  assert.deepEqual(read.cast.map((c) => [c.name, c.side, c.gender, c.since ?? 1, c.until ?? null]), [["Ann Moat", "Red", "Woman", 1, null], ['Benjamin "Ben" Keep', "Red", "Man", 1, null], ["Cal Gate", "Blue", "Man", 1, 2], ["Dee Hall", "Blue", "Woman", 1, null], ["Eli Spire", "Blue", "Man", 3, null]]);
  // The side bets under the missions aren't missions, and the last one is the final.
  assert.deepEqual(read.days.map((d) => [d.from, d.side, d.mvp ?? null]), [[1, "Red", "Ann Moat"], [2, "Blue", null], [3, "Blue", "Eli Spire"]]);
  const mine = { ...read, cast: read.cast.map((c) => ({ ...c, name: Season.fullOf(c.name) })), facts: read.facts.map((f) => ({ ...f, name: Season.fullOf(f.name) })), cells: read.cells.map((c) => ({ ...c, name: Season.fullOf(c.name) })) };
  const blocks = Rules.rulesFor("4", { size: 5, teams: ["Blue", "Red"] });
  assert.deepEqual(blocksProblems(blocks), []);
  assert.match(blocks.premise, /Nobody is voted out/);
  const nights = { to: new Map([1, 2, 3, 4].map((n) => [n, n])), nights: [1, 2, 3, 4].map((n) => ({ n, kind: "played" })) };
  const checklist = ["dailyChallengeWon", "dailyChallengeGroupWon", "missionMvp", "leftTheGame", "exitMethod"].map((key) => ({ key }));
  const at = (n) => Rules.answersFor("4", mine, nights, n, { people: mine.cast.map((c) => c.name), checklist }, blocks).people;
  assert.deepEqual([at(1)["Ann Moat"].dailyChallengeGroupWon, at(1)["Ann Moat"].missionMvp, at(1)["Dee Hall"].dailyChallengeGroupWon], ["yes", "yes", "no"]);
  assert.equal(at(2)["Eli Spire"].dailyChallengeGroupWon, "no", "not there yet");
  assert.deepEqual([at(2)["Cal Gate"].leftTheGame, at(2)["Cal Gate"].exitMethod], ["yes", "Disqualified"]);
  assert.deepEqual(["Ann Moat", "Dee Hall"].map((n) => at(4)[n].exitMethod), ["Winner", "Finalist"]);
});

test("somebody chosen for the day's three isn't at risk, and somebody the three put up is", () => {
  const m = (s) => Wiki.meaning(s);
  assert.equal(m("The contestant did not win the challenge but was selected for the Tribunal.").named, undefined);
  assert.equal(m("The contestant placed in the top three for the challenge and was part of the Authority").named, undefined);
  assert.equal(m("The contestant won the challenge, but was not part of the Troika or nominated for the Inquisition").named, undefined);
  assert.equal(m("The contestant was nominated by the Troika for the Inquisition, but was not selected for the Ring").named, true);
});

test("a week under the finale's own head is the episode after the last, and an elimination is won the night somebody lost it", () => {
  // The fifth week stands under "Finale" beside the final itself.
  const two = page(CAST + GUIDE + chart(["1", "2/3", "3", "4", "Finale", "Finale"], ROWS) + legend((c) => `<span style="background-color:${c}">&#160;</span>`));
  assert.deepEqual(Wiki.chartOf(two).columns.map((c) => [c.label, c.from, c.finale]).slice(-2), [["5", 5, false], ["Finale", null, true]]);
  // A season's own sentence says what it means there and nowhere else.
  const means = [[/withdrew/i, { elim: "lost", named: true, left: "out" }]];
  assert.deepEqual(Wiki.chartOf(two, means).rows.find((r) => r.who === "Dee").at[2].is, means[0][1]);
  // Weeks over two episodes: the one who lost went in the first of them, so that's when the other won.
  const rows = [["Ann", E, S, S, S, S, ["WINNER", "first"]], ["Tower", S, S, S, S, S, ["SECOND", "lost"]], ["Cal", S, S, O, N, N, N], ["Dee", S, S, ["MED", "quit"], N, N, N], ["Fay", S, S, S, S, S, ["SECOND", "lost"]], ["Eli", O, N, N, N, N, N]];
  const read = Season.factsOf({ wikipedia: page(CAST + chart(["1/2", "3", "3", "4", "5", "Finale"], rows) + legend((c) => `<span style="background-color:${c}">&#160;</span>`)) });
  assert.deepEqual(read.facts.filter((f) => ["Ann Moat", "Eli Spire"].includes(f.name) && f.label === "1/2").map((f) => [f.key, f.n]).sort(), [["elim", 1], ["elim", 1], ["left", 1], ["named", 1], ["named", 1]]);
});

test("who's with whom: as they began, and week by week where a page charts it", () => {
  const picks = page(`<table><tr><th>Pick #</th><th>Prospect</th><th>Veteran</th><th>Team</th></tr>${[["1", "Ann Moat", "Cal Gate"], ["2", "Ben Keep", "Dee Hall"], ["3", "Eli Spire", "Fay Weir"], ["4", "Gus Tor", "Hal Dun"]].map((r) => `<tr>${[...r, "x"].map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`);
  assert.deepEqual(Wiki.pairsOf(picks)[0], ["Ann Moat", "Cal Gate"]);
  const weeks = [["Ann", "Cal", "Dee"], ["Ben", "Dee", "Cal"], ["Cal", "Ann", "Ben"], ["Dee", "Ben", "Ann"], ["Eli", "Fay", "Fay"], ["Fay", "Eli", "Eli"], ["Gus", "Hal", "Hal"], ["Hal", "Gus", "Gus"]];
  const by = page(`<table><tr><th rowspan="2">Contestants</th><th colspan="5">Episodes</th></tr><tr>${[1, 2, 3, 4, 5].map((n) => `<th>${n}</th>`).join("")}</tr>${weeks.map(([who, a, b]) => `<tr><td>${who}</td>${[a, a, b, b, b].map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</table>`);
  assert.deepEqual(Wiki.partnersOf(by, 2).map((p) => p.join("+")), ["Ann+Cal", "Ben+Dee", "Eli+Fay", "Gus+Hal"]);
  assert.deepEqual(Wiki.partnersOf(by, 3).map((p) => p.join("+")), ["Ann+Dee", "Ben+Cal", "Eli+Fay", "Gus+Hal"]);
});

test("a season that changes shape is answered by what they stand in that week, and says who's with whom where a stage begins", () => {
  const Rules = require("../src/lib/game/sources/challenge-rules.js");
  const { blocksProblems } = require("../src/lib/game/formats/rulebook-schema.js");
  const { groupsAt } = require("../src/lib/game/formats/rulebook-compile.js");
  const { standing } = require("../scripts/challenge-season.js");
  const S = Rules.SEASONS["40"];
  const nights = { to: new Map(Array.from({ length: 19 }, (_, i) => [i + 1, i + 1])), nights: Array.from({ length: 19 }, (_, i) => ({ n: i + 1, was: i + 1, kind: "played" })) };
  const blocks = Rules.rulesFor("40", { size: 4 });
  const starts = Rules.startsOf("40", nights);
  assert.deepEqual([blocksProblems(blocks), starts], [[], { onTheirOwn: 10 }]);
  // Nothing in the rules says when it comes, and the season's own starts do.
  assert.deepEqual(blocks.season.phases.map((p) => p.starts.type), ["episode", "announced"]);
  assert.deepEqual([groupsAt(blocks, starts, 9)?.type, groupsAt(blocks, starts, 10)], ["sides", null]);
  const cast = [["Ann", "Era I"], ["Ben", "Era I"], ["Cal", "Era II"], ["Dee", "Era II"]].map(([name, side]) => ({ name, side }));
  const daily = (name, n) => ({ name, key: "daily", value: true, from: n, to: n, n, finale: false });
  const read = { cast, cells: cast.flatMap((c) => [1, 5, 10].map((n) => ({ name: c.name, from: n, to: n, finale: false }))), facts: [daily("Ann", 1), daily("Cal", 1), daily("Ann", 5), daily("Dee", 10)], days: [{ from: 1, side: "Era I", people: [], how: "agreed" }, { from: 5, side: "Era I", people: [], how: "agreed" }] };
  const checklist = ["dailyChallengeWon", "dailyChallengeGroupWon", "leftTheGame"].map((key) => ({ key }));
  const won = (n) => Object.fromEntries(Object.entries(Rules.answersFor("40", read, nights, n, { people: cast.map((c) => c.name), checklist }, blocks).people).map(([k, v]) => [k, `${v.dailyChallengeWon}/${v.dailyChallengeGroupWon}`]));
  // Inside each team at first; then a team's day is everybody's on it, though the chart marks one; then each on their own.
  assert.deepEqual(won(1), { Ann: "yes/no", Ben: "no/no", Cal: "yes/no", Dee: "no/no" });
  assert.deepEqual(won(5), { Ann: "no/yes", Ben: "no/yes", Cal: "no/no", Dee: "no/no" });
  assert.deepEqual(won(10), { Ann: "no/no", Ben: "no/no", Cal: "no/no", Dee: "yes/no" });
  const at = (n, s = S, more = {}) => standing(s, n, { nights, cast, pairs: () => [["Ann", "Cal"], ["Ben", "Dee"]], still: ["Ann", "Cal", "Dee"], fresh: [], ...more });
  assert.equal(at(9), null);
  assert.deepEqual([at(10).playedAs, at(10).groups, at(10).alone, at(10).changes.map((c) => [c.kind, c.from])], ["individuals", [], ["Ann", "Cal", "Dee"], [["split-into-individuals", 10]]]);
  // Pairs, of those still in: whoever's lost theirs is on their own.
  const pairs = at(2, Rules.SEASONS.WC);
  assert.deepEqual([pairs.playedAs, pairs.groups.map((g) => g.members), pairs.alone], ["pairs", [["Ann", "Cal"]], ["Dee"]]);
  // Somebody who changes teams is on the new one from the next episode.
  const moved = at(3, Rules.SEASONS.USA2, { cast: cast.map((c) => ({ ...c, weeks: [{ from: 1, to: 3, side: c.side }, { from: 4, to: 4, side: c.name === "Dee" ? "Era I" : c.side }] })) });
  assert.deepEqual([moved.groups.map((g) => [g.name, g.members]), moved.changes.map((c) => [c.kind, c.from])], [[["Era I", ["Ann", "Dee"]], ["Era II", ["Cal"]]], [["swap", 4]]]);
});

test("somebody cut on an earlier day of the final goes that night, as a finalist, and the fan wiki's date is taken only where it's asked for", () => {
  const Rules = require("../src/lib/game/sources/challenge-rules.js");
  const eps = `<table><tr><th>No. in season</th><th>Title</th><th>Original air date</th></tr>${["One", "Two", "Three", "Four", "The Climb", "The End"].map((t, i) => `<tr><td>${i + 1}</td><td>"${t}"</td><td>January ${i + 1}, 2021</td></tr>`).join("")}</table>`;
  const ends = `<table><tr><th>Contestant</th><th>Finish</th></tr>${[["Ann Moat", "Winner<br>in The End"], ["Ben Keep", "Runner-up<br>in The Climb"], ["Fay Weir", "Runner-up<br>in The End"], ["Cal Gate", "Eliminated<br>in Two"]].map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
  const both = { wikipedia: page(eps + wikipedia.parse.text), "fan-wiki": page(ends + fan.parse.text) };
  assert.deepEqual(Wiki.finishedIn(both["fan-wiki"])[1], { name: "Ben Keep", title: "The Climb" });
  // Wikipedia has Cal in the third and the fan wiki in the second, and the week was both.
  const wide = { wikipedia: page(both.wikipedia.parse.text.replace(/<th>3<\/th>/g, "<th>2/3</th>")), "fan-wiki": page(both["fan-wiki"].parse.text.replace(/<th>3<\/th>/g, "<th>2/3</th>")) };
  const went = (o) => Season.factsOf(wide, o).facts.find((f) => f.name === "Cal Gate" && f.key === "left").n;
  assert.deepEqual([went(), went({ fanDates: true })], [3, 2]);
  const read = Season.factsOf(both);
  assert.deepEqual([...read.cut], [['Ben "Tower" Keep', 5]]);
  const nights = { to: new Map([1, 2, 3, 4, 5, 6].map((n) => [n, n])), nights: [1, 2, 3, 4, 5, 6].map((n) => ({ n, kind: "played" })) };
  const blocks = Rules.rulesFor("35", { size: 6 });
  const at = (n) => Rules.answersFor("35", read, nights, n, { people: read.cast.map((c) => c.name), checklist: ["leftTheGame", "exitMethod"].map((key) => ({ key })) }, blocks).people;
  assert.deepEqual([at(5)['Ben "Tower" Keep'], at(5)["Ann Moat"].exitMethod, at(6)["Ann Moat"].exitMethod], [{ leftTheGame: "yes", exitMethod: "Finalist" }, undefined, "Winner"]);
});

test("somebody sent home who wins a way back in: each exit and return on its own night, and who's out of it for good", () => {
  const Rules = require("../src/lib/game/sources/challenge-rules.js");
  // Cal is beaten in the second week, wins the house's game in the fourth and is in the final. Eli waits in it till then; Dee's hurt, and doesn't wait.
  const B = ["", "none"];
  const rows = [
    ["Ann", B, W, B, S, B, S, B, S, ["WINNER", "first"]],
    ["Tower", B, W, B, E, B, S, B, S, ["SECOND", "lost"]],
    ["Cal", B, W, B, O, B, N, B, S, ["SECOND", "lost"]],
    ["Dee", B, S, B, ["MED", "quit"], B, N, B, N, N],
    ["Fay", B, E, B, S, B, S, B, O, N],
    ["Eli", B, O, B, N, B, N, B, N, N],
  ];
  const labels = ["1", "1", "2", "2", "3", "3", "5", "5", "Finale"];
  const house = (rows) => `<h3 id="Redemption_progress">Redemption progress</h3><table><tr><th rowspan="2">Contestants</th><th colspan="2">Episode</th></tr><tr><th>3</th><th>4</th></tr>${rows.map(([who, a, b]) => `<tr><td>${who}</td><td>${a}</td><td style="background:${b === "WON" ? "teal" : "maroon"}">${b}</td></tr>`).join("")}</table><dl><dd><span style="background-color:teal">&#160;</span> The contestant won the Redemption match, and returned to the game</dd><dd><span style="background-color:maroon">&#160;</span> The contestant lost the Redemption match, and was permanently eliminated from the game</dd></dl><h3 id="Notes">Notes</h3>`;
  const wikipedia = page(CAST.replace("Episode 3[a]", "Episode 2").replace("Episode 3", "Runner-up") + chart(labels, rows) + legend((c) => `<span style="background-color:${c}">&#160;</span>`) + house([["Cal", "", "WON"], ["Eli", "", "OUT"]]));
  // The empty column before each week's is the colour of the team they were on that day.
  assert.deepEqual(Wiki.chartOf(wikipedia).columns.map((c) => c.label), ["1", "2", "3", "5", "Finale"]);
  assert.deepEqual(Wiki.wayBackOf(wikipedia), [{ who: "Cal", at: [{ n: 4, back: true }] }, { who: "Eli", at: [{ n: 4, gone: true }] }]);
  const read = Season.factsOf({ wikipedia });
  const told = Object.fromEntries([...read.stints].map(([who, x]) => [who.split(" ")[0], [x.outs, x.backs, x.won, x.forGood]]));
  assert.deepEqual(told, { Cal: [[2, Infinity], [4], [4], null], Dee: [[2], [], [], 2], Eli: [[1], [], [], 4], Fay: [[5], [], [], 5] });
  // Which of a week's two episodes it was, where only somebody who read the write-ups can say: never outside the week.
  assert.deepEqual(Season.factsOf({ wikipedia }, { exits: { "Cal Gate": { 2: 9 } } }).stints.get("Cal Gate").outs[0], 2);
  const nights = { to: new Map([1, 2, 3, 4, 5, 6].map((n) => [n, n])), nights: [1, 2, 3, 4, 5, 6].map((n) => ({ n, kind: "played" })) };
  const blocks = Rules.rulesFor("30", { size: 6 });
  const keys = ["leftTheGame", "exitMethod", "wayBackCameBack", "wayBackWonWayBack", "wayBackSentHomeAgain", "wayBackOutForGood"];
  const mine = { ...read, cast: read.cast.map((c) => ({ ...c, name: Season.fullOf(c.name) })) };
  const at = (n) => Rules.answersFor("30", mine, nights, n, { people: ["Cal Gate", "Eli Spire", "Ann Moat"], checklist: keys.map((key) => ({ key })) }, blocks).people;
  assert.deepEqual([at(2)["Cal Gate"].leftTheGame, at(3)["Cal Gate"], at(2)["Eli Spire"]], ["yes", undefined, undefined]);
  // Nothing charts the fourth but the house's game.
  assert.deepEqual([at(4)["Cal Gate"].wayBackCameBack, at(4)["Cal Gate"].wayBackWonWayBack, at(4)["Cal Gate"].leftTheGame, at(4)["Eli Spire"]], ["yes", "yes", "no", { wayBackOutForGood: "yes" }]);
  assert.deepEqual([at(6)["Cal Gate"].exitMethod, at(6)["Cal Gate"].wayBackSentHomeAgain], ["Finalist", "no"]);
  assert.match(blocks.premise, /the Redemption House is a way back in/);
  assert.equal(blocks.twists[0].place, "Redemption House");
});

test("a pair whose other half had to go: they're with somebody new, and nobody sent home twice", () => {
  const { standing } = require("../scripts/challenge-season.js");
  const Rules = require("../src/lib/game/sources/challenge-rules.js");
  const quits = "A contestant withdrew from the competition, but one partner later received a replacement teammate";
  const X = ["QUIT", "one"], no = ["N/A", "none"];
  const rows = [
    ["Ann & Gil", no, W, S, S, S, ["WINNER", "first"]],
    ["Tower & Cal", S, S, S, S, S, ["SECOND", "lost"]],
    ["Fay & Eli", E, S, S, S, O, N],
    // (A chart has more rows than this many: two of pairs the cast has nobody of.)
    ["Hal & Ivy", S, S, S, S, S, N],
    ["Jo & Kit", S, S, S, S, S, N],
    ["Ann & Dee", X, N, N, N, N, N],
  ];
  const cells = legend((c) => `<span style="background-color:${c}">&#160;</span>`) + `<dl><dd><span style="background-color:plum">&#160;</span> ${quits}</dd></dl>`;
  const cast = CAST.replace('<td>Eli Spire</td>', '<td>Gil Fosse</td><td>The Real Moat</td><td>Winner</td></tr><tr><td>Eli Spire</td>').replace("Episode 3[a]", "Episode 1").replace("Episode 3", "Runner-up").replace("<td>Episode 1</td></tr><tr><td>Fay", "<td>Episode 5</td></tr><tr><td>Fay");
  const body = chart(["1", "2", "3", "4", "5", "Finale"], rows).replace(/<td>QUIT<\/td>/, '<td style="background:plum">QUIT</td>');
  const read = Season.factsOf({ wikipedia: page(cast + body + cells) }, { arrive: true });
  const left = read.facts.filter((f) => f.key === "left" && !f.finale).map((f) => f.name);
  assert.deepEqual([left.includes("Dee Hall"), left.includes("Ann Moat")], [true, false]);
  assert.deepEqual(read.cast.filter((c) => c.since).map((c) => [c.name, c.since]), [["Gil Fosse", 2]]);
  assert.deepEqual(read.pairWeeks.slice(0, 2).map((w) => w.pairs.map((p) => p.map((n) => n.split(" ")[0]).join("+"))), [["Ben+Cal", "Fay+Eli", "Ann+Dee"], ["Ann+Gil", "Ben+Cal", "Fay+Eli"]]);
  // Said where they become a pair, and in no other episode.
  const nights = { to: new Map(), nights: [] };
  const weeks = [{ n: 0, pair: ["Ann", "Dee"] }, { n: 0, pair: ["Ben", "Cal"] }, { n: 2, pair: ["Ann", "Gil"] }];
  const at = (n, still) => standing(Rules.SEASONS["21"], n, { nights, cast: [], pairs: () => [], still, fresh: n === 2 ? [{ name: "Gil" }] : [], weeks });
  assert.deepEqual([at(1, ["Ann", "Ben", "Cal"]), at(3, ["Ann", "Gil", "Ben", "Cal"])], [null, null]);
  const two = at(2, ["Ann", "Gil", "Ben", "Cal"]);
  assert.deepEqual([two.groups.map((g) => g.name), two.alone, two.changes.map((c) => [c.kind, c.from])], [["Ben & Cal", "Ann & Gil"], [], [["swap", 2]]]);
});

test("pairs that change all season are told in the week they're in, and what was sprung from its own episode", () => {
  const { standing } = require("../scripts/challenge-season.js");
  const Rules = require("../src/lib/game/sources/challenge-rules.js");
  const { blocksProblems } = require("../src/lib/game/formats/rulebook-schema.js");
  const nights = { to: new Map([[5, 6]]), nights: [1, 2, 3, 4].map((n) => ({ n, was: n, kind: "played" })) };
  const by = { 1: [["Ann", "Cal"], ["Ben", "Dee"]], 2: [["Ann", "Cal"], ["Ben", "Dee"]], 3: [["Ann", "Ben"], ["Cal", "Dee"]], 4: [["Ann", "Ben"]] };
  const at = (n, still) => standing(Rules.SEASONS["36"], n, { nights, cast: [], pairs: (w) => by[w] ?? [], still, fresh: [] });
  assert.deepEqual([at(1, ["Ann", "Ben", "Cal", "Dee"]), at(2, ["Ann", "Ben", "Cal", "Dee"]), at(4, ["Ann", "Ben", "Cal"])], [null, null, null]);
  // Dee goes at the end of the third: Cal's left without anybody.
  const three = at(3, ["Ann", "Ben", "Cal"]);
  assert.deepEqual([three.groups.map((g) => g.members), three.alone], [[["Ann", "Ben"]], ["Cal"]]);
  const [later] = Rules.laterOf("36", nights);
  const blocks = Rules.rulesFor("36", { size: 30 });
  assert.deepEqual([later.from, blocks.twists, blocksProblems({ ...blocks, twists: later.blocks.twists })], [6, [], []]);
  assert.deepEqual(Rules.laterOf("38", { to: new Map() }).map((x) => x.from), [2, 14]);
  // Who's with whom is kept only where a phase says it's pairs they're in: the first one says it, on a season whose pairs change, and on no other.
  const { data } = require("../src/lib/game/formats/rulebook-compile.js").compileRulebook(blocks, { reader: "research", phaseStarts: {} });
  assert.deepEqual(data.research.pairs, [{ fromEpisode: 1, untilEpisode: null }]);
  assert.deepEqual(["21", "24", "26", "32", "36", "37", "41", "22", "28", "38"].map((k) => !!Rules.rulesFor(k, { size: 24 }).season.phases[0].groups), [true, true, true, true, true, true, true, false, false, false]);
  for (const k of Object.keys(Rules.SEASONS)) for (const x of Rules.laterOf(k, { to: new Map() })) assert.ok(x.says.length <= 200, k);
});
