// A team game's night in the bell's words (lane 7 part 1, docs/design-round/l7-p1-bell-intent.md: episode-view.ts teamNightWords, read
// by push-events.ts notifyGameNight at your reveal): the reveal slide's own words for a lineup, best ball, a whole team, head to head
// and Knockouts. Pure: a reveal part shaped by hand. No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { benchWon, teamNightWords } = jiti("../src/lib/game/episode-view.ts");

const row = (name, before, after, you = false) => ({ playerId: name, userId: null, name, you, before, after });
const at = (place, total) => ({ place, rank: String(place), total });
const part = (rows, o = {}) => ({ leagueId: "L", gameType: "", scores: "moments", stage: "final", out: [], happened: [], lineup: null, game: null, predictions: null, table: { leagueId: "L", gameName: "Lineup League", rows }, ...o });
const field = (you) => [row("Jordan Ames", at(1, 30), at(1, 40)), you, row("Riley Cho", at(2, 25), at(3, 30))];

test("a lineup's place moving: the change, then the night's points and the gap", () => {
  const w = teamNightWords(part(field(row("Alex", at(3, 18), at(2, 39), true))), 6);
  assert.deepEqual(w, { head: "up to 2nd", body: "+21 points · 1 point behind Jordan" });
});

test("held, and leading", () => {
  assert.equal(teamNightWords(part(field(row("Alex", at(2, 26), at(2, 34), true))), 6).head, "still 2nd");
  const tie = [row("Jordan Ames", at(1, 30), at(1, 40)), row("Alex", at(2, 26), at(2, 30), true), row("Riley Cho", at(3, 25), at(2, 30))];
  assert.deepEqual(teamNightWords(part(tie), 6), { head: "still tied 2nd", body: "+4 points · 10 points behind Jordan" });
  const lead = [row("Alex", at(1, 30), at(1, 51), true), row("Riley Cho", at(2, 25), at(2, 48))];
  assert.deepEqual(teamNightWords(part(lead), 6), { head: "still 1st", body: "+21 points · 3 points ahead of Riley" });
});

test("a bench player who outscored a starter takes the points' place; the gap stays", () => {
  const w = teamNightWords(part(field(row("Alex", at(2, 30), at(3, 38), true))), 6, { bench: { name: "Jenna", points: 9, gain: 3 } });
  assert.deepEqual(w, { head: "down to tied 3rd", body: "Starting Jenna would've put you 1st" });
  // A bench that wouldn't have moved you up isn't news.
  const small = teamNightWords(part(field(row("Alex", at(2, 30), at(3, 38), true))), 6, { bench: { name: "Danny", points: 0.5, gain: 0.5 } });
  assert.equal(small.body, "+8 points · 2 points behind Jordan");
});

test("head to head: the week's game, then where it left you and the record", () => {
  const w = teamNightWords(part(field(row("Alex", at(2, 26), at(3, 28), true)), { match: { words: "You lost to Riley by 2", result: "loss", record: "3 wins, 2 losses" } }), 6);
  assert.deepEqual(w, { head: "you lost to Riley by 2 points", body: "Down to tied 3rd · 3 wins, 2 losses" });
});

test("a whole team: one of yours going home leads", () => {
  const game = { leagueId: "L", gameName: "Couch Cup", gameType: "", title: "You lost Ori", line: "", faces: [{ name: "Ori", fate: "out" }] };
  const w = teamNightWords(part([row("Jordan Ames", at(1, 30), at(1, 40)), row("Riley Cho", at(3, 25), at(2, 30)), row("Alex", at(2, 26), at(3, 27), true)], { game }), 6);
  assert.deepEqual(w, { head: "Ori went home", body: "Down to 3rd · 3 points behind Riley in 2nd" });
});

test("Knockouts: you cut, or another cut", () => {
  const p = part(field(row("Alex", at(2, 26), at(2, 33), true)));
  assert.deepEqual(teamNightWords(p, 6, { cut: { you: true, names: [] } }), { head: "you were cut", body: "Lowest score in Ep 6" });
  assert.deepEqual(teamNightWords(p, 6, { cut: { you: false, names: ["Riley"] } }), { head: "Riley was cut", body: "Still 2nd · 7 points behind Jordan" });
});

test("a game whose lead counts something else says its own", () => {
  const p = part(field(row("Alex", at(3, 1), at(2, 2), true)).map((r) => (r.you ? r : { ...r, after: { ...r.after, total: r.after.total > 35 ? 3 : 1 } })));
  assert.deepEqual(teamNightWords(p, 6, { lead: { module: "weeks-won" }, values: new Map([["Jordan Ames", 3], ["Alex", 2], ["Riley Cho", 1]]) }), { head: "up to 2nd", body: "2 episodes won · Jordan has 3" });
  // A sport's counts weeks (nightOf's `parts`).
  assert.deepEqual(teamNightWords(p, 6, { lead: { module: "weeks-won", parts: ["week", "weeks"] }, values: new Map([["Jordan Ames", 3], ["Alex", 1], ["Riley Cho", 0]]) }), { head: "up to 2nd", body: "1 week won · Jordan has 3" });
});

test("nothing before a point, and nothing for a watcher", () => {
  assert.equal(teamNightWords(part([row("Alex", at(1, 0), at(1, 0), true), row("Riley Cho", at(1, 0), at(1, 0))]), 6), null);
  assert.equal(teamNightWords(part(field(row("Sam Fox", at(2, 26), at(2, 30)))), 6), null);
});

// Lane 7 part 2 (l7-p2-slide-intent.md): the slide and the bell read one night (episode-view.ts nightOf).
test("one of yours going home on a lineup or best ball (no team faces on the part): said from the night's own list", () => {
  const w = teamNightWords(part(field(row("Alex", at(2, 30), at(2, 34), true))), 6, { gone: ["Carter"] });
  assert.deepEqual(w, { head: "Carter went home", body: "Still 2nd · 6 points behind Jordan" });
  assert.equal(teamNightWords(part(field(row("Alex", at(2, 30), at(2, 34), true))), 6, { gone: [] }).head, "still 2nd");
});

test("couch teams: your place is your team's, its night's points and the gap to the team above", () => {
  const teams = [
    { id: "a", name: "Jordan and Riley", members: [], you: false, before: { place: 1, total: 20 }, after: { place: 1, total: 29 } },
    { id: "b", name: "Alex and Sam", members: [], you: true, before: { place: 2, total: 25 }, after: { place: 2, total: 28.5 } },
  ];
  const p = part(field(row("Alex", at(2, 30), at(2, 34), true)));
  p.table.teams = teams;
  assert.deepEqual(teamNightWords(p, 6, { lead: { module: "teams" } }), { head: "your team's still 2nd", body: "+3.5 points · 0.5 points behind Jordan and Riley" });
  assert.deepEqual(teamNightWords(p, 6, { lead: { module: "teams" }, gone: ["Eric"] }), { head: "Eric went home", body: "Your team's still 2nd · 0.5 points behind Jordan and Riley" });
});

test("head to head never says where starting somebody would have put you: whether it would have won your matchup, and nothing in a week without one", () => {
  const bench = { name: "Jenna", points: 9, gain: 3 };
  const rows = field(row("Alex", at(2, 30), at(3, 38), true)).map((r) => ({ ...r, record: "2–1" }));
  assert.deepEqual(teamNightWords(part(rows), 6, { bench }), { head: "down to tied 3rd", body: "+8 points · 2 wins, 1 loss" }, "no matchup this week");
  const lost = (you, them, result = "loss") => ({ words: "You lost to Riley", result, record: "", score: { you, them, vs: "Riley" } });
  assert.equal(benchWon(lost(8, 10), bench), "Starting Jenna would've won it for you");
  assert.equal(benchWon(lost(8, 8, "tie"), bench), "Starting Jenna would've won it for you");
  assert.equal(benchWon(lost(8, 11), bench), null, "level isn't won");
  assert.equal(benchWon(lost(8, 14), bench), null);
  assert.equal(benchWon(lost(14, 8, "win"), bench), null, "won already");
  assert.equal(benchWon(null, bench), null);
});

test("Knockouts: whoever's been cut is nobody to pass", () => {
  const p = part(field(row("Alex", at(2, 30), at(2, 38), true)));
  p.table.outs = ["Jordan Ames"];
  assert.ok(!/would've/.test(teamNightWords(p, 6, { bench: { name: "Jenna", points: 9, gain: 3 } }).body));
});
