// What a season's facts read (src/lib/server/season-stats.ts seasonFactsFor): its rulebook once, for the moments' names and the phases
// alike (release 2's review: the same row was read twice in a row, 28 ms each). A stand-in for the pool, so no database is needed.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
process.env.AUTH_DATABASE_URL ||= "postgres://nobody@127.0.0.1:1/none"; // never connected: every query below is answered here
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { rulebookFor } = require("../src/lib/game/formats/blocks/index.js");
const { formatFor } = require("../src/lib/game/formats/index.js");

const SEASON = "11111111-1111-4111-8111-111111111111";
const stored = { id: "r1", owner_kind: "season", season_id: SEASON, reader: "builtin", blocks: rulebookFor("survivor", formatFor("survivor").data).blocks, compiled: null, aliases: null, phase_starts: { merged: 7 } };

test("someone who only watches: the season's rulebook is read once, and its phases come from the same row", async () => {
  const { pool } = jiti("../src/lib/server/db.ts");
  const { seasonFactsFor } = jiti("../src/lib/server/season-stats.ts");
  const { inRequest } = jiti("../src/lib/server/request-once.ts");
  const was = pool.query;
  let books = 0;
  pool.query = async (sql) => {
    if (/SELECT \* FROM rulebooks WHERE owner_kind='season'/.test(sql)) return books++, { rows: [stored] };
    return { rows: [], rowCount: 0 };
  };
  try {
    const f = await inRequest(() => seasonFactsFor({ id: "u1" }, SEASON, null));
    assert.ok(f.book.blocks);
    assert.equal(books, 1);
  } finally {
    pool.query = was;
  }
});
