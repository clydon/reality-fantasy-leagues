/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: migration 0510 (docs/PLAN-talk.md slice 2) against the database it's run on, in a transaction that's rolled back. It's run twice:
// the second time changes nothing. Its SQL says when every episode of every season airs exactly as the app does (air-schedule.js
// episodeAirTime); every old line of a show's Chat is on the last episode out when it was typed, or its writer's mark; and every typed watch
// along line is in Chat's table once, as it was. Counts and ids only: it never reads what anybody said.
//
//   node scripts/dev-test/check-line-places.js [--db=restore_talk_<name>]
//
// Needs .env.local's local database, migrated (or a throwaway copy of a production backup on the same server: scripts/restore-leagues.js).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const Air = require("../../src/lib/game/air-schedule.js");

const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) throw new Error("a local database only");
const into = (process.argv.find((a) => a.startsWith("--db=")) || "").slice(5);
if (into && !/^restore_talk_\w+$/.test(into)) throw new Error("--db must be a throwaway copy named restore_talk_<name>");
if (into) url.pathname = `/${into}`;
const SQL = ["0510_lines_know_their_place.sql", "0510_watch_lines.after.sql"].map((f) => fs.readFileSync(path.join(__dirname, "..", "..", "db", "migrations", f), "utf8")).join("\n");

let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 600)})`}`);
  if (!ok) failed++;
};

(async () => {
  const pool = new Pool({ connectionString: url.toString() });
  const db = await pool.connect();
  const q = (sql, v) => db.query(sql, v).then((r) => r.rows);
  // Everything about a line but its words, and a hash of those.
  const HASH = "SELECT count(*)::int AS n, md5(string_agg(md5(row_to_json(c)::text), ',' ORDER BY c.id)) AS h FROM chat_messages c";
  try {
    await db.query("BEGIN");
    await db.query("SET LOCAL TIME ZONE 'UTC'");
    await db.query(SQL);
    const [once] = await q(HASH);
    await db.query(SQL);
    const [twice] = await q(HASH);
    check(once.h === twice.h && once.n === twice.n, `run twice, the second changes nothing (${once.n} lines)`, { once, twice });

    const seasons = await q(
      `SELECT ss.id, to_char(ss.premiere_date, 'YYYY-MM-DD') AS premiere, to_char(ss.air_time, 'HH24:MI') AS time, ss.air_tz AS tz, ss.release, ss.drop_at, d.air_dates AS dates,
              (SELECT array_agg(extract(epoch FROM pg_temp.said_airs(ss.id, n)) * 1000 ORDER BY n) FROM generate_series(1, 40) n) AS airs
         FROM show_seasons ss LEFT JOIN season_air_dates d ON d.season_id = ss.id`
    );
    const season = (s) => ({ premiereDate: s.premiere, airTime: s.time, airTz: s.tz, release: s.release, dropAt: s.drop_at });
    const off = seasons.flatMap((s) => s.airs.flatMap((at, i) => {
      const want = Air.episodeAirTime(season(s), i + 1, s.dates || {});
      return (want ? want.getTime() : null) === (at === null ? null : Number(at)) ? [] : [{ season: s.id, episode: i + 1, app: want, sql: at === null ? null : new Date(Number(at)) }];
    }));
    check(!off.length, `the migration's air times are the app's, ${seasons.length} seasons, 40 episodes each`, { off: off.length, first: off.slice(0, 3) });

    const old = await q("SELECT id, season_id, episode, author_seen, created_at FROM chat_messages WHERE type = 'message' AND said_in IS NULL AND sports_league IS NULL AND season_id IS NOT NULL");
    const { seasonSchedules, latestAired } = (() => {
      process.env.AUTH_DATABASE_URL = url.toString();
      return require("jiti")(__filename, { interopDefault: true, alias: { "@db": path.join(__dirname, "..", "..", "db"), "@": path.join(__dirname, "..", "..", "src") } })("../../src/lib/server/schedule.ts");
    })();
    const now = await seasonSchedules([...new Set(old.map((l) => l.season_id))]);
    const wrong = old.filter((l) => l.episode !== Math.min(l.author_seen ?? Infinity, latestAired(now.get(l.season_id), new Date(l.created_at))));
    check(!wrong.length, `each of Chat's ${old.length} old lines is on the last episode out when it was typed, or its writer's own`, wrong.slice(0, 3).map((l) => ({ id: l.id, episode: l.episode })));
    const [{ lost }] = await q("SELECT count(*)::int AS lost FROM chat_messages c JOIN leagues l ON l.id = c.league_id WHERE l.couch_id IS NOT NULL AND c.couch_id IS NULL AND l.settings->>'showId' IN (SELECT slug FROM shows)");
    check(lost === 0, "every line in a couch's game says its couch", lost);

    const [typed] = await q(
      `SELECT count(*)::int AS n, count(c.id)::int AS here,
              count(*) FILTER (WHERE c.season_id = r.season_id AND (c.couch_id IS NOT DISTINCT FROM r.couch_id OR (c.couch_id IS NULL AND NOT EXISTS (SELECT 1 FROM show_follows f WHERE f.user_id = r.user_id AND f.season_id = r.season_id AND f.following AND NOT f.private))) AND c.user_id = r.user_id AND c.episode = r.episode AND c.author_seen = r.episode
                                 AND c.at_ms = r.runtime_ms AND c.created_at = r.created_at AND c.text = COALESCE(r.text, 'GIF') AND c.gif IS NOT DISTINCT FROM r.gif
                                 AND c.said_in = CASE r.kind WHEN 'note' THEN 'note' ELSE 'watch' END)::int AS same
         FROM watch_reactions r LEFT JOIN chat_messages c ON c.id = r.id WHERE r.kind IN ('text', 'note', 'gif')`
    );
    check(typed.here === typed.n && typed.same === typed.n, `the ${typed.n} lines typed in a watch along are here once, as they were, their time too`, typed);
    const [{ quick }] = await q("SELECT count(*)::int AS quick FROM chat_messages c JOIN watch_reactions r ON r.id = c.id WHERE r.kind NOT IN ('text', 'note', 'gif')");
    check(quick === 0, "and no quick reaction is", quick);
  } finally {
    await db.query("ROLLBACK").catch(() => {});
    db.release();
    await pool.end();
  }
})()
  .catch((e) => {
    console.error(e);
    failed++;
  })
  .finally(() => {
    console.log(failed ? `\n${failed} failed` : "\nEvery line knows its place.");
    process.exit(failed ? 1 : 0);
  });
