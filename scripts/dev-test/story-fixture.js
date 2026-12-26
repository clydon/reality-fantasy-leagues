// Dev-only: a story's season to play "Will we see it?" on (docs/PLAN-story-games.md): ZT Clinic, a made-up hospital comedy with a scripted show's rules (the library's Scrubs), eight people in
// it, eight episodes a week apart with the first `aired` of them out; a couch of three (ada, who starts games, rose and mo), a fourth on another couch (lee), all following it from the start.
//
//   node scripts/dev-test/story-fixture.js up [--aired=4] [--season=<an existing season's id>]     create it (or put the people on that season), print the logins
//   node scripts/dev-test/story-fixture.js down                                                      remove every row it made
//
// Also a module: `const { up, down, PASSWORD, username } = require("./story-fixture")`; up resolves { seasonId, couchId, otherCouch, users }. Keyed on zt-st- slugs and zt_st_ usernames, so
// down can't touch real data. Refuses a database that isn't on this PC.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const path = require("path");
const { Pool } = require("pg");
const { createRulebook } = require("../../db/rulebooks.js");
const { compileRulebook } = require("../../src/lib/game/formats/rulebook-compile.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { templateBlocks } = jiti("../../src/lib/game/make-game.ts");

const DB = process.env.AUTH_DATABASE_URL || "";
const PASSWORD = "zt-pass-12345";
const PEOPLE = ["ada", "rose", "mo", "lee"];
const username = (who) => `zt_st_${who}`;
const SLUG = "zt-st-clinic";
const CAST = [
  ["Dr. Jon \"J.B.\" Dolan", "J.B."], ["Dr. Perry Cobb", "Dr. Cobb"], ["Ellie Rudd", null], ["Turner Case", null], ["Carmen Ruiz", null], ["Dr. Bob Kells", "Dr. Kells"], ["The Porter", null], ["Nora Vane", null],
];
const id = () => crypto.randomUUID().replace(/-/g, "");
const local = () => {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("story-fixture works on a database on this PC only");
};

async function down(pool) {
  local();
  const { rows } = await pool.query(`SELECT id FROM "user" WHERE username LIKE 'zt\\_st\\_%'`);
  const ids = rows.map((r) => r.id);
  await pool.query("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE created_by = ANY($1::text[])) OR created_by = ANY($1::text[])", [ids]);
  await pool.query("DELETE FROM couches WHERE created_by = ANY($1::text[])", [ids]);
  await pool.query("DELETE FROM story_questions WHERE season_id IN (SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug LIKE 'zt-st-%')");
  await pool.query("DELETE FROM show_seasons WHERE show_id IN (SELECT id FROM shows WHERE slug LIKE 'zt-st-%')");
  await pool.query("DELETE FROM shows WHERE slug LIKE 'zt-st-%'");
  await pool.query("DELETE FROM rulebooks WHERE created_by = ANY($1::text[])", [ids]);
  await pool.query("DELETE FROM show_formats WHERE created_by = ANY($1::text[])", [ids]);
  await pool.query('DELETE FROM "user" WHERE id = ANY($1::text[])', [ids]);
}

async function up(pool, { aired = 4, episodes = 8, season = null } = {}) {
  local();
  await down(pool);
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
  const users = {};
  for (const who of PEOPLE) {
    users[who] = id();
    const name = who[0].toUpperCase() + who.slice(1);
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, 'user', now(), now())`, [users[who], name, `${username(who)}@example.invalid`, username(who)]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [id(), users[who], hash]);
  }
  await pool.query("INSERT INTO user_settings (user_id) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING", [Object.values(users)]);
  let seasonId = season;
  if (!seasonId) {
    const blocks = { ...templateBlocks({ from: "library", id: "scrubs" }), show: "ZT Clinic" };
    if (blocks.start !== "scripted") throw new Error("the library's Scrubs isn't a story any more");
    const { data, problems } = compileRulebook(blocks, { aliases: {}, reader: "research", base: null, phaseStarts: {}, id: "made-zt-st-clinic" });
    if (problems.length) throw new Error(problems[0]);
    await pool.query("INSERT INTO show_formats (id, name, status, proposal, data, created_by) VALUES ($1, 'ZT Clinic', 'approved', '{}'::jsonb, $2, $3) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data", [data.id, JSON.stringify(data), users.ada]);
    const show = await one("INSERT INTO shows (slug, name, kind, format, castaway_term, tribe_term, set_up_at, created_by) VALUES ($1, 'ZT Clinic', 'series', $2, 'Character', 'Group', now(), $3) RETURNING id", [SLUG, data.id, users.ada]);
    // Weekly at 8 PM Eastern, the last one out two days ago.
    const at = (n) => new Date(Date.now() - 2 * 86_400_000 + (n - aired) * 7 * 86_400_000);
    seasonId = (
      await one(
        `INSERT INTO show_seasons (show_id, season_number, status, premiere_date, air_time, air_tz, episode_minutes, episode_count, cast_size, cast_approved_at, cast_locked_at, bot_research_on)
         VALUES ($1, 1, $2, $3, '20:00', 'America/New_York', 30, $4, $5, now(), now(), false) RETURNING id`,
        [show.id, aired >= episodes ? "completed" : "airing", at(1).toISOString().slice(0, 10), episodes, CAST.length]
      )
    ).id;
    for (let n = 1; n <= episodes; n++) await pool.query("INSERT INTO season_episodes (season_id, number, air_at) VALUES ($1, $2, $3)", [seasonId, n, at(n).toISOString()]);
    const book = await createRulebook(pool, { name: "ZT Clinic 1", kind: "series", ownerKind: "season", seasonId, isTemplate: false, status: "in_force", parentKind: "none", reader: "research", blocks, compiled: data, compiledSource: "blocks", base: null, reviewStatus: "reviewed", createdBy: users.ada });
    await pool.query("UPDATE show_seasons SET rulebook_id = $2, rulebook_live = true WHERE id = $1", [seasonId, book.id]);
    for (const [i, [name, goesBy]] of CAST.entries()) await pool.query("INSERT INTO season_cast (season_id, name, goes_by, sort_order) VALUES ($1, $2, $3, $4)", [seasonId, name, goesBy, i]);
  }
  const couch = async (name, who) => {
    const c = await one("INSERT INTO couches (name, created_by) VALUES ($1, $2) RETURNING id", [name, users[who[0]]]);
    for (const [i, w] of who.entries()) await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)", [c.id, users[w], i ? "member" : "owner"]);
    return c.id;
  };
  const couchId = await couch("ZT Story", ["ada", "rose", "mo"]);
  const otherCouch = await couch("ZT Elsewhere", ["lee"]);
  for (const who of PEOPLE) await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through, keep_up) VALUES ($1, $2, 0, 'off') ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = 0, keep_up = 'off'", [users[who], seasonId]);
  return { seasonId, couchId, otherCouch, users };
}

module.exports = { up, down, PASSWORD, PEOPLE, username };

if (require.main === module) {
  const [, , cmd, ...rest] = process.argv;
  const opt = (k) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  const pool = new Pool({ connectionString: DB });
  (cmd === "down" ? down(pool).then(() => console.log("down")) : up(pool, { ...(opt("aired") ? { aired: Number(opt("aired")) } : {}), ...(opt("season") ? { season: opt("season") } : {}) }).then((x) => console.log(JSON.stringify({ ...x, password: PASSWORD, sign: PEOPLE.map(username) }, null, 1))))
    .catch((e) => { console.error(e); process.exitCode = 1; })
    .finally(() => pool.end());
}
