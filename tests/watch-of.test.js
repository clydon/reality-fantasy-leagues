// The page before you start watching, known by its address (src/new/routes.ts watchOf): a game opened from its Change goes back to it.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { paths } = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } })("../src/new/routes.ts");

test("only that show's own, with its episode", () => {
  assert.equal(paths.watchOf(paths.watch("s1", 9), "s1"), 9);
  assert.equal(paths.watchOf("/show/s1/tonight?page=watch&ep=9&lobby=x", "s1"), 9);
  assert.equal(paths.watchOf(paths.watch("s1"), "s1"), 0, "your next one, unnamed");
  assert.equal(paths.watchOf(paths.watch("s1", 9), "s2"), null);
  assert.equal(paths.watchOf("/show/s1/tonight", "s1"), null);
  assert.equal(paths.watchOf(paths.reveal("s1", 9), "s1"), null);
  assert.equal(paths.watchOf("/show/s1/games", "s1"), null);
  assert.equal(paths.watchOf(null, "s1"), null);
});
