// A show's Games tab by who's in what (src/lib/game/show-us.ts; docs/design-round/show-games-tab-spec.md): which tab it is, your own list's order, places and
// numbers, whose people are whose, and a friend's games in one line. The plate's own words at your own pace too (src/new/show/strip.tsx). The kinds of game
// are glance-world.js's, one of every kind the engine plays on a show, made fresh. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const U = jiti("../src/lib/game/show-us.ts");

const row = (o = {}) => ({ playerId: "p", userId: "me", name: "Jo", you: true, bot: false, place: 1, picks: [], team: [], weeks: [], ...o });
const bot = (o = {}) => row({ playerId: "b", userId: null, name: "Max", you: false, bot: true, place: 2, ...o });
const game = (table, o = {}) => ({ leagueId: "g", stageOf: null, archived: false, from: 1, to: null, through: 3, drafting: false, coop: null, over: false, players: table.length, cast: [], table, ...o });
const nth = (n) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;

test("the tab is about all of us once two of us are in a game together; not one put away, nor a stage of another", () => {
  const riley = row({ playerId: "r", userId: "riley", you: false, place: 2 });
  assert.equal(U.anyShared([game([row(), bot()])]), false, "you and a bot");
  assert.equal(U.anyShared([game([row(), bot()]), game([row(), riley])]), true);
  assert.equal(U.anyShared([game([riley, row({ userId: "sam", you: false })])]), true, "two friends, and you in none of it");
  assert.equal(U.anyShared([game([row(), riley], { archived: true }), game([row(), riley], { stageOf: "x" })]), false);
});

test("your place: of how many, Level where everybody is, Out, Won; none with nobody else in it", () => {
  const place = (you, others, o = {}) => U.soloPlace(game([row({ place: you }), ...others.map((p) => bot({ place: p }))], o), { place: you, out: !!o.out }, nth);
  assert.deepEqual(place(1, [2, 3]), { word: "1st", first: true, tied: false, of: 3 });
  assert.deepEqual(place(2, [1, 3]), { word: "2nd", first: false, tied: false, of: 3 });
  assert.deepEqual(place(1, [1, 3]), { word: "1st", first: true, tied: true, of: 3 }, "level with a bot at the top, which isn't on the line to see it by");
  assert.deepEqual(place(1, [1, 1]), { word: "Level", first: false, tied: true, of: null }, "nobody's first where everybody is");
  assert.deepEqual(place(3, [1, 2], { out: true }), { word: "Out", first: false, tied: false, of: 3 });
  assert.deepEqual([place(1, [2], { over: true }).word, place(2, [1], { over: true }).word, place(1, [1, 3], { over: true }).word], ["Won", "2nd", "1st"], "nobody won it alone");
  assert.equal(place(1, []), null);
});

test("best first: 1sts, then level with everybody, then by place, then out, then nobody else in it; a tie as they were started", () => {
  const x = (id, word, n, tied = false) => ({ id, n, place: word && { word, first: word === "1st", tied, of: 4 } });
  assert.equal(U.bestFirst([x("shared", "1st", 1, true), x("alone", "1st", 1)]).map((y) => y.id).join(" "), "alone shared");
  assert.equal(U.bestFirst([x("out", "Out", 2), x("alone", null, 1), x("fourth", "4th", 4), x("level", "Level", 1), x("b", "1st", 1), x("second", "2nd", 2), x("c", "1st", 1)]).map((y) => y.id).join(" "), "b c level second fourth out alone");
});

test("how far apart, in a game's own words and with nobody's name", () => {
  assert.deepEqual(["33 points · 12.5 ahead of Rex", "Bank 900 · 669 ahead of Rex", "29 points · 1 behind 2nd", "32 points · 4 behind Rex in 3rd", "2 lives · 1 life behind 2nd", "4 right calls · 4 ahead of Max"].map(U.apartIn), ["12.5 ahead", "669 ahead", "1 behind", "4 behind", "1 life behind", "4 ahead"]);
  assert.deepEqual(["2 points · with Max", "6 episodes survived", "1 win, 3 losses, 3 ties · Ivy next", "Your pick to win: Kirby · still in", ""].map(U.apartIn), [null, null, null, null, null]);
});

test("whose people are whose: the lineup that played then who sat, a pool's picks so far, else the team with whoever's gone", () => {
  const cast = [{ id: "ann", out: 2, knocked: true }, { id: "bob", out: null }, { id: "win", out: 3, won: true, knocked: false }];
  const g = game([], { cast });
  const weeks = [{ episode: 2, started: [{ id: "old" }], bench: [] }, { episode: 3, started: [{ id: "bob" }], bench: [{ id: "ann" }] }];
  assert.deepEqual(U.heldBy(g, row({ weeks })), [{ id: "bob" }, { id: "ann", sat: true }]);
  assert.deepEqual(U.heldBy(g, row({ picks: [{ episode: 1, castawayId: "bob", correct: true }, { episode: 2, castawayId: "ann", correct: false }, { episode: 4, castawayId: "win", correct: null }] })), [{ id: "bob" }, { id: "ann", gone: true }], "never next week's");
  assert.deepEqual(U.heldBy(g, row({ team: ["ann", "bob", "win"] })), [{ id: "ann", gone: true }, { id: "bob" }, { id: "win" }], "a winner hasn't gone");
  assert.deepEqual(U.heldBy(g, row()), []);
});

test("a friend's games against bots are theirs, together; not one with two of us, not yours, not one with nobody else in it yet", () => {
  const riley = row({ playerId: "r", userId: "riley", name: "Riley", you: false });
  const sam = row({ playerId: "s", userId: "sam", name: "Sam", you: false });
  const said = U.friendsAlone([game([sam, bot()]), game([riley, bot()]), game([riley, bot(), bot({ playerId: "b2" })]), game([riley, sam]), game([row(), bot()]), game([riley])], "me");
  assert.deepEqual(said.map((x) => [x.name, x.games.length]), [["Riley", 2], ["Sam", 1]]);
});

test("how long each lasts", () => {
  assert.deepEqual([[6, 6], [4, 7], [4, 13], [1, null]].map(([from, to]) => U.lengthOf({ from, to }, 13)), ["night", "few", "season", "season"]);
});

// ---------- every kind of game ----------

const OUT = path.join(os.tmpdir(), `show-us-test-${process.pid}.json`);
let W = null;
const world = () => {
  if (W) return W;
  execFileSync(process.execPath, [path.join(__dirname, "..", "scripts", "dev-test", "glance-world.js"), `--out=${OUT}`, "--episodes=8"], { stdio: "ignore", timeout: 240000 });
  W = JSON.parse(fs.readFileSync(OUT, "utf8"));
  fs.rmSync(OUT, { force: true });
  return W;
};
const showOf = (play, o = {}) => ({ header: { seasonId: "s", episodeCount: 13, show: { name: "The Show", kind: "reality" } }, words: jiti("../src/lib/game/show-words.ts").showWords(null, null), upNext: { number: 9, airAt: null, live: false }, latestAired: 8, seenThrough: 8, play, games: play.map((g) => ({ ...g, yourRole: "commissioner" })), moves: [], couch: null, readOnly: null, ...o });

test("each of the world's games has a line of its own: a place or a reason there's none, and its number in its own words", { timeout: 300000 }, () => {
  const w = world();
  const { ownLine } = jiti("../src/new/show/us/solo.tsx");
  const ids = Object.keys(w.games);
  const views = ids.map((id) => ({ ...w.games[id].views.conor.game, yourRole: "commissioner" }));
  const show = showOf(views);
  for (const [i, g] of views.entries()) {
    if (!U.counting(g)) continue;
    const x = ownLine(show, g);
    assert.ok(x.says && !/undefined|null|NaN/.test(x.says), `${ids[i]}: "${x.says}"`);
    assert.ok(x.place ? /^(\d+(st|nd|rd|th)|Level|Out|Won)$/.test(x.place.word) : true, `${ids[i]}: ${JSON.stringify(x.place)}`);
    assert.ok(!x.place?.of || x.place.of === g.players, ids[i]);
  }
});

test("at your own pace the plate names its game and what follows, in the order a run of them goes", { timeout: 300000 }, () => {
  const w = world();
  const { stripState } = jiti("../src/new/show/strip.tsx");
  const { thenWords } = jiti("../src/new/show/pick-words.ts");
  const from = Object.values(w.games).map((x) => x.views.conor.game).find((g) => g.pick);
  const pool = (id, name) => ({ ...from, leagueId: id, name, yourRole: "commissioner", over: false, archived: false, done: undefined, revealFirst: null, late: null, lateNext: null, ownPace: true, pace: { others: [], last: 13, team: null, draft: null, gather: null }, catchUp: { week: 4, latest: 8 }, catchingUp: true, pick: { ...from.pick, episode: 4, pick: null, open: true } });
  const move = (id, name) => ({ kind: "pick", leagueId: id, leagueName: name, text: "Pick who stays", episode: 4, deadline: null, who: "you" });
  const [a, b, c] = [pool("a", "Pool Party"), pool("b", "Pick Two"), pool("c", "Called It")];
  // Home has Pick Two first.
  const s = stripState(showOf([a, b, c], { seenThrough: 3, moves: [move("b", "Pick Two"), move("a", "Pool Party"), move("c", "Called It")] }));
  assert.deepEqual([s.tone, s.todo.leagueId, s.todo.line, s.open.leagueId], ["due", "b", "Pick Two · until you start watching", "b"]);
  assert.equal(thenWords(s.todo.rest), "Then 2 more: Pool Party and Called It");
  const one = stripState(showOf([a], { seenThrough: 3, moves: [move("a", "Pool Party")] }));
  assert.equal(one.todo.line, undefined, "one game: nobody has to be told which");
});
