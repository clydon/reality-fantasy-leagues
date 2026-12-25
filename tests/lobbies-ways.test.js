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

test("no other sport has one, whoever's in its watch along", () => {
  assert.deepEqual(L.onNow([g("n", { league: "basketball/nba" })], { lobbies: open(), couchIn: () => ["Mo"] }), []);
});

test("asked for only while a football game's on or about to be", () => {
  const now = 10_000_000;
  const at = (min, o = {}) => [g("1", { at: now + min * 60_000, moment: "pre", ...o })];
  assert.equal(L.worthAsking(at(30), now), true);
  assert.equal(L.worthAsking(at(90), now), false);
  assert.equal(L.worthAsking(at(30, { league: "basketball/nba" }), now), false);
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
    kept.set("gys.with", "not json");
    assert.equal(L.chosenWith("1", 2000), null);
  } finally {
    delete global.window;
  }
});
