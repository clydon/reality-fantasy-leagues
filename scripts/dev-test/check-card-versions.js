// Migration 0480's versions checked on a database (card-versions.js): a write of each row of the plan's Appendix A, then the same row
// rewritten unchanged, in one transaction that's rolled back, so nothing it writes stays. scripts/rehearse-migrations.js runs it on the
// rehearsal branch (CHECK_DATABASE_URL, the branch's string, never printed); alone it uses .env.local's database, which must be on this
// machine.
//   node scripts/dev-test/check-card-versions.js
//   node scripts/dev-test/check-card-versions.js --cost --db=restore_cards_<name>
// Prints a line a check and the database's host; exits 1 on any failure. --cost also measures what the triggers add to an ordinary write
// (a game's state saved changed and unchanged, an answer, a seat's mark), each 200 times with them and without, each write its own
// transaction (0480 makes a write's versions as it commits, so its cost is the commit's too), on twenty zt- games it makes after the
// checks, each holding a copy of one of the twenty biggest played games' states (so a write compares a state the size production's
// are), removed after with their versions. Measuring "without" disables the triggers on leagues, game_answers and league_memberships
// (put back after), which stops every other writer's versions meanwhile: so --cost runs only on a throwaway copy made for it, named
// restore_cards_<name> (CREATE DATABASE restore_cards_<name> TEMPLATE rfl_nights, dropped after), never the shared local database or a
// rehearsal branch.
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const { Pool } = require("pg");
const { checkCards } = require("./card-versions");

const fromRehearsal = !!process.env.CHECK_DATABASE_URL;
const costing = process.argv.includes("--cost");
const dbName = process.argv.find((a) => a.startsWith("--db="))?.slice(5) ?? "";
if (costing && (fromRehearsal || !/^restore_cards_\w+$/.test(dbName)))
  throw new Error("--cost runs only on a throwaway copy made for it (--db=restore_cards_<name>): it locks the tables it measures till the rollback");
let url = process.env.CHECK_DATABASE_URL || process.env.AUTH_DATABASE_URL || "";
if (!url) throw new Error("no database: set CHECK_DATABASE_URL (a rehearsal branch's) or AUTH_DATABASE_URL in .env.local");
const host = new URL(url).hostname;
if (!fromRehearsal && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(host)) throw new Error("alone, check-card-versions runs on a local database only");
if (costing) {
  const u = new URL(url);
  u.pathname = `/${dbName}`;
  url = u.toString();
}

let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`[card versions] ${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

/** Each write 200 times with 0480's triggers and without (DISABLE TRIGGER, put back after), in ms a write, each its own transaction (its
 *  commit included: where 0480 makes its versions). The writes go round twenty zt- games made here (a zt- person's seat in each, and a
 *  copy of one of the twenty biggest states of games with a seat), so nobody's own game is written; they go after, with their versions.
 *  Commits don't wait for the disk here (synchronous_commit off, this connection only), so a disk's flush doesn't drown the difference. */
async function cost(pool) {
  const c = await pool.connect();
  const tables = ["leagues", "game_answers", "league_memberships"];
  const some = [];
  let user = null;
  try {
    await c.query("SET synchronous_commit = off");
    await costOn(c, some, (u) => (user = u), tables);
  } finally {
    for (const t of tables) await c.query(`ALTER TABLE ${t} ENABLE TRIGGER USER`).catch(() => {});
    // The games (their seats and answers go with them), the person, then the versions those deletes moved.
    const ids = some.map((g) => g.id);
    await c.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [ids]);
    if (user) await c.query('DELETE FROM "user" WHERE id = $1', [user]);
    await c.query("DELETE FROM league_versions WHERE league_id = ANY($1::uuid[])", [ids]);
    if (user) await c.query("DELETE FROM user_versions WHERE user_id = $1", [user]);
    c.release();
  }
}

async function costOn(c, some, made, tables) {
  const { rows: biggest } = await c.query(
    `SELECT l.state, octet_length(l.state::text) AS bytes FROM leagues l
      WHERE EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id AND m.player_id IS NOT NULL) ORDER BY 2 DESC LIMIT 20`
  );
  const tag = crypto.randomBytes(4).toString("hex");
  const user = `zt-cost-${tag}`;
  await c.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, 'zt cost', $2, false)`, [user, `${user}@zt.invalid`]);
  made(user);
  for (const [i, g] of biggest.entries()) {
    const { rows } = await c.query("INSERT INTO leagues (name, slug, join_code, state, created_by) VALUES ('zt cost', $1, $2, $3, $4) RETURNING id", [
      `${user}-${i + 1}`,
      `ZTC${tag}${i + 1}`.toUpperCase(),
      g.state,
      user,
    ]);
    await c.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, 'p-zt', 'member')", [rows[0].id, user]);
    some.push({ id: rows[0].id, user_id: user, player_id: "p-zt", bytes: g.bytes, state: g.state });
  }
  let n = 0;
  const at = () => some[n % some.length];
  const writes = [
    ["a game's state saved, changed", () => (n++, c.query("UPDATE leagues SET state = $1, updated_at = now() WHERE id = $2", [JSON.stringify({ ...at().state, ztCost: n }), at().id]))],
    ["a game's state saved, unchanged", () => (n++, c.query("UPDATE leagues SET state = state, updated_at = now() WHERE id = $1", [at().id]))],
    ["an answer saved", () => (n++, c.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer) VALUES ($1, $2, 'ztcost', 1, $3) ON CONFLICT (league_id, player_id, question, episode) DO UPDATE SET answer = EXCLUDED.answer, updated_at = now()", [at().id, at().player_id, JSON.stringify(n)]))],
    ["a seat's mark", () => (n++, c.query("UPDATE league_memberships SET results_seen_through = $3 WHERE league_id = $1 AND user_id = $2", [at().id, at().user_id, n % 30]))],
  ];
  const time = async (fn) => {
    const t = performance.now();
    for (let i = 0; i < 200; i++) await fn();
    return (performance.now() - t) / 200;
  };
  const kb = some.map((g) => g.bytes / 1024);
  console.log(`[card versions] cost, round ${some.length} games (${Math.round(Math.min(...kb))} to ${Math.round(Math.max(...kb))} KB of state), ms a write and its commit:`);
  for (const [what, fn] of writes) {
    await fn();
    const on = await time(fn);
    for (const t of tables) await c.query(`ALTER TABLE ${t} DISABLE TRIGGER USER`);
    const off = await time(fn);
    for (const t of tables) await c.query(`ALTER TABLE ${t} ENABLE TRIGGER USER`);
    console.log(`[card versions]   ${what}: ${on.toFixed(2)} with the triggers, ${off.toFixed(2)} without (+${(on - off).toFixed(2)})`);
  }
}

/** 0480's way back (card-switch.ts, CARDS_VERSIONS): its triggers off and on again as the role this database is reached with (on the
 *  rehearsal branch, Neon's own: the tables' owner, not a superuser), in a transaction that's rolled back. Each try a savepoint: a table
 *  another write holds fails it at once (NOWAIT), as it would the app's, which tries again. */
async function wayBack(c) {
  const turn = async (on) => {
    for (let i = 0; i < 20; i++) {
      await c.query("SAVEPOINT zt_way_back");
      try {
        const did = (await c.query("SELECT cards_versions($1) AS did", [on])).rows[0].did;
        await c.query("RELEASE SAVEPOINT zt_way_back");
        return did;
      } catch (e) {
        await c.query("ROLLBACK TO SAVEPOINT zt_way_back");
        if (e.code !== "55P03") throw e;
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    return "busy";
  };
  const off = async () => Number((await c.query("SELECT count(*) AS n FROM pg_trigger WHERE NOT tgisinternal AND tgname LIKE 'cards\\_%' AND tgenabled = 'D'")).rows[0].n);
  try {
    await c.query("BEGIN");
    const total = Number((await c.query("SELECT count(*) AS n FROM pg_trigger WHERE NOT tgisinternal AND tgname LIKE 'cards\\_%'")).rows[0].n);
    check((await turn(false)) === "off" && (await off()) === total && !(await c.query("SELECT cards_versions_on() AS on")).rows[0].on, "the way back: cards_versions(false) turns every trigger of 0480 off", `${total}`);
    check((await turn(true)) === "on" && (await off()) === 0 && (await c.query("SELECT cards_versions_on() AS on")).rows[0].on, "and cards_versions(true) on again");
    await c.query("ROLLBACK");
    check((await off()) === 0, "and after the rollback they stand on, as they were");
  } catch (e) {
    check(false, "the way back threw", e.message);
    await c.query("ROLLBACK").catch(() => {});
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
    await c.query("ROLLBACK");
    if (ran) await wayBack(c);
    c.release();
    if (ran && costing) await cost(pool);
  } catch (e) {
    check(false, "threw", e.message);
    await c.query("ROLLBACK").catch(() => {});
    c.release();
  } finally {
    await pool.end();
  }
  console.log(failures ? `[card versions] ${failures} FAILED` : "[card versions] all passed");
  process.exitCode = failures ? 1 : 0;
})();
