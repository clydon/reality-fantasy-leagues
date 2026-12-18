// Migration 0479's room versions checked on a database (room-versions.js): every trigger, in one transaction that's rolled back, so
// nothing it writes stays. scripts/rehearse-migrations.js runs it on the rehearsal branch (CHECK_DATABASE_URL, the branch's string,
// never printed); alone it uses .env.local's database, which must be on this machine.
//   node scripts/dev-test/check-room-versions.js
// Prints a line a check and the database's host; exits 1 on any failure.
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const { Pool } = require("pg");
const { checkRooms } = require("./room-versions");

const fromRehearsal = !!process.env.CHECK_DATABASE_URL;
const url = process.env.CHECK_DATABASE_URL || process.env.AUTH_DATABASE_URL || "";
if (!url) throw new Error("no database: set CHECK_DATABASE_URL (a rehearsal branch's) or AUTH_DATABASE_URL in .env.local");
const host = new URL(url).hostname;
if (!fromRehearsal && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(host)) throw new Error("alone, check-room-versions runs on a local database only");

let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`[room versions] ${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

(async () => {
  const pool = new Pool({ connectionString: url, max: 1 });
  const c = await pool.connect();
  console.log(`[room versions] on ${host.split(".")[0]}, rolled back at the end`);
  try {
    await c.query("BEGIN");
    const ran = await checkRooms(c, check, (line) => console.log(`[room versions] note  ${line}`));
    if (!ran) failures++;
  } catch (e) {
    check(false, "threw", e.message);
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
  console.log(failures ? `[room versions] ${failures} FAILED` : "[room versions] all passed");
  process.exitCode = failures ? 1 : 0;
})();
