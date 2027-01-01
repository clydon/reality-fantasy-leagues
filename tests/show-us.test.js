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
  assert.deepEqual(["2 points · with Max", "6 episodes survived", "Won 1 · Lost 3 · Tied 3 · Ivy next", "Your pick to win: Kirby · still in", ""].map(U.apartIn), [null, null, null, null, null]);
});

test("how you stand in one of ours, beside its name: whose way, and a bot as what it is", () => {
  const t = [{ name: "Riley", bot: false }, { name: "Max", bot: true }, { name: "Ivy", bot: true }];
  assert.deepEqual(["33 points · 12.5 ahead of Riley", "150 points · 4 behind Max", "32 points · 4 behind Riley in 3rd", "29 points · 1 behind 2nd", "2 points · with Riley", "2 points · with Max", "2 points · with Riley and Max"].map((f) => U.apartFrom(f, t)), [
    "12.5 ahead of Riley", "4 behind Max, a bot", "4 behind Riley", "1 behind 2nd", "Level with Riley", "Level with Max, a bot", "Level with Riley and Max",
  ]);
  assert.deepEqual(["6 episodes survived", "Won 1 · Lost 3 · Ivy next"].map((f) => U.apartFrom(f, t)), [null, null]);
});

test("how far apart the two of you are, by the game's own measure", () => {
  const w = (value, a, b, lives = [null, null]) => U.gapWords(value, { value: a, lives: lives[0] }, { value: b, lives: lives[1] });
  assert.deepEqual([w("total", 13, 12), w("total", 9.5, 12), w("streak", 5, 3), w("record", 3, 2), w("record", 2.5, 2), w("worth", 31, 27), w("lines", 2, 1), w("total", 7, 7), w("streak", 7, 7, [3, 1])], ["1 point", "2.5 points", "2", "1 win", null, "$4", "1 line", null, "2 lives"]);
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

test("the episodes our games counted, as far as you've seen: what the arrows step through", () => {
  const g = (...episodes) => ({ plays: { episodes } });
  assert.deepEqual(U.nightsOfUs([g(3, 4, 5), g(1, 2, 3), g(8)], 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(U.nightsOfUs([g(1, 2, 6), g(6)], 6), [1, 2, 6], "one nobody played is stepped over");
  assert.deepEqual(U.nightsOfUs([], 6), []);
});

test("who somebody ended with: whoever was still there at the end first and in colour, then the rest, the last to go first; the last six of a run of picks", () => {
  const cast = [["w", { won: true, out: 13, knocked: false }], ["f", { out: 13, knocked: false }], ["a", { out: 12, knocked: true }], ["b", { out: 4, knocked: true }], ["c", { out: null, knocked: false }]].map(([id, x]) => ({ id, ...x }));
  const g = { cast, through: 13 };
  const said = (r, on = g) => U.heldAtEnd(on, { weeks: [], picks: [], team: [], ...r }).map((x) => `${x.id}${x.gone ? " grey" : ""}`).join(", ");
  assert.equal(said({ team: ["b", "a", "f", "w"] }), "f, w, a grey, b grey", "a finalist is a place, never gone home");
  assert.equal(said({ team: ["b", "a"] }), "a grey, b grey");
  // A lineup's whole team, whoever sat: its bench is nothing to do with how it ended.
  assert.equal(said({ team: ["a", "c", "b"], weeks: [{ episode: 13, started: [{ id: "c" }], bench: [{ id: "a" }, { id: "b" }] }] }), "c, a grey, b grey");
  assert.equal(said({ weeks: [{ episode: 12, started: [{ id: "a" }], bench: [] }, { episode: 13, started: [{ id: "c" }], bench: [{ id: "b" }] }] }), "c, b grey", "no team kept: the lineup that played last");
  const pick = (episode, castawayId) => ({ episode, castawayId });
  assert.equal(said({ picks: [pick(1, "a"), ...Array.from({ length: 6 }, (_, i) => pick(i + 2, "c")), pick(13, "w"), pick(14, "b")] }), "c, c, c, c, c, w", "in the order they were made, and never one past where you are");
  // Seen from an episode back it's as of there.
  assert.equal(said({ team: ["a", "b"] }, { cast, through: 11 }), "a, b grey");
  assert.equal(said({}), "");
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

// ---------- the table ----------

/** A game by who's where: "you:1 riley:2 bot:1". */
const at = (id, places, o = {}) =>
  game(places.split(" ").map((x, i) => (([who, n]) => row({ playerId: `${id}${i}`, userId: who.startsWith("bot") ? null : who, name: who, you: who === "you", bot: who.startsWith("bot"), place: Number(n) }))(x.split(":"))), { leagueId: id, ...o });
const ids = (xs) => xs.map((g) => g.leagueId).join(" ");

test("our games: two of us or more, the most of us first, then the longest, then as they were started; three columns, the ones played last", () => {
  const all = [at("short", "you:1 riley:2", { from: 4, to: 6, through: 5 }), at("mine", "you:1 bot:2"), at("long", "you:1 riley:2"), at("three", "you:1 riley:2 sam:3", { from: 5, to: 6, through: 5 }), at("draft", "you:1 riley:1", { drafting: true }), at("coop", "you:1 riley:1", { coop: {} }), at("later", "you:1 riley:1", { from: 6, through: 5 }), at("put away", "you:1 riley:2", { archived: true })];
  const xs = U.ours(all);
  assert.equal(ids(xs), "three long short");
  assert.equal(ids(U.columns(xs)), "three long short");
  const four = U.ours([at("a", "you:1 riley:2", { through: 6 }), at("b", "you:1 riley:2", { through: 3, to: 3 }), at("c", "you:1 riley:2", { through: 6 }), at("d", "you:1 riley:2", { through: 6, from: 2 })]);
  assert.equal(ids(four), "a c d b");
  assert.equal(ids(U.columns([...four].reverse())), "d c a", "the one that ended first goes, and the rest stay as they were");
});

test("down the table it's a medal table: alone in first, then 1sts, then 2nds; every game counts, on show or not; you before a friend on the same", () => {
  const people = ["you", "riley", "sam", "mo"].map((id) => ({ id, name: id, you: id === "you" }));
  const order = (...games) => U.inOrder(people, games).map((p) => p.id).join(" ");
  assert.equal(order(at("a", "you:1 riley:2 sam:3"), at("b", "you:2 riley:1 sam:3"), at("c", "you:1 riley:3 sam:1")), "you riley sam", "Sam's 1st is shared: Riley's alone in one, and mo's in none");
  assert.equal(order(at("a", "you:2 riley:1"), at("b", "you:1 riley:1 sam:1")), "riley you sam", "everybody level puts nobody ahead: Sam's in nothing else");
  assert.equal(order(at("a", "you:1 riley:1 bot:3")), "you riley", "level all the way: you first");
  assert.equal(order(at("a", "riley:1 sam:2")), "riley sam", "a table I'm not in");
});

test("a place with a bot over it says whose that is", () => {
  const say = (places) => U.botsSay(at("g", places), "Couch Cup", nth, (r) => r.name);
  assert.equal(say("you:1 riley:2 bot:3"), null);
  assert.equal(say("you:2 riley:3 botMax:1"), "botMax, a bot, is 1st in Couch Cup.");
  assert.equal(say("you:3 riley:4 botMax:1 botIvy:2"), "botMax and botIvy, both bots, are 1st and 2nd in Couch Cup.");
  assert.equal(say("you:3 riley:4 botMax:1 botIvy:1"), "botMax and botIvy, both bots, are 1st in Couch Cup.");
  assert.equal(say("riley:4 you:1 botA:2 botB:2 botC:2"), "Three bots are above riley in Couch Cup.");
  assert.equal(say("you:1 riley:1 bot:1"), null, "everybody level: nobody's over anybody");
});

test("you and a friend, game by game: who's above whom, and what only one of you plays", () => {
  const all = [at("solo", "you:3 bot:1 bot:2"), at("hers", "riley:1 sam:2"), at("a", "you:2 riley:1 sam:3"), at("b", "you:1 riley:2"), at("c", "you:1 riley:1 sam:3"), at("later", "you:1 riley:1", { from: 9, through: 5 })];
  const p = U.pairOf(all, "you", "riley");
  assert.deepEqual([p.you, p.them, p.level, p.onlyYou, p.onlyThem].map(ids), ["b", "a", "c", "solo", "hers"]);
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

test("a friend's number and night, read off your phone, are what theirs says", { timeout: 300000 }, () => {
  const w = world();
  const { ownLine } = jiti("../src/new/show/us/solo.tsx");
  let n = 0;
  for (const [id, g] of Object.entries(w.games)) {
    const [mine, theirs] = [g.views.conor.game, g.views.riley.game];
    if (mine.through !== theirs.through || !U.counting(mine)) continue;
    const seat = mine.table.find((r) => r.userId === "riley")?.playerId;
    if (!seat) continue;
    const [a, b] = [ownLine(showOf([mine]), U.asSeat(mine, seat)), ownLine(showOf([theirs]), theirs)];
    assert.deepEqual([a.place, a.says, a.night, a.held], [b.place, b.says, b.night, b.held], id);
    n++;
  }
  assert.ok(n > 9, `${n} of them`);
});

test("beside a game two of us are in: how far apart, whatever it counts, and never only how you did", { timeout: 300000 }, () => {
  const seat = (name, place, value, o = {}) => ({ name, place, value, lives: null, you: name === "You", bot: false, out: false, ...o });
  const field = (...xs) => xs.map((x) => seat(...x));
  assert.equal(U.apartOf("streak", field(["Riley", 1, 5], ["You", 2, 4], ["Sam", 3, 2])), "1 behind Riley");
  assert.equal(U.apartOf("points", field(["You", 1, 22], ["Riley", 2, 21])), "1 ahead of Riley");
  assert.equal(U.apartOf("points", field(["You", 1, 22], ["Sam", 1, 22], ["Riley", 3, 18])), "Level with Sam");
  assert.equal(U.apartOf("points", field(["Max", 1, 9, { bot: true }], ["You", 2, 6], ["Riley", 3, 5])), "3 behind Max, a bot");
  assert.equal(U.apartOf("points", field(["Max", 1, 9, { bot: true }], ["Riley", 1, 9], ["You", 3, 6])), "3 behind Riley", "one of us before a bot at the same place");
  assert.equal(U.apartOf("points", field(["You", 1, 3], ["Riley", 1, 3])), "All level");
  assert.equal(U.apartOf("weeks", field(["Riley", 1, 2], ["You", 2, 2])), "Behind Riley on points", "as many episodes won: what split them");
  assert.equal(U.apartOf("weeks", field(["You", 1, 2], ["Riley", 2, 2])), "Ahead of Riley on points");
  assert.equal(U.apartOf("streak", field(["Riley", 1, 5], ["You", 2, 4, { out: true }])), null, "out says so itself");
  assert.equal(U.apartOf("record", field(["Riley", 1, 5], ["You", 2, 4])), null, "head to head: its record, and who's next");
  const lives = (name, place, n) => [name, place, 0, { lives: n }];
  assert.equal(U.apartOf("points", field(lives("Riley", 1, 3), lives("You", 2, 2))), "1 life behind Riley");
  // And of every kind of game there is, against its own table.
  const w = world();
  const { gameLine } = jiti("../src/new/show/board.tsx");
  const { glanceOf } = jiti("../src/lib/game/glance.ts");
  for (const [id, x] of Object.entries(w.games)) {
    const g = x.views.conor.game;
    const me = g.table.find((r) => r.you);
    if (!U.counting(g) || g.over || !me || me.out || U.usIn(g).length < 2) continue;
    const gl = glanceOf(g);
    if (gl.you?.out || gl.design.value === "record") continue;
    const line = U.apartFrom(gameLine(showOf([g]), g, false).fact, g.table) ?? U.apartOf(gl.design.value, gl.field);
    if (process.env.LINES) console.log(`${id.padEnd(16)} ${gl.design.value.padEnd(8)} ${me.place}: ${line} | ${gameLine(showOf([g]), g, false).fact}`);
    const level = g.table.filter((r) => r.place === me.place).length > 1;
    assert.match(line ?? "", level ? /^(Level with|All level)|behind/ : me.place === 1 ? / ahead of |^Ahead of/ : / behind |^Level with|^Behind/, `${id}: ${line}`);
  }
});

test("at your own pace the plate names its game and what follows, in the order a run of them goes", { timeout: 300000 }, () => {
  const w = world();
  const { stripState } = jiti("../src/new/show/strip.tsx");
  const { thenWords } = jiti("../src/new/show/pick-words.ts");
  const from = Object.values(w.games).map((x) => x.views.conor.game).find((g) => g.pick);
  const pool = (id, name) => ({ ...from, leagueId: id, name, yourRole: "commissioner", over: false, archived: false, done: undefined, revealFirst: null, late: null, lateNext: null, ownPace: true, pace: { others: [], last: 13, team: null, draft: null }, catchUp: { week: 4, latest: 8 }, catchingUp: true, pick: { ...from.pick, episode: 4, pick: null, open: true } });
  const move = (id, name) => ({ kind: "pick", leagueId: id, leagueName: name, text: "Pick who stays", episode: 4, deadline: null, who: "you" });
  const [a, b, c] = [pool("a", "Pool Party"), pool("b", "Pick Two"), pool("c", "Called It")];
  // Home has Pick Two first.
  const s = stripState(showOf([a, b, c], { seenThrough: 3, moves: [move("b", "Pick Two"), move("a", "Pool Party"), move("c", "Called It")] }));
  assert.deepEqual([s.tone, s.todo.leagueId, s.todo.line, s.open.leagueId], ["due", "b", "Pick Two · until you start watching", "b"]);
  assert.equal(thenWords(s.todo.rest), "Then 2 more games: Pool Party and Called It");
  const one = stripState(showOf([a], { seenThrough: 3, moves: [move("a", "Pool Party")] }));
  assert.equal(one.todo.line, undefined, "one game: nobody has to be told which");
});

test("at your own pace with no team yet, that's the move everywhere, and nothing of yours is said to be set", { timeout: 300000 }, () => {
  const w = world();
  const { stripState } = jiti("../src/new/show/strip.tsx");
  const { runSteps } = jiti("../src/new/show/moves-run-store.tsx");
  const { glanceOf } = jiti("../src/lib/game/glance.ts");
  const P = jiti("../src/new/show/pace-plate.tsx");
  const from = Object.values(w.games).map((x) => x.views.conor.game).find((g) => g.lineup);
  const at = { ...from, leagueId: "f", name: "Fantasy league", yourRole: "commissioner", over: false, archived: false, done: undefined, revealFirst: null, late: null, lateNext: null, ahead: null, watching: null, ownPace: true, catchUp: { week: 1, latest: 13, along: [] } };
  // As the engine has it before a team: a lineup of nobody out of nobody, which it counts as set.
  const none = { ...at, lineup: { ...from.lineup, episode: 1, set: true, need: 0, starters: [], roster: [] }, pace: { others: [], last: 13, draft: null, team: { need: 5, pool: ["x"] } } };
  const words = showOf([none]).words;
  assert.deepEqual([P.movedIn(none), P.moveWordOf(none), P.moveLabel(none, "Ep 1", words)], [false, "team", "Pick your team"]);
  assert.equal(P.moveLabel(none, "Ep 1", { ...words, people: "Teams" }), "Pick your teams");
  const now = glanceOf(none, { next: 2 }).now;
  assert.deepEqual([now.state, now.title, now.editor], ["due", "Pick your team", null]);
  const s = stripState(showOf([none], { seenThrough: 0 }));
  assert.deepEqual([s.tone, s.title], ["due", "Pick your team"]);
  assert.deepEqual(runSteps(showOf([none], { seenThrough: 0 })), [], "no lineup to set in a run of moves");
  assert.deepEqual(P.teamlessFor(showOf([none]), 1).map((g) => g.leagueId), ["f"], "asked for on the way to its episode");
  assert.equal(P.teamlessFor(showOf([{ ...none, watching: 1 }]), 1).length, 0, "not once it's started");
  assert.equal(P.teamlessFor(showOf([none]), 2).length, 0, "nor on the way to another");
  // The show's Tonight is at your own pace from the first: it read as a show watched as it airs, "Before you watch · All set" over a team nobody had picked.
  const { startSituation } = jiti("../src/new/show/start-card.tsx");
  const tonight = showOf([none], { seenThrough: 0, following: true });
  const r = P.paceReveal(tonight);
  assert.deepEqual([r?.n, r?.moved, r?.games.map((g) => g.leagueId), P.teamsFirst(tonight, 1)?.leagueId], [1, false, ["f"], "f"]);
  assert.equal(startSituation(tonight, Date.now()), null);
  // With one at live pace here too, that one says what's next.
  const live = { ...from, leagueId: "l", yourRole: "player", over: false, archived: false, ownPace: false, pace: null, catchUp: null };
  assert.deepEqual([P.paceReveal(showOf([none, live])), P.teamsFirst(showOf([none, live]), 1)], [null, null]);
  assert.ok(startSituation(showOf([none, live], { seenThrough: 0, following: true }), Date.now()), "its own Before you watch");
  // Picked, and its first ones start: that is set.
  const team = { ...none, lineup: { ...from.lineup, episode: 1, set: true }, pace: { ...none.pace, team: null } };
  assert.deepEqual([P.movedIn(team), P.moveWordOf(team)], [true, "lineup"]);
  // A hat's to be drawn by whoever runs it: due of them, asked of nobody else.
  const hat = { ...none, lineup: null, pace: { ...none.pace, team: null, draft: "waiting", by: "hat" } };
  assert.deepEqual([P.movedIn(hat), P.moveLabel(hat, "Ep 1", words), P.teamlessFor(showOf([hat]), 1).length], [false, "Draw the teams", 1]);
  assert.equal(P.teamlessFor(showOf([{ ...hat, yourRole: "player" }]), 1).length, 0);
  // Bids: asked for till yours are in.
  const bids = { ...hat, pace: { ...hat.pace, draft: "live", by: "bids", yours: false } };
  assert.deepEqual([P.teamlessFor(showOf([bids]), 1).length, P.teamlessFor(showOf([{ ...bids, pace: { ...bids.pace, yours: true } }]), 1).length], [1, 0]);
});

test("a sheet's move is called what it asks, and the show's calls are a move of their own", { timeout: 300000 }, () => {
  const w = world();
  const P = jiti("../src/new/show/pace-plate.tsx");
  const from = Object.values(w.games).map((x) => x.views.conor.game).find((g) => g.pick);
  const words = showOf([from]).words;
  const sheet = (x, o = {}) => ({ ...from, pick: null, lineup: null, bingo: null, call: null, ownPace: true, catchUp: { week: 1, latest: 13, along: [] }, pace: null, sheet: { episode: 1, answered: 0, of: 3, finale: false, closesAt: null, behind: null, ...x }, ...o });
  const label = (g) => P.moveLabel(g, "Ep 1", words);
  assert.deepEqual([label(sheet({})), label(sheet({ of: 1 }))], ["Answer Ep 1's questions", "Answer Ep 1's question"]);
  assert.deepEqual([label(sheet({ rank: true, of: 1 })), label(sheet({ once: true, of: 2 })), label(sheet({ once: true, of: 1 }))], ["Rank who goes home", "Make your 2 season calls", "Make your season call"]);
  assert.equal(label(sheet({ bank: { balance: 500, staked: 0 } })), "Place your bets for Ep 1");
  const calls = (made) => sheet({}, { sheet: null, call: { epId: "", episode: 1, airsAt: null, open: true, call: null, available: [], made, of: 2, right: 0 } });
  assert.deepEqual([P.moveWordOf(calls(0)), P.movedIn(calls(0)), label(calls(0)), label(calls(1)), P.movedIn(calls(2))], ["calls", false, "Make your 2 calls for Ep 1", "Make 1 more call for Ep 1", true]);
});

test("a bingo card with no squares to deal it from yet isn't said to be there to tick", { timeout: 300000 }, () => {
  const g = world().games.card.views.conor.game;
  const { glanceOf } = jiti("../src/lib/game/glance.ts");
  const { pageModel } = jiti("../src/lib/game/game-page/model.ts");
  const at = (bingo) => ({ ...g, over: false, ownPace: true, bingo: { episode: 1, airsAt: "2026-09-01T00:00:00Z", open: true, ticked: 0, lines: 0, ...bingo } });
  const strip = (x) => pageModel(x, x.page, { words: showOf([x]).words, when: () => "", next: null, seen: 0 }).strip;
  assert.deepEqual([glanceOf(at({})).now.title, strip(at({})).title], ["Tick your card", "Your card for Episode 1"]);
  assert.deepEqual([glanceOf(at({ none: true })).now.title, glanceOf(at({ none: true })).now.sub], ["Your card", "Its squares aren't written yet"]);
  assert.deepEqual([strip(at({ none: true })).due, strip(at({ none: true })).kind === "bingo"], [false, false]);
});

test("at your own pace, somebody of yours to replace is said however many games there are and whatever kind: the bench fills a lineup, so nothing else would", { timeout: 300000 }, () => {
  const w = world();
  const { stripState, locksUnset } = jiti("../src/new/show/strip.tsx");
  const { thenWords } = jiti("../src/new/show/pick-words.ts");
  const kinds = Object.values(w.games).map((x) => x.views.conor.game);
  const lineup = kinds.find((g) => g.lineup && g.gameType === "active-roster"), outlast = kinds.find((g) => g.page.facts.scoreBy === "place" && !g.lineup);
  const paced = (from, id, name) => ({ ...from, leagueId: id, name, yourRole: "commissioner", over: false, archived: false, done: undefined, revealFirst: null, late: null, lateNext: null, ownPace: true, pace: { others: [], last: 13, team: null, draft: null }, catchUp: { week: 6, latest: 13 }, catchingUp: true, ...(from.lineup ? { lineup: { ...from.lineup, episode: 6, set: true, locked: false, captainless: false, starters: from.lineup.roster.slice(0, from.lineup.slots) } } : {}) });
  const pick = (g, text = "Replace Brady") => ({ kind: "pickup", leagueId: g.leagueId, leagueName: g.name, text, episode: 6, deadline: null, watch: true, drop: g.cast[0].id, drops: [g.cast[0].id], who: "you" });
  const cup = paced(lineup, "cup", "Winter Cup"), again = paced(lineup, "again", "Winter rewatch"), last = paced(outlast, "last", "Couch Cup");
  const at = (games, moves) => stripState(showOf(games, { seenThrough: 5, moves }));
  // Two lineups, somebody out in one: its name, and nothing's all set.
  let s = at([cup, again], [pick(again)]);
  assert.deepEqual([s.tone, s.title, s.todo.leagueId, s.todo.line, s.todo.out.length], ["due", "Replace Brady", "again", "Winter rewatch · until you start watching", 1]);
  s = at([cup, again], [pick(again), pick(cup, "Replace Rob")]);
  assert.deepEqual([s.todo.leagueId, thenWords(s.todo.rest)], ["again", "Then replace Rob · Winter Cup"]);
  // An Outlast asks nothing an episode, so there was no strip at all.
  s = at([last], [pick(last)]);
  assert.deepEqual([s.tone, s.title, s.todo.leagueId, s.todo.line], ["due", "Replace Brady", "last", undefined]);
  // One lineup by itself, as it was; and nobody out, all set.
  assert.deepEqual([at([cup], [pick(cup)]).title, at([cup, again], []).title], ["Replace Brady", "All set for Ep 6"]);
  // And watching the next one would fill it for you, so a reveal doesn't run straight on.
  assert.deepEqual([locksUnset(showOf([cup, again], { seenThrough: 5, moves: [pick(again)] }), 6), locksUnset(showOf([cup, again], { seenThrough: 5, moves: [] }), 6)], [true, false]);
});
