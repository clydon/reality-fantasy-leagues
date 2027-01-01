// The ways into a public lobby from inside the app (src/lib/sports/lobbies.ts): which games stand, in what order, and what's said.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const L = jiti("../src/lib/sports/lobbies.ts");

const NFL = "football/nfl";
const g = (id, o = {}) => ({ id, league: NFL, at: 1000, moment: "on", away: { id: `${id}a` }, home: { id: `${id}h` }, ...o });
const open = (...games) => ({ open: true, games: games.map(([event, here]) => ({ league: NFL, event, here, href: `/play#join-${event}` })) });
const nobody = () => [];

test("closed, and nothing of it shows, the couch's own watch along among it", () => {
  assert.deepEqual(L.onNow([g("1")], { lobbies: { open: false, games: [] }, couchIn: () => ["Rose"] }), []);
  assert.deepEqual(L.onNow([g("1")], { lobbies: undefined, couchIn: nobody }), []);
});

test("a football game that's on, somebody in it or not; nothing said of how many till there are", () => {
  const [a, b] = L.onNow([g("1"), g("2")], { lobbies: open(["2", 12]), couchIn: nobody });
  assert.deepEqual([a.game.id, a.here, a.href], ["2", 12, "/play#join-2"]);
  assert.deepEqual([b.game.id, b.here, b.href], ["1", null, "/play#join-1"]);
  assert.deepEqual(L.onNow([g("1", { moment: "pre" }), g("2", { moment: "since" }), g("3", { moment: "over" })], { lobbies: open(), couchIn: nobody }), []);
});

test("the couch's first, then my team's, then the fullest", () => {
  const all = [g("full"), g("mine"), g("couch"), g("small")];
  const order = L.onNow(all, { lobbies: open(["full", 90], ["small", 3]), couchIn: (_, e) => (e === "couch" ? ["Rose"] : []), mine: new Set([`${NFL}|mineh`]) }).map((x) => x.game.id);
  assert.deepEqual(order, ["couch", "mine", "full", "small"]);
});

test("one that's up keeps its place as the numbers move; the couch still comes first", () => {
  const all = [g("a"), g("b"), g("c")];
  const order = (o) => L.onNow(all, { lobbies: open(["b", 9], ["a", 8], ["c", 20]), couchIn: nobody, ...o }).map((x) => x.game.id);
  assert.deepEqual(order({}), ["c", "b", "a"]);
  assert.deepEqual(order({ up: ["a", "b"] }), ["a", "b", "c"]);
  assert.deepEqual(order({ up: ["a", "b"], couchIn: (_, e) => (e === "b" ? ["Mo"] : []) }), ["b", "a", "c"]);
});

test("basketball and hockey have them too, and no sport the party's page can't play, whoever's in its watch along", () => {
  const on = (league) => L.onNow([g("n", { league })], { lobbies: open(), couchIn: () => ["Mo"] }).length;
  assert.deepEqual(["basketball/nba", "hockey/nhl", "baseball/mlb", "basketball/wnba", "football/college-football"].map(on), [1, 1, 0, 0, 0]);
});

test("on Home whichever show you're on: a football game always, another sport's only with somebody in it or your team", () => {
  const nba = (id, o) => g(id, { league: "basketball/nba", ...o });
  const band = (games, o = {}) => L.bandOf(L.onNow(games, { lobbies: open(...(o.in ?? [])), couchIn: o.couchIn ?? nobody, mine: o.mine, back: o.back }), o)?.game.id ?? null;
  assert.equal(band([nba("a"), nba("b")]), null, "on every night of the week");
  assert.equal(band([nba("a"), g("f")]), "f");
  assert.equal(band([nba("a"), nba("b")], { mine: new Set(["basketball/nba|bh"]) }), "b");
  assert.equal(band([nba("a"), nba("b")], { couchIn: (_, e) => (e === "b" ? ["Rose"] : []) }), "b");
  assert.equal(band([nba("a"), nba("b")], { back: new Set(["a"]) }), "a");
  const some = L.onNow([nba("a"), nba("b")], { lobbies: { open: true, games: [{ league: "basketball/nba", event: "b", here: 3, href: "/play#join-b" }] }, couchIn: nobody });
  assert.equal(L.bandOf(some)?.game.id, "b");
});

test("asked for only while a game that could have one is on or about to be", () => {
  const now = 10_000_000;
  const at = (min, o = {}) => [g("1", { at: now + min * 60_000, moment: "pre", ...o })];
  assert.equal(L.worthAsking(at(30), now), true);
  assert.equal(L.worthAsking(at(90), now), false);
  assert.equal(L.worthAsking(at(30, { league: "basketball/nba" }), now), true);
  assert.equal(L.worthAsking(at(30, { league: "baseball/mlb" }), now), false);
  assert.equal(L.worthAsking(at(-60, { moment: "on" }), now), true);
  assert.equal(L.worthAsking(at(-300, { moment: "over" }), now), false);
});

test("who's in, in words", () => {
  assert.equal(L.couchLine(["Rose", "Mo"]), "Rose and Mo are in");
  assert.equal(L.couchLine(["Rose"]), "Rose is in");
  assert.equal(L.couchLine(["Rose", "Mo", "Kim", "Dev"]), "Rose, Mo and 2 more are in");
  assert.equal(L.couchLine([]), "Nobody’s in yet");
});

test("which game, and where it is only as its clock may be said", () => {
  assert.equal(L.gameLine("Vikings at Lions", "4:12 left · 2nd"), "Vikings at Lions, 2nd quarter");
  assert.equal(L.gameLine("Vikings at Lions", "Halftime"), "Vikings at Lions, halftime");
  assert.equal(L.gameLine("Vikings at Lions", "End of the 3rd"), "Vikings at Lions, end of the 3rd");
  assert.equal(L.gameLine("Vikings at Lions", "3:10 left · overtime"), "Vikings at Lions, overtime");
  assert.equal(L.gameLine("Vikings at Lions", null), "Vikings at Lions");
  assert.equal(L.gameLine("Oilers at Kings", "4:12 left · 2nd", "hockey/nhl"), "Oilers at Kings, 2nd period");
});

test("chosen once a game, for that game's night", () => {
  const kept = new Map();
  global.window = { localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) } };
  try {
    L.chooseWith("1", "all", 1000);
    assert.equal(L.chosenWith("1", 2000), "all");
    assert.equal(L.chosenWith("2", 2000), null);
    assert.equal(L.chosenWith("1", 1000 + 40 * 3600_000), null);
    L.keepOpen(true, 1000);
    assert.equal(L.keptOpen(2000), true);
    assert.equal(L.keptOpen(1000 + 9 * 24 * 3600_000), false);
    L.keepOpen(false);
    assert.equal(L.keptOpen(2000), false);
    L.chooseWith("3", "room", 1000);
    assert.equal(L.chosenWith("3", 2000), "room");
    L.chooseWith("4", "couch", 1000);
    L.forgetWith("3", 2000);
    assert.deepEqual([L.chosenWith("3", 2000), L.chosenWith("4", 2000)], [null, "couch"], "left: that one asks again, and no other");
    L.forgetWith("none", 2000);
    kept.set("gys.with", "not json");
    assert.equal(L.chosenWith("1", 2000), null);
  } finally {
    delete global.window;
  }
});

test("a private room's opened by a tap on our own sheet: for that game, once, and not for long", () => {
  const kept = new Map();
  global.window = { localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) } };
  try {
    assert.equal(L.roomHref("401873137"), "/play#start-401873137");
    assert.equal(L.askedRoom("1", 1000), false, "the address by itself asks for nothing");
    L.askRoom("1", 1000);
    assert.equal(L.askedRoom("2", 2000), false, "another game");
    assert.equal(L.askedRoom("1", 2000), true);
    assert.equal(L.askedRoom("1", 2000), true, "looked at is not used");
    assert.equal(L.askedRoom("1", 1000 + 5 * 60_000), false, "too long ago");
    assert.equal(L.askedRoom("1", 500), false, "a clock that went back");
    L.usedRoom();
    assert.equal(L.askedRoom("1", 2000), false, "once");
    for (const bad of ["not json", "null", "{}", '["1"]', '["1","x"]']) {
      kept.set("gys.start", bad);
      assert.equal(L.askedRoom("1", 2000), false, bad);
    }
    // Which couch the hub shows is another thing, kept by another name (data.ts): said or taken back, this never touches it.
    kept.set("gys.couch", "the-one-you-chose");
    L.keepCouch(true);
    assert.equal(L.keptCouch(), true);
    assert.equal(kept.get("gys.couch"), "the-one-you-chose");
    L.keepCouch(false);
    assert.equal(L.keptCouch(), false);
    assert.equal(kept.get("gys.couch"), "the-one-you-chose");
  } finally {
    delete global.window;
  }
});

test("the room this phone has open for a game is its own, live, and tonight's", () => {
  const kept = new Map();
  global.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  try {
    const K = jiti("../src/play/keep.ts");
    const game = { event: "401873137", league: NFL, mode: "live", starts: 1, teams: [["Broncos", ""], ["Raiders", ""]] };
    const now = Date.now();
    K.writeRoom("BCDF", { key: "k", game });
    assert.equal(K.ownRoom(game.event, now), "", "a friend's, come into by its letters");
    K.writeRoom("GHJK", { key: "k", game: { ...game, mode: "back" }, own: true });
    assert.equal(K.ownRoom(game.event, now), "", "a replay of it");
    K.writeRoom("LMNP", { key: "k", game, own: true });
    assert.equal(K.ownRoom(game.event, now), "LMNP");
    assert.equal(K.ownRoom("401873138", now), "", "another game");
    assert.equal(K.ownRoom(game.event, now + 9 * 3600_000), "", "last night's");
    K.writeRoom("LMNP", { own: false });
    assert.equal(K.ownRoom(game.event, now), "", "closed");
  } finally {
    delete global.localStorage;
  }
});
