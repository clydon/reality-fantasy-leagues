// Dev-only: migration 0493's count, and 0496's (docs/PLAN-speed.md step 2): each way something shown is hidden from a person again counts one, and a
// mark moving on, a first reveal's own row or an unrelated save counts none. In one transaction on the local database, rolled back at the end.
//
//   node scripts/dev-test/check-hidden-again.js
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const { Client } = require("pg");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("local databases only");
(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  let failed = 0;
  try {
    await c.query("BEGIN");
    const U = "zt_hidden_again";
    await c.query(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, 'zt', 'zt-hidden@example.invalid', true, now(), now())`, [U]);
    const show = (await c.query("INSERT INTO shows (name, slug) VALUES ('ZT hidden', 'zt-hidden-again') RETURNING id")).rows[0].id;
    const S = (await c.query("INSERT INTO show_seasons (show_id, season_number) VALUES ($1, 1) RETURNING id", [show])).rows[0].id;
    const L = (await c.query("INSERT INTO leagues (name, slug, join_code, state) VALUES ('ZT hidden', 'zt-hidden-again', 'zthidden', '{}') RETURNING id")).rows[0].id;
    const n = async () => Number((await c.query("SELECT count(*) AS n FROM user_hidden_again WHERE user_id = $1", [U])).rows[0]?.n ?? 0);
    const step = async (words, by, sql, params) => {
      const was = await n();
      await c.query(sql, params);
      const got = (await n()) - was;
      if (got !== by) failed++;
      console.log(`${got === by ? "ok  " : "FAIL"} ${words}: ${got}`);
    };
    const follow = (set) => `UPDATE show_follows SET ${set} WHERE user_id = $1 AND season_id = $2`;
    await step("a show followed", 0, "INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 3)", [U, S]);
    await step("the mark moves on", 0, follow("seen_through = 5"), [U, S]);
    await step("early results seen", 0, follow("early_seen = 6"), [U, S]);
    await step("the mark passes them", 0, follow("seen_through = 6, early_seen = NULL"), [U, S]);
    await step("the mark moves back", 1, follow("seen_through = 4"), [U, S]);
    await step("this season's results straight away", 0, follow("results = 'now'"), [U, S]);
    await step("this season's results wait", 1, follow("results = 'wait'"), [U, S]);
    await step("a follow's own save", 0, follow("private = true"), [U, S]);
    await step("settings: results straight away, sports scores shown", 0, "INSERT INTO user_settings (user_id, show_results_immediately, hide_sports_scores) VALUES ($1, true, false)", [U]);
    await step("settings: something else", 0, "UPDATE user_settings SET tz = 'America/New_York' WHERE user_id = $1", [U]);
    await step("settings: results wait", 1, "UPDATE user_settings SET show_results_immediately = false WHERE user_id = $1", [U]);
    await step("settings: sports scores held", 1, "UPDATE user_settings SET hide_sports_scores = true WHERE user_id = $1", [U]);
    await step("a seat with no mark", 0, "INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, 'p1', 'member')", [L, U]);
    await step("the seat given a mark", 1, "UPDATE league_memberships SET results_seen_through = 2 WHERE league_id = $1 AND user_id = $2", [L, U]);
    await step("the seat's mark moves on", 0, "UPDATE league_memberships SET results_seen_through = 3 WHERE league_id = $1 AND user_id = $2", [L, U]);
    await step("the seat's mark moves back", 1, "UPDATE league_memberships SET results_seen_through = 1 WHERE league_id = $1 AND user_id = $2", [L, U]);
    await step("a sports game shown", 0, "INSERT INTO sports_shown (user_id, league, event_id) VALUES ($1, 'football/nfl', 'zt1'), ($1, 'football/nfl', 'zt2')", [U]);
    await step("one hidden again", 1, "DELETE FROM sports_shown WHERE user_id = $1 AND event_id = 'zt1'", [U]);
    await c.query("UPDATE sports_shown SET shown_at = now() - interval '61 days' WHERE user_id = $1", [U]);
    await step("an old one cleared out", 0, "DELETE FROM sports_shown WHERE user_id = $1", [U]);
    await step("a game being recorded", 1, "INSERT INTO sports_recordings (user_id, game_id, league) VALUES ($1, 'zt1', 'football/nfl')", [U]);
    // On your own clock behind live (0496).
    const place = (mode, clock) => [U, JSON.stringify({ wall: 1, moment: 1, words: "Q2 6:10", mode, running: true }), clock && JSON.stringify(clock)];
    const PLACE = `INSERT INTO sports_places (user_id, game_id, league, place, clock) VALUES ($1, 'zt3', 'football/nfl', $2, $3)
      ON CONFLICT (user_id, game_id) DO UPDATE SET place = EXCLUDED.place, clock = EXCLUDED.clock, updated_at = now()`;
    const own = { mode: "synced", at: 1, wall: 1, running: true };
    await step("watching a game live", 0, PLACE, place("live", { mode: "live" }));
    await step("behind live on it, on your own clock", 1, PLACE, place("synced", own));
    await step("your clock running on", 0, PLACE, place("synced", { ...own, wall: 2 }));
    await step("live again", 0, PLACE, place("live", { mode: "live" }));
    await step("behind again", 1, PLACE, place("synced", own));
    await step("the end reached", 0, "DELETE FROM sports_places WHERE user_id = $1", [U]);
    await step("a game opened on your own clock", 1, PLACE, place("synced", own));
    await step("the show unfollowed", 1, "DELETE FROM show_follows WHERE user_id = $1", [U]);
    await c.query("UPDATE user_settings SET show_results_immediately = true WHERE user_id = $1", [U]);
    await step("the account deleted, whatever it takes with it", 1, `DELETE FROM "user" WHERE id = $1`, [U]);
  } finally {
    await c.query("ROLLBACK");
    await c.end();
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
