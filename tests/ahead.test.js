// A new release beside the live one keeps its cards in tables of its own (src/lib/server/ahead.ts): which statements go there, and which may write.
// scripts/dev-test/check-ahead.js holds the rest to a real database.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { onOwn, besidePool } = jiti("../src/lib/server/ahead.ts");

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

test("it waits for a connection as long as one takes, which the live server's own don't", async () => {
  const { EventEmitter } = require("events");
  // One that takes longer to open than anybody on the live server would wait, as it did with a new release on what's left of a small machine (5.60).
  class Slow extends EventEmitter {
    connection = { stream: { destroy: () => this.gone?.(new Error("cut off")) } };
    connect(cb) { this.gone = cb; this.opens = setTimeout(() => cb(), 120); }
    query(text, values, cb) { setImmediate(() => (cb ?? values)(null, { rows: [{ text }] })); }
    end(cb) { clearTimeout(this.opens); setImmediate(() => cb?.()); }
    ref() {}
    unref() {}
  }
  const config = { Client: Slow, connectionTimeoutMillis: 40 };
  await assert.rejects(new (require("pg").Pool)(config).query("SELECT 1"), /timeout/, "with the live one's wait it's what the release said");
  const p = besidePool(config);
  // More at once than it has connections, so most of them wait for one that's in use as well.
  assert.equal((await Promise.all(Array.from({ length: 12 }, () => p.query("SELECT 1")))).length, 12);
  assert.equal((await p.query("INSERT INTO game_cards (league_id) SELECT 1")).rows[0].text, "INSERT INTO ahead_game_cards (league_id) SELECT 1", "and so do its own tables'");
  await p.end();
});
