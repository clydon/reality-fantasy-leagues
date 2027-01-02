// Who to root for on a game: lib/sports/night-root.ts.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { rootOn } = jiti("../src/lib/sports/night-root.ts");
const p = (id, points = null) => ({ id, name: `Player ${id}`, number: "8", photo: null, points });
const g = (people, side = null) => ({ people, side });

test("whoever's in the most of your games", () => {
  assert.deepEqual(rootOn([g([p("a"), p("b")]), g([p("b")]), g([], "home")]), { kind: "player", who: p("b"), games: 2 });
});
test("of two the same, whoever's scored you more in it; then your own order", () => {
  assert.equal(rootOn([g([p("a", 3), p("b", 11)])]).who.id, "b");
  assert.equal(rootOn([g([p("a"), p("b")])]).who.id, "a");
});
test("somebody twice in one game is one game", () => {
  assert.equal(rootOn([g([p("a"), p("a")]), g([p("b")]), g([p("b")])]).who.id, "b");
});
test("a side, where it's in more of them than anybody is", () => {
  assert.deepEqual(rootOn([g([], "home"), g([], "home"), g([p("a")])]), { kind: "side", id: "home", games: 2 });
  assert.equal(rootOn([g([], "home"), g([p("a")])]).kind, "player");
});
test("said both ways, neither", () => {
  assert.equal(rootOn([g([], "home"), g([], "away")]), null);
  assert.equal(rootOn([g([], "home"), g([], "away"), g([], "home")]).id, "home");
});
test("nothing of yours on it, nobody", () => assert.equal(rootOn([g([])]), null));
