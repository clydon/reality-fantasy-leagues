// Dev-only: migration 0497's show_follows.seen_at (Channels, the hub: docs/PLAN-hub.md slice 1): when a mark moved on, and never where that
// isn't somebody watching something. In one transaction on the local database, rolled back at the end.
//
//   node scripts/dev-test/check-seen-at.js
require("dotenv").config({ path: ".env.local" });
const { Pool } = require("pg");
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");

(async () => {
  const pool = new Pool({ connectionString: url });
  const c = await pool.connect();
  let failed = 0;
  const check = (ok, what, got) => {
    console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok ? "" : `  (${JSON.stringify(got)})`}`);
    if (!ok) failed++;
  };
  try {
    await c.query("BEGIN");
    await c.query(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES ('zt-seen-at', 'zt', 'zt-seen-at@example.com', true, now(), now())`);
    const { rows: [season] } = await c.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.kind <> 'sport' LIMIT 1");
    const at = async () => (await c.query("SELECT seen_at, seen_at = now() AS now FROM show_follows WHERE user_id = 'zt-seen-at'")).rows[0];
    const set = (sql) => c.query(`UPDATE show_follows SET ${sql} WHERE user_id = 'zt-seen-at'`);
    const version = async () => Number((await c.query("SELECT v FROM user_versions WHERE user_id = 'zt-seen-at'")).rows[0]?.v ?? 0);
    await c.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ('zt-seen-at', $1, 3)", [season.id]);
    check((await at()).seen_at === null, "a show added at Episode 3: nobody watched anything just now", await at());
    await set("seen_through = 4");
    check((await at()).seen_at === null, "how far they are, said in its first ten minutes on the list: the same", await at());
    await set("created_at = now() - interval '1 day'");
    await set("seen_through = 5, updated_at = now()");
    check((await at()).now, "a mark that moves on", await at());
    await set("seen_at = now() - interval '2 days'");
    await set("private = true, updated_at = now()");
    await set("private = false, following = true, nudge_off_at = now(), updated_at = now()");
    await set("seen_through = 5, updated_at = now()");
    check((await at()).seen_at !== null && !(await at()).now, "hidden, shown, followed, answered, or saved where it was: not moved", await at());
    const v = await version();
    await set("seen_at = now() - interval '3 days'");
    check((await version()) === v, "when it moved makes no card again (0480)", [v, await version()]);
    await set("seen_through = 4");
    check((await at()).seen_at === null, "moved back: nothing was watched", await at());
    await set("keep_up = 'auto'");
    await set("seen_through = 6");
    check((await at()).seen_at === null, "one that keeps up by itself: it moved, they may not have watched", await at());
    await c.query("SAVEPOINT hub");
    const bad = await c.query("INSERT INTO user_settings (user_id, hub) VALUES ('zt-seen-at', 'other')").then(() => false, () => true);
    await c.query("ROLLBACK TO hub");
    await c.query("INSERT INTO user_settings (user_id, hub) VALUES ('zt-seen-at', 'channels')");
    await c.query("UPDATE user_settings SET hub = 'today' WHERE user_id = 'zt-seen-at'");
    check(bad, "user_settings.hub is 'channels', 'today' (0512) or nothing");
  } finally {
    await c.query("ROLLBACK");
    c.release();
    await pool.end();
  }
  process.exit(failed ? 1 : 0);
})();
