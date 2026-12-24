// A new release beside the live one keeps its cards in tables of its own (src/lib/server/ahead.ts): which statements go there, and which may write.
// scripts/dev-test/check-ahead.js holds the rest to a real database.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { onOwn } = jiti("../src/lib/server/ahead.ts");

test("what's said of the cards is said of its own, and only a write to them may write", () => {
  assert.equal(onOwn("SELECT 1 FROM leagues"), null, "anything else is the live database's, read-only");
  assert.equal(onOwn("UPDATE leagues SET state = $1"), null);
  assert.deepEqual(onOwn("\n  INSERT INTO game_cards AS c (league_id) SELECT x FROM leagues"), { text: "\n  INSERT INTO ahead_game_cards AS c (league_id) SELECT x FROM leagues", writes: true });
  assert.equal(onOwn("DELETE FROM game_cards d WHERE d.x IN (SELECT c.x FROM game_cards c)").text, "DELETE FROM ahead_game_cards d WHERE d.x IN (SELECT c.x FROM ahead_game_cards c)", "each time it's named");
  assert.equal(onOwn("UPDATE game_cards c SET view = NULL").writes, true);
  assert.deepEqual(onOwn("SELECT * FROM season_marks k"), { text: "SELECT * FROM ahead_season_marks k", writes: false });
  assert.equal(onOwn("UPDATE leagues SET x = 1 FROM game_cards c").writes, false, "a write to another table that reads them goes by the read-only door, which refuses it");
  assert.equal(onOwn("WITH d AS (DELETE FROM leagues RETURNING 1) INSERT INTO game_cards SELECT 1").writes, false);
});
