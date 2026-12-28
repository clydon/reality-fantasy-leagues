// What a lobby says wherever there are several to choose from (src/lib/lobbies.ts, docs/PLAN-lobbies.md): how many it's with, never a nought, in what order, and where each goes. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const L = jiti("../src/lib/lobbies.ts");
const { depthOf, upFrom } = jiti("../src/new/routes.ts");

const tile = (more = {}) => ({ kind: "few", name: "Pick 3", line: "Pick any three. Most points wins", group: "episode", needs: "name", open: true, playing: 0, seats: { people: 0, bots: 5, of: 10 }, who: [], you: null, watch: null, closes: null, yours: null, ...more });

test("how many you'd be with: whoever's in its seats, and past ten over all its lobbies, everybody who's really playing", () => {
  assert.equal(L.howMany(tile()), 5);
  assert.equal(L.howMany(tile({ playing: 7, seats: { people: 7, bots: 0, of: 10 } })), 7);
  assert.equal(L.howMany(tile({ playing: 10, seats: { people: 0, bots: 5, of: 10 } })), 5);
  assert.equal(L.howMany(tile({ playing: 23, seats: { people: 3, bots: 2, of: 10 } })), 23);
  assert.equal(L.howMany(tile({ playing: 128, seats: null })), 128);
  assert.equal(L.howMany(tile({ open: "soon", playing: 40 })), 0);
  assert.equal(L.howMany(tile({ kind: "watch", seats: null, watch: { here: 3, before: 41, comments: null } })), 3);
  assert.deepEqual([1, 2].map(L.others), ["other", "others"]);
});
test("whoever was there before you, else that night's comments, else nothing", () => {
  assert.equal(L.beforeYou({ here: 0, before: 41, comments: 1204 }), "41 before you");
  assert.equal(L.beforeYou({ here: 0, before: 0, comments: 1204 }), "1,204 comments from that night");
  assert.equal(L.beforeYou({ here: 0, before: 0, comments: null }), null);
});
test("What happens next? goes to the top, then Pick 3, then the Elimination pool, and the rest as they came", () => {
  assert.deepEqual(L.inOrder(["bank", "few", "trivia", "pot", "see"], (x) => x), ["see", "few", "pot", "bank", "trivia"]);
});
test("a lobby is up to its show's, on its episode, and a show's to where they're found", () => {
  const door = L.lobbyPaths.door("s1", "few", { episode: 3 });
  assert.equal(door, "/lobbies/show/s1/few?episode=3");
  assert.equal(upFrom(door), "/lobbies/show/s1?episode=3");
  assert.equal(upFrom(L.lobbyPaths.show("s1"), { signedIn: false }), "/front");
  assert.equal(upFrom(L.lobbyPaths.show("s1")), "/games");
  assert.ok(depthOf(door) > depthOf(L.lobbyPaths.show("s1")));
  assert.equal(L.lobbyPaths.show("s1", { friends: true }), "/lobbies/show/s1?with=friends");
});
