// Dev-only fixture: people who only watch, for walks (docs/HUMAN-WALKTHROUGH-DESIGN.md; walk-app.js): on a local database (a restored
// copy of production, restore_<name>, or a lane's own), two accounts that play no game:
//   zt_watch_couch  a member of a couch whose games others play, following the season at a mark (it watches, the couch plays);
//   zt_watch_solo   on no couch, following the season at the same mark (it found the show, nobody to play with yet).
//
//   node scripts/dev-test/walk-watchers.js up --db=<database> --season=<season id> --couch=<couch id> [--seen=N]
//   node scripts/dev-test/walk-watchers.js down --db=<database>
// Then walk as either: walk-app.js --user=zt_watch_couch --pass=zt-pass-12345 (or zt_watch_solo). Rows: zt_watch_ accounts and what
// names them (their follows, their couch seat); `up` runs `down` first. Local databases only.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Pool } = require("pg");

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const PASSWORD = "zt-pass-12345";
const WHO = ["zt_watch_couch", "zt_watch_solo"];

function poolFor(db) {
  if (!db) throw new Error("--db=<database> (a local one)");
  const u = new URL(process.env.AUTH_DATABASE_URL);
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)) throw new Error("a local database only");
  u.pathname = `/${db}`;
  return new Pool({ connectionString: u.toString() });
}

async function down(pool) {
  const { rows } = await pool.query('SELECT id FROM "user" WHERE username = ANY($1)', [WHO]);
  const ids = rows.map((r) => r.id);
  if (!ids.length) return 0;
  const { rows: tables } = await pool.query("SELECT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'user_id' AND table_name NOT IN ('account', 'session')");
  for (const t of tables) await pool.query(`DELETE FROM ${t.table_name} WHERE user_id = ANY($1)`, [ids]);
  await pool.query('DELETE FROM account WHERE "userId" = ANY($1)', [ids]);
  await pool.query('DELETE FROM session WHERE "userId" = ANY($1)', [ids]);
  await pool.query('DELETE FROM "user" WHERE id = ANY($1)', [ids]);
  return ids.length;
}

async function up(pool) {
  const season = opt("season");
  const couch = opt("couch");
  const seen = Number(opt("seen", "0"));
  if (!season || !couch) throw new Error("--season=<id> --couch=<id>");
  await down(pool);
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  for (const who of WHO) {
    const id = crypto.randomUUID().replace(/-/g, "");
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $2, $2, now(), now())`, [id, who, `${who}@example.invalid`]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [crypto.randomUUID().replace(/-/g, ""), id, hash]);
    await pool.query("INSERT INTO show_follows (season_id, user_id, seen_through, following) VALUES ($1, $2, $3, true)", [season, id, seen]);
    if (who === "zt_watch_couch") await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member')", [couch, id]);
  }
  console.log(`up: ${WHO.join(", ")} (password ${PASSWORD}), following ${season} through ${seen}; zt_watch_couch on couch ${couch}`);
}

(async () => {
  const pool = poolFor(opt("db"));
  try {
    if (cmd === "up") await up(pool);
    else if (cmd === "down") console.log(`down: removed ${await down(pool)}`);
    else console.log("usage: walk-watchers.js up|down --db=<database> [--season= --couch= --seen=]");
  } finally {
    await pool.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
