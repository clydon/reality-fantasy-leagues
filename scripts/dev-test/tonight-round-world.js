// Dev-only world for the Tonight round (docs/design-round/tonight-r2-*.md): the zt_nd couch's witness games (game-types-world.js)
// on Survivor 51 AS IT HAPPENED (its 21 castaways and photos, boot order, every accepted moment, each episode's write-up and headline,
// the merge at Ep 7, Wednesdays at 8 PM), at one of three stages, plus a Below Deck season alex only watches (a story show: nobody
// leaves). The couch's people, games and talk are zt; the show data is real and comes from a local snapshot that is never committed:
//
//   node scripts/dev-test/tonight-round-world.js snapshot --db=restore_finale [--out=.ui-atlas/tonight-round/real-seasons.json]
//     reads Survivor 51 and Below Deck 13's episodes, cast and accepted results from a local copy of a production backup (show data
//     only: no person's rows). An episode the copy lacks (S51's finale, after that backup) is added to the JSON by hand.
//   node scripts/dev-test/tonight-round-world.js up --stage=pre|mid|end [--out=.ui-atlas/tonight-round/world.json]
//   node scripts/dev-test/tonight-round-world.js down
//
// Stages (the user's three, 2026-12-21): pre, the premiere next Wednesday (games drafted, nothing aired); mid, Ep 8 watched (a double
// boot) and Ep 9 next Wednesday, sam two behind on Ep 6; end, the finale aired last Wednesday (the winner crowned),
// everyone but sam revealed it. Dates move by whole weeks to today's calendar (the day and time stay the show's own; the finished
// season's are its real ones). casey is on the couch and plays nothing. Below Deck: alex watched through Ep 9, Ep 10 airs tonight
// (a Monday, its day). Sign in as zt_nd_<who>, password zt-pass-12345. Local database, zt rows only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const gtw = require("./game-types-world");
const nf = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
const SNAP = ".ui-atlas/tonight-round/real-seasons.json";
const STAGES = { pre: { state: "mid", through: 0 }, mid: { state: "mid", through: 8 }, end: { state: "end", through: 13 } };
const BD = "zt-nd-belowdeck";
const arg = (k, d = null) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;

// The couch's own talk around each stage's episodes (made up, zt people, true to the show) lives in the snapshot too (`chat`: { pre, mid,
// end }, each [game, who, type, text, episode or null, offset]), so nothing about the season is in the repo.

async function snapshot(pool, db, out) {
  const url = DB.replace(/\/[^/?]+(\?.*)?$/, `/${db}$1`);
  const src = new Pool({ connectionString: url });
  const id = async (name, n) =>
    (await src.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [name, n])).rows[0]?.id;
  const [s51, bd] = [await id("survivor", 51), await id("below-deck", 13)];
  const eps = async (sid) => (await src.query("SELECT number, air_at, runtime_min, headline, summary FROM season_episodes WHERE season_id = $1 ORDER BY number", [sid])).rows;
  const cast = async (sid) => (await src.query("SELECT name, tribe_name, photo_url, sort_order FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [sid])).rows;
  const decisions = (
    await src.query(
      "SELECT episode_number e, kind k, castaway_name n, method m, event_type t FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind IN ('elimination', 'event') ORDER BY 1, 2, 3, 5",
      [s51]
    )
  ).rows.map((d) => ({ ...d, m: d.m ?? "", t: d.t ?? "" }));
  await src.end();
  const snap = { note: `Real show data from ${db} (local only, never committed)`, s51: { episodes: await eps(s51), cast: await cast(s51), decisions }, bd: { episodes: await eps(bd), cast: await cast(bd) } };
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(snap, null, 1));
  console.log(`[tonight-round] snapshot: S51 ${snap.s51.episodes.length} episodes, ${decisions.length} results; Below Deck ${snap.bd.episodes.length} episodes -> ${out}`);
}

async function belowDeck(pool, made, real) {
  const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
  const { rows } = await pool.query("SELECT kind, format, castaway_term, tribe_term, episode_term FROM shows WHERE slug = 'below-deck'");
  const r = rows[0] ?? { kind: "series", format: null, castaway_term: "Crew", tribe_term: "Team", episode_term: "Episode" };
  const show = (await one(
    "INSERT INTO shows (slug, name, kind, format, castaway_term, tribe_term, episode_term, created_by) VALUES ($1, 'Below Deck', $2, $3, $4, $5, $6, $7) RETURNING id",
    [BD, r.kind, r.format, r.castaway_term, r.tribe_term, r.episode_term, made.users.alex]
  )).id;
  // Mondays at 8 PM Eastern: Ep 10 airs today's coming Monday (tonight, on a Monday), alex has watched through Ep 9.
  const ahead = (1 - new Date().getDay() + 7) % 7;
  const season = (await one(
    `INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, air_time, air_tz, episode_minutes, episode_count)
     VALUES ($1, 13, 'Below Deck 13', 'airing', current_date + $2::int - 63, '20:00', 'America/New_York', 60, $3) RETURNING id`,
    [show, ahead, real.episodes.length]
  )).id;
  for (const [i, c] of real.cast.entries())
    await pool.query("INSERT INTO season_cast (season_id, name, photo_url, sort_order) VALUES ($1, $2, $3, $4)", [season, c.name, c.photo_url, i]);
  await pool.query("UPDATE show_seasons SET cast_approved_at = now() WHERE id = $1", [season]);
  for (const e of real.episodes)
    await pool.query(
      "INSERT INTO season_episodes (season_id, number, runtime_min, headline, summary, summary_at, source) VALUES ($1, $2, $3, $4, $5, CASE WHEN $5::text IS NULL THEN NULL ELSE now() END, 'research')",
      [season, e.number, e.runtime_min, e.number <= 9 ? e.headline : null, e.number <= 9 ? e.summary : null]
    );
  // Nobody leaves Below Deck: each aired episode's result is that nobody went home.
  for (let n = 1; n <= 9; n++)
    await pool.query("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, status, from_research, decided_at) VALUES ($1, $2, 'noexit', '', 'accepted', true, now())", [season, n]);
  await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 9)", [made.users.alex, season]);
  await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 9)", [made.users.riley, season]);
  await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 7)", [made.users.jordan, season]);
  await require("./fixture-art").borrow(pool, BD, "below-deck");
  return season;
}

async function up(pool, stage, out) {
  if (!STAGES[stage]) throw new Error(`--stage is one of ${Object.keys(STAGES).join(", ")}`);
  if (!fs.existsSync(SNAP)) throw new Error(`${SNAP} is missing: run snapshot first (see the header)`);
  const snap = JSON.parse(fs.readFileSync(SNAP, "utf8"));
  const { state, through } = STAGES[stage];
  const world = await gtw.up(pool, { state, through, art: true, real: { ...snap.s51, chat: snap.chat?.[stage] ?? [] } });
  const belowDeckSeason = await belowDeck(pool, { users: world.users }, snap.bd);
  const info = { ...world, stage, belowDeck: { seasonId: belowDeckSeason, tonight: `/show/${belowDeckSeason}` } };
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(info, null, 2));
  console.log(`[tonight-round] up: ${stage} (results through Ep ${through}); Survivor ${world.urls.tonight}, Below Deck ${info.belowDeck.tonight}; -> ${out}`);
  return info;
}

module.exports = { up, down: (pool) => gtw.down(pool), STAGES };

if (require.main === module) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("tonight-round-world runs against a local database only");
  const pool = new Pool({ connectionString: DB });
  const cmd = process.argv[2];
  const run =
    cmd === "snapshot" ? snapshot(pool, arg("db", "restore_finale"), arg("out", SNAP))
    : cmd === "up" ? up(pool, arg("stage", "mid"), arg("out", ".ui-atlas/tonight-round/world.json"))
    : cmd === "down" ? gtw.down(pool).then(() => console.log("[tonight-round] down"))
    : Promise.reject(new Error("usage: snapshot --db= | up --stage=pre|mid|end | down"));
  run.catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
}
