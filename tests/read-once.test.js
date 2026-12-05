// readOnce (src/lib/server/read-once.ts, BACKLOG 343): the same plain SELECT is asked once; a write, or a SELECT that does
// something (locks rows, takes an advisory lock, moves a sequence, sets a setting), goes through every time and forgets the
// reads so far. A fake database counts what reaches it. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { readOnce, isPlainRead } = jiti("../src/lib/server/read-once.ts");

function fakeDb() {
  const sent = [];
  return { sent, query: async (text, values) => (sent.push([typeof text === "string" ? text : text.text, values]), { rows: [{ n: sent.length }], rowCount: 1 }) };
}

test("the same plain SELECT is asked once, and each caller gets its own copy", async () => {
  const db = fakeDb();
  const once = readOnce(db);
  const a = await once.query("SELECT * FROM seasons WHERE id = $1", [1]);
  const b = await once.query("SELECT * FROM seasons WHERE id = $1", [1]);
  assert.equal(db.sent.length, 1);
  assert.deepEqual(a.rows, b.rows);
  a.rows[0].n = 99;
  assert.equal(b.rows[0].n, 1);
  await once.query("SELECT * FROM seasons WHERE id = $1", [2]);
  assert.equal(db.sent.length, 2);
});

test("a write goes through and forgets the reads so far", async () => {
  const db = fakeDb();
  const once = readOnce(db);
  await once.query("SELECT 1");
  await once.query("UPDATE leagues SET state = $1", [{}]);
  await once.query("SELECT 1");
  assert.equal(db.sent.length, 3);
});

const acting = [
  ["FOR UPDATE", "SELECT state FROM leagues WHERE id = $1 FOR UPDATE"],
  ["FOR NO KEY UPDATE", "SELECT state FROM leagues WHERE id = $1 FOR NO KEY UPDATE"],
  ["FOR SHARE", "select state from leagues where id = $1 for share"],
  ["FOR KEY SHARE", "SELECT state FROM leagues WHERE id = $1\n  FOR KEY SHARE SKIP LOCKED"],
  ["pg_advisory_lock", "SELECT pg_advisory_lock($1)"],
  ["pg_advisory_xact_lock", "SELECT pg_advisory_xact_lock(hashtext($1))"],
  ["pg_try_advisory_lock", "SELECT pg_try_advisory_lock($1) AS got"],
  ["nextval", "SELECT nextval('league_changes_id_seq')"],
  ["setval", "SELECT setval('league_changes_id_seq', 10)"],
  ["set_config", "SELECT set_config('app.user', $1, true)"],
];
for (const [what, sql] of acting) {
  test(`a SELECT with ${what} goes through every time, and forgets the reads so far`, async () => {
    assert.equal(isPlainRead(sql), false);
    const db = fakeDb();
    const once = readOnce(db);
    await once.query("SELECT 1");
    await once.query(sql, ["x"]);
    await once.query(sql, ["x"]);
    await once.query("SELECT 1");
    assert.equal(db.sent.length, 4);
  });
}

test("words that only look like one are still reads", () => {
  assert.equal(isPlainRead("SELECT format, updated_at FROM seasons"), true);
  assert.equal(isPlainRead("SELECT id FROM leagues WHERE name = 'for update'"), false, "a quoted phrase errs on the side of a write");
  assert.equal(isPlainRead("SELECT next_value, settings FROM t"), true);
  assert.equal(isPlainRead("  select 1"), true);
  assert.equal(isPlainRead("WITH x AS (SELECT 1) SELECT * FROM x"), false);
});
