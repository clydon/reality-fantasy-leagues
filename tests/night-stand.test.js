// How you stand tonight across all your games, who to root for, and each game's line (lib/game/night-stand.ts): the watch along's row and Your games.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { createJiti } = require("jiti");
const S = createJiti(__filename, { alias: { "@": path.join(__dirname, "..", "src") } })(path.join(__dirname, "..", "src/lib/game/night-stand.ts"));

const row = (id, name, place, total, o = {}) => ({ playerId: id, userId: id, name, you: id === "me", place, total, ...o });
const game = (id, rows, o = {}) => ({ leagueId: id, name: `Game ${id}`, measure: "pts", rows, season: [], picture: null, lead: { module: "x", line: "", chip: "", fact: "" }, life: null, began: null, ...o });
const league = (id, mine, theirs, o) => game(id, [row("me", "You", mine >= theirs ? 1 : 2, mine), row("max", "Max", mine > theirs ? 2 : 1, theirs)].sort((a, b) => a.place - b.place), o);
const lineup = (faces) => ({ kind: "lineup", players: [{ playerId: "me", total: faces.reduce((n, f) => n + f.points, 0), faces }] });
const called = (n) => n;

test("one row for all of them: how many you're winning, and from what, never one number", () => {
  const two = [league("a", 9, 5, { began: { place: 2, leads: false } }), league("b", 4, 6, { began: { place: 2, leads: false } })];
  assert.deepEqual(S.yourNight(two), { lead: "Winning", n: 1, of: "of 2", more: "games", under: "Up from 0 tonight" });
  assert.equal(S.yourNight([two[0], { ...two[1], began: { place: 1, leads: true } }]).under, null, "one up and one down is where you were");
  assert.equal(S.yourNight([]), null);
});

test("everybody level is nobody winning; one that's over or hasn't begun isn't counted", () => {
  const level = game("a", [row("me", "You", 1, 0), row("max", "Max", 1, 0)]);
  assert.equal(S.winning(level).now, false);
  const over = league("b", 9, 1, { life: { state: "end", line: "You won", chip: "Won" } });
  assert.equal(S.winning(over), null);
  assert.equal(S.yourNight([level, league("c", 3, 1), over]).of, "of 2");
});

test("one game: its place, its points and who's next to you", () => {
  assert.deepEqual(S.yourNight([league("a", 145, 140)]), { lead: "1st", n: 145, of: "points", under: "5 ahead of Max" });
  assert.equal(S.yourNight([league("a", 1, 4)]).of, "point");
  assert.equal(S.yourNight([game("a", [row("me", "You", 1, 0), row("max", "Max", 1, 0), row("ro", "Rose", 1, 0)])]).lead, "All level");
});

test("head to head is the two of you, and nothing of theirs while it's still theirs to change", () => {
  const two = { you: 12, them: 9 }, h2h = (door) => league("h", 1, 1, { door });
  assert.deepEqual(S.pairOf(h2h({ tonight: { vs: "Max", score: two } })), { name: "Max", userId: "max", id: "max", ...two });
  assert.equal(S.pairOf(h2h({ tonight: { vs: "Max" } })), null);
  assert.equal(S.winning(h2h({ tonight: { vs: "Max", score: two } })).now, true);
});

test("root for whoever helps in the most of your games; gone, or safe where they only had to stay, and it's the next", () => {
  const a = league("a", 3, 1, { picture: lineup([{ name: "Jelly", points: 5 }, { name: "Dina", points: 0 }]) });
  const b = league("b", 3, 1, { picture: { kind: "picks", picks: [{ playerId: "me", castaway: "Jelly" }] } });
  const c = league("c", 3, 1, { picture: { kind: "picks", picks: [{ playerId: "me", castaway: "Savu" }] } });
  assert.deepEqual(S.rootFor([a, b, c]), { who: "Jelly", games: ["a", "b"] });
  assert.equal(S.rootFor([a, b, c], { out: new Set(["Jelly"]), tonight: new Map([["Dina", 2]]) }).who, "Dina");
  assert.equal(S.rootFor([c], { safe: new Set(["Savu"]) }), null, "a pick that only had to stay is done with");
  assert.equal(S.rootFor([a], { safe: new Set(["Jelly"]) }).who, "Jelly", "one that scores isn't");
});

test("what a line says you need: the fullest first, and what came tonight", () => {
  const a = league("a", 3, 1, { picture: lineup([{ name: "Jelly", points: 5 }, { name: "Dina", points: 0 }, { name: "Savu", points: -2 }]) });
  assert.deepEqual(S.needOf(a, called), ["Jelly +5 · Dina 0 · Savu −2", "Jelly +5 · Savu −2 · 1 to come", "2 of 3 have scored"]);
  assert.equal(S.tonightIn(a), 3);
  const b = league("b", 3, 1, { picture: { kind: "picks", picks: [{ playerId: "me", castaway: "Jelly" }] } });
  assert.deepEqual(S.needOf(b, called), ["Jelly has to stay"]);
  const team = (outs) => league("t", 3, 1, { picture: { kind: "team", players: [{ playerId: "me", team: ["Jelly", "Dina", "Savu"].map((name, i) => ({ name, points: 0, outEp: i < outs ? 2 : null })) }] } });
  assert.equal(S.needOf(team(0), called)[0], "All 3 of yours still in");
  assert.equal(S.needOf(team(1), called)[0], "2 of 3 still in: Dina and Savu");
  assert.equal(S.needOf(team(3), called)[0], "All 3 out");
});

test("three people for $100: each one counts, and tonight's theirs together", () => {
  const cap = (best) => league("cap", 3, 1, { picture: { kind: "team", players: [{ playerId: "me", team: [{ name: "Jelly", points: 6, outEp: null }, { name: "Dina", points: 0, outEp: null }, { name: "Savu", points: 2, outEp: 5 }], best }] } });
  assert.deepEqual(S.needOf(cap({ of: 3, tonight: 8, all: true }), called), ["Jelly +6 · Dina 0 · Savu +2", "Jelly +6 · Savu +2 · 1 to come", "2 of 3 have scored"]);
  assert.equal(S.tonightIn(cap({ of: 3, tonight: 8, all: true })), 8);
  assert.deepEqual(S.needOf(cap({ of: 2, tonight: 8 }), called), ["Your best 2 count"]);
});

test("the most riding on tonight first, and what's over last", () => {
  const order = S.inOrder([league("over", 1, 2, { life: { state: "end", line: "", chip: "" } }), league("pick", 1, 2, { picture: { kind: "picks", picks: [{ playerId: "me", castaway: "Jelly" }] } }), league("line", 1, 2, { picture: lineup([{ name: "Jelly", points: 0 }]) })]);
  assert.deepEqual(order.map((g) => g.leagueId), ["line", "pick", "over"]);
});
