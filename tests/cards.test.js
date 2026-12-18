// Cards (docs/PLAN-settle-once.md step 3): the versions migration 0480's triggers move, each row of Appendix A written and then rewritten
// unchanged (scripts/dev-test/card-versions.js, which the Neon rehearsal runs too), in one transaction that's rolled back, on the local
// database only (skipped without one). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local"), quiet: true });

const DB = process.env.AUTH_DATABASE_URL || "";
const LOCAL = /^postgres(ql)?:\/\/[^@]*@(localhost|127\.0\.0\.1)(:\d+)?\//.test(DB);

test("card versions: what moves a game's, a season's and a person's, and what doesn't (rolled back)", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const { Pool } = require("pg");
  const { checkCards } = require("../scripts/dev-test/card-versions");
  const pool = new Pool({ connectionString: DB, max: 1 });
  let c;
  try {
    c = await pool.connect();
  } catch (e) {
    await pool.end();
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  }
  try {
    await c.query("BEGIN");
    const failed = [];
    const ran = await checkCards(c, (ok, what, detail) => ok || failed.push(`${what} (${detail})`), (line) => t.diagnostic(line));
    if (!ran) return t.skip("nothing to check it on here");
    assert.deepEqual(failed, []);
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
});
