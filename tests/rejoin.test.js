// The lobby or room you were just in, to go back to (src/lib/rejoin.ts), from what /play keeps on the phone (src/play/keep.ts): when it's brought up, and when it isn't.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)), removeItem: (k) => void kept.delete(k) };
globalThis.window ??= globalThis;
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { backs } = jiti("../src/lib/rejoin.ts");
const K = jiti("../src/play/keep.ts");
const L = jiti("../src/lib/sports/lobbies.ts");

const HOUR = 3_600_000;
const game = (event, o = {}) => ({ event, league: "football/nfl", mode: "live", teams: [["Patriots", "002a5c"], ["Jets", "115740"]], starts: Date.now() - HOUR, ...o });
// (keep.ts holds what it's written for as long as the page does, so each has an id of its own.)
let n = 0;
const lobby = (event, o = {}) => ((id) => (K.writeRoom(id, { game: game(event, o), open: true, was: true }), id))(`lobby-${++n}`);
const fresh = () => kept.clear();
const ids = (now) => backs(now).map((b) => b.id);

test("a lobby you were in is there, by its game, straight in, and nothing of your points", () => {
  fresh();
  assert.deepEqual(backs(), []);
  const id = lobby("401");
  const [b, more] = backs();
  assert.equal(more, undefined);
  assert.deepEqual([b.id, b.event, b.open, b.title, b.what, b.href], [id, "401", true, "Rejoin the lobby", "Public lobby", "/play#join-401"]);
  assert.ok(!/\d/.test(b.title + b.what));
});

test("Leave takes it off, going back in is the same seat and puts it back", () => {
  fresh();
  const id = lobby("402");
  const { key } = K.readRoom(id);
  K.leftRoom(id);
  assert.deepEqual(ids(), []);
  assert.equal(K.lobbyFor("402", Date.now()), id);
  K.writeRoom(id, { was: true, left: false });
  assert.deepEqual(ids(), [id]);
  assert.equal(K.readRoom(id).key, key);
});

test("two lobbies of one game, by a friend's letters: one to go back to, the last they were in, and it's the one its address opens; leave that, and it's the other", async () => {
  fresh();
  const tick = () => new Promise((r) => setTimeout(r, 5));
  const first = lobby("407");
  await tick();
  const second = lobby("407");
  assert.deepEqual([ids(), K.lobbyFor("407", Date.now())], [[second], second]);
  await tick();
  K.leftRoom(second);
  assert.deepEqual([ids(), K.lobbyFor("407", Date.now())], [[first], first]);
  await tick();
  K.leftRoom(first);
  assert.deepEqual(ids(), []);
  assert.equal(K.lobbyFor("407", Date.now()), first, "still a seat of theirs, to go in again by");
});

test("never one you didn't get into, or that's been let go of", () => {
  fresh();
  K.writeRoom("lobby-x", { game: game("403"), open: true });
  K.leftRoom("lobby-y");
  assert.deepEqual(ids(), []);
  assert.equal(kept.has("gys-play:room:lobby-y"), false);
});

test("it's gone by itself: the game and the talk after it over, or a game played back that's been left", () => {
  fresh();
  const id = lobby("404", { starts: Date.now() - 4 * HOUR });
  assert.deepEqual(ids(), [id]);
  assert.deepEqual(ids(Date.now() + HOUR), []);
  fresh();
  const back = lobby("405", { mode: "back", starts: Date.now() - 90 * HOUR });
  assert.deepEqual(ids(), [back]);
  assert.deepEqual(ids(Date.now() + 3 * HOUR), []);
});

test("a friends' room in its own words, and not once its host's closed it", () => {
  fresh();
  K.writeRoom("KQRM", { game: game("406"), host: "Sam", was: true });
  assert.deepEqual(backs().map((b) => [b.title, b.what, b.href]), [["Rejoin Sam’s room", "Sam’s room", "/play#back-KQRM"]]);
  const night = (end, at) => kept.set("gys-play:night:KQRM", JSON.stringify({ night: { letters: "KQRM", end, at }, for: null }));
  night("left", Date.now());
  assert.equal(ids().length, 1);
  night("final", Date.now());
  assert.equal(ids().length, 1);
  night("early", Date.now());
  assert.equal(ids().length, 0);
  fresh();
  K.writeRoom("BCDF", { game: game("406"), own: true, was: true });
  assert.equal(backs()[0].title, "Rejoin your room");
});

test("two at once: the newest first, and no more than two", (t) => {
  fresh();
  let now = Date.now();
  t.mock.method(Date, "now", () => (now += 1000));
  const [a, b, c] = [lobby("407"), lobby("408"), lobby("409")];
  assert.deepEqual(ids(), [c, b]);
  K.writeRoom(a, {});
  assert.deepEqual(ids(), [a, c]);
});

test("gone over to the couch since, a button is the couch's; before it, the lobby's", () => {
  fresh();
  const at = Date.now();
  L.chooseWith("410", "couch", at - 1000);
  assert.equal(L.choseCouchSince("410", at), false);
  L.chooseWith("410", "couch", at + 1000);
  assert.equal(L.choseCouchSince("410", at, at + 2000), true);
  L.chooseWith("410", "all", at + 3000);
  assert.equal(L.choseCouchSince("410", at, at + 4000), false);
});
