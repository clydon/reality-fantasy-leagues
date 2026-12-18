// Migration 0480's versions checked on a database (card-versions.js): a write of each row of the plan's Appendix A, then the same row
// rewritten unchanged, in one transaction that's rolled back, so nothing it writes stays. scripts/rehearse-migrations.js runs it on the
// rehearsal branch (CHECK_DATABASE_URL, the branch's string, never printed); alone it uses .env.local's database, which must be on this
// machine.
//   node scripts/dev-test/check-card-versions.js [--cost]
// Prints a line a check and the database's host; exits 1 on any failure. --cost also measures what the triggers add to an ordinary write
// (a game's state saved changed and unchanged, an answer, a seat's mark), each 200 times with them and without, rolled back too.
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const { Pool } = require("pg");
const { checkCards } = require("./card-versions");

const fromRehearsal = !!process.env.CHECK_DATABASE_URL;
const url = process.env.CHECK_DATABASE_URL || process.env.AUTH_DATABASE_URL || "";
if (!url) throw new Error("no database: set CHECK_DATABASE_URL (a rehearsal branch's) or AUTH_DATABASE_URL in .env.local");
const host = new URL(url).hostname;
if (!fromRehearsal && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(host)) throw new Error("alone, check-card-versions runs on a local database only");

let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`[card versions] ${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

/** Each write 200 times with 0480's triggers and without (DISABLE TRIGGER inside the transaction), in ms a write. The writes go round
 *  the twenty biggest games, so no one row is rewritten so often inside the one transaction that its versions slow it down. */
async function cost(c) {
  const { rows: games } = await c.query(
    `SELECT DISTINCT ON (l.id) l.id, m.user_id, m.player_id, octet_length(l.state::text) AS bytes, l.state FROM leagues l
       JOIN league_memberships m ON m.league_id = l.id WHERE m.player_id IS NOT NULL ORDER BY l.id`
  );
  games.sort((a, b) => b.bytes - a.bytes);
  const some = games.slice(0, 20);
  let n = 0;
  const at = () => some[n % some.length];
  const writes = [
    ["a game's state saved, changed", () => (n++, c.query("UPDATE leagues SET state = $1, updated_at = now() WHERE id = $2", [JSON.stringify({ ...at().state, ztCost: n }), at().id]))],
    ["a game's state saved, unchanged", () => (n++, c.query("UPDATE leagues SET state = state, updated_at = now() WHERE id = $1", [at().id]))],
    ["an answer saved", () => (n++, c.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer) VALUES ($1, $2, 'ztcost', 1, $3) ON CONFLICT (league_id, player_id, question, episode) DO UPDATE SET answer = EXCLUDED.answer, updated_at = now()", [at().id, at().player_id, JSON.stringify(n)]))],
    ["a seat's mark", () => (n++, c.query("UPDATE league_memberships SET results_seen_through = $3 WHERE league_id = $1 AND user_id = $2", [at().id, at().user_id, n % 30]))],
  ];
  const tables = ["leagues", "game_answers", "league_memberships"];
  const time = async (fn) => {
    const t = performance.now();
    for (let i = 0; i < 200; i++) await fn();
    return (performance.now() - t) / 200;
  };
  const kb = some.map((g) => g.bytes / 1024);
  console.log(`[card versions] cost, round ${some.length} games (${Math.round(Math.min(...kb))} to ${Math.round(Math.max(...kb))} KB of state), ms a write:`);
  for (const [what, fn] of writes) {
    await fn();
    const on = await time(fn);
    for (const t of tables) await c.query(`ALTER TABLE ${t} DISABLE TRIGGER USER`);
    const off = await time(fn);
    for (const t of tables) await c.query(`ALTER TABLE ${t} ENABLE TRIGGER USER`);
    console.log(`[card versions]   ${what}: ${on.toFixed(2)} with the triggers, ${off.toFixed(2)} without (+${(on - off).toFixed(2)})`);
  }
}

(async () => {
  const pool = new Pool({ connectionString: url, max: 1 });
  const c = await pool.connect();
  console.log(`[card versions] on ${host.split(".")[0]}, rolled back at the end`);
  try {
    await c.query("BEGIN");
    const ran = await checkCards(c, check, (line) => console.log(`[card versions] note  ${line}`));
    if (!ran) failures++;
    if (ran && process.argv.includes("--cost")) await cost(c);
  } catch (e) {
    check(false, "threw", e.message);
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
  console.log(failures ? `[card versions] ${failures} FAILED` : "[card versions] all passed");
  process.exitCode = failures ? 1 : 0;
})();
