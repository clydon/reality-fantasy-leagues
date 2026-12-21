// The strip names a pick's game when another pick game is on for that episode (BACKLOG 240, the user's yes, 2026-11-21): the Games
// tab's round found "Pick who survives" read as the one-episode game "Who survives?" beside it. src/new/show/pick-words.ts
// pickWords. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { pickWords, dueWords } = jiti("../src/new/show/pick-words.ts");

const game = (leagueId, gameType, name, gameName, span = null, extra = {}) => ({ leagueId, gameType, name, gameName, span, couchId: "c", seasonId: "s", groupId: null, yourRole: "member", ...extra });
const pool = game("pool", "pickem", "Pool Party", "Survival Pool");
const lineup = game("lineup", "active-roster", "Lineup League", "Weekly Lineup");
const pick = (leagueId, episode = 7) => ({ kind: "pick", leagueId, episode });

test("The only pick game: the strip's words as they were", () => {
  assert.equal(pickWords({ games: [pool, lineup] }, pick("pool")), null);
});

test("A one-episode pick game on for the same episode (yours or not): the season pool is named, by its own name (one name a game)", () => {
  const quick = game("q7", "pickem", "Who survives? Ep 7", "Survival Pool", { from: 7, to: 7 }, { yourRole: null });
  assert.equal(pickWords({ games: [pool, lineup, quick] }, pick("pool")), `${pool.name}: pick who survives`);
});

test("A one-episode pick game for another episode, or archived: not counted", () => {
  const other = game("q9", "pickem", "Who survives? Ep 9", "Survival Pool", { from: 9, to: 9 });
  const old = game("old", "pickem", "Old Pool", "Survival Pool", null, { archived: true });
  assert.equal(pickWords({ games: [pool, other, old] }, pick("pool")), null);
});

test("The one-episode game's own pick: by its own name", () => {
  const quick = game("q7", "pickem", "Who goes home? Ep 7", "Survival Pool", { from: 7, to: 7 });
  assert.equal(pickWords({ games: [pool, quick] }, pick("q7")), "Who goes home?");
});

test("A second pool on the couch you don't play: your pool keeps the game's name (the Games tab's rows count your games)", () => {
  const theirs = game("pool3", "pickem", "Second Chance Pool", "Survival Pool", null, { yourRole: null });
  assert.equal(pickWords({ games: [pool, theirs] }, pick("pool")), `${pool.name}: pick who survives`);
});

test("Two season pools: each by its own name, as the Games tab's rows", () => {
  const second = game("pool2", "pickem", "Second Chance Pool", "Survival Pool");
  assert.equal(pickWords({ games: [pool, second] }, pick("pool2")), "Second Chance Pool: pick who survives");
});

test("Not a pick: nothing", () => {
  assert.equal(pickWords({ games: [pool, lineup] }, { kind: "lineup", leagueId: "lineup", episode: 7 }), null);
});

test("a show's due strip: the thing to do in plain words, then its game and by when (PLAN-tonight-a2 part 4)", () => {
  const quick = { leagueId: "q7", name: "Who goes home? Ep 7", gameName: "Survival Pool", gameType: "pickem", archived: false, yourRole: "member", span: { from: 7, to: 7 } };
  const cup = { leagueId: "cup", name: "Couch Cup", gameName: "Outlast", gameType: "classic-draft", archived: false, yourRole: "member", span: null };
  const party = { leagueId: "party", name: "Pool Party", gameName: "Survival Pool", gameType: "pickem", archived: false, yourRole: "member", span: null };
  const due = (kind, leagueId, title) => ({ kind, leagueId, title, episode: 7, deadline: null });
  const show = { games: [cup, party] };
  const replace = due("pickup", "cup", "Replace Kilby"), pickOne = due("pick", "party", "Pick who stays");
  assert.deepEqual(dueWords(show, [replace, pickOne], { by: "Tue 8 PM" }), { title: "Replace Kilby · 1 more move", line: "Couch Cup · choose by Tue 8 PM" });
  assert.deepEqual(dueWords(show, [pickOne], { by: "Wed 8 PM" }), { title: "Pick who stays", line: "Pool Party · by Wed 8 PM" });
  assert.deepEqual(dueWords({ games: [cup] }, [replace], { by: "Tue 8 PM" }), { title: "Replace Kilby", line: "Choose by Tue 8 PM" }, "one game: never named");
  assert.deepEqual(dueWords(show, [pickOne], { by: null, own: true }), { title: "Pick who stays", line: "Pool Party · before you start watching" });
  assert.deepEqual(dueWords(show, [pickOne], { by: "Wed 8 PM", after: "Ep 7" }), { title: "Pick who stays", line: "Pool Party · after you reveal Ep 7" });
  assert.deepEqual(dueWords(show, [replace, pickOne, due("draftTurn", "cup", "Your turn in the draft")], { by: null }), { title: "Your turn in the draft · 2 more moves", line: "Couch Cup · your pick now" }, "a turn leads");
  assert.deepEqual(dueWords({ games: [cup, party, quick] }, [due("pick", "q7", "Pick who goes home")], { by: "Wed 8 PM" }), { title: "Who goes home?", line: "By Wed 8 PM" }, "a one-episode pick is its own name");
  assert.deepEqual(dueWords(show, [pickOne], { by: null }), { title: "Pick who stays", line: "Pool Party" });
});
