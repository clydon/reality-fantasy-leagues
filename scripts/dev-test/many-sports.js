/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: somebody with a lot of sport, as playing leaves it. A game on a matchup plays on its team's season and puts that season on your list, so
// a few weeks of football is a dozen seasons of the NFL (the user, 2026-12-23, of a friend's sheet: "way too many shows for NFL"). Laid over a couch
// another fixture has up (new-fixture.js's, hub-i-world.js's): anybody zt_ on it.
//
//   node scripts/dev-test/new-fixture.js up
//   node scripts/dev-test/many-sports.js up --who=zt_nd_riley [--teams=12] [--slate=no] [--nba=1] [--follows=17,2] [--private] [--games=9] [--pictures]
//   node scripts/dev-test/many-sports.js down
//
//   --teams     how many NFL teams' seasons they're on ("Bills, 2026 season", up to Game 13 of 14); --slate=no: not the league's own (Week 14 of 15)
//   --nba       how many NBA teams'
//   --follows   the NFL teams they follow, their own first, by ESPN's ids (17 the Patriots, 2 the Bills); --follows= for none; --league: the league itself
//   --private   all of it watched privately
//   --games     so many of their couches' games on those NFL seasons, a season each, as a few weeks of playing leave them ("Call it · Bills at Jets, Week
//               12"), so the couch's own sheet has them too. Put away, with the couch's first game's table: nobody's to move, nothing scores them
//   --pictures  their couches' own pictures of the teams, from .ui-atlas/real-pictures (hub-i-world.js downloads them; never committed)
//
// A module too: `up(pool, userId, { teams, slate, nba, follows, league, priv, games, pictures })` gives { nfl: [seasonId], slate, nba: [seasonId] }; `down(pool)`.
// Everything is on zt-ms- shows, and only a zt_ person is given any; `down` takes those shows, the games on them and every zt_ person's follows of a team
// or a league.
// Refuses a database that isn't on this machine.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const DB = process.env.AUTH_DATABASE_URL || "";
const NFL = "football/nfl";
const NBA = "basketball/nba";
/** ESPN's own ids, short codes and colours. */
const TEAMS = {
  [NFL]: [
    ["2", "Buffalo", "Bills", "BUF", "00338d"], ["27", "Tampa Bay", "Buccaneers", "TB", "bd1c36"], ["24", "Los Angeles", "Chargers", "LAC", "0080c6"], ["12", "Kansas City", "Chiefs", "KC", "e31837"],
    ["6", "Dallas", "Cowboys", "DAL", "002a5c"], ["21", "Philadelphia", "Eagles", "PHI", "06424d"], ["19", "New York", "Giants", "NYG", "003c7f"], ["20", "New York", "Jets", "NYJ", "115740"],
    ["8", "Detroit", "Lions", "DET", "0076b6"], ["9", "Green Bay", "Packers", "GB", "204e32"], ["17", "New England", "Patriots", "NE", "002a5c"], ["14", "Los Angeles", "Rams", "LAR", "003594"],
  ],
  [NBA]: [["20", "Philadelphia", "76ers", "PHI", "1d428a"], ["2", "Boston", "Celtics", "BOS", "008348"], ["18", "New York", "Knicks", "NY", "1d428a"]],
};

/** What a couch's games on a few weeks of football are called: what you do in it, then what it's on. */
const GAMES = [
  "Call it · Bills at Jets, Week 12", "Pick'em · Week 13", "Call it · Rams at Eagles, Week 13", "Squares · Cowboys at Giants, Week 13", "Call it · Chiefs at Lions, Week 14",
  "Pick'em · Week 14", "Call it · Packers at Rams, Week 14", "Betting pool", "Prop sheet",
];

async function down(pool) {
  await pool.query("DELETE FROM leagues WHERE slug LIKE 'zt-ms-%'");
  await pool.query("DELETE FROM shows WHERE slug LIKE 'zt-ms-%'"); // their seasons and everybody's follows of them go too
  for (const t of ["team_follows", "league_follows"]) await pool.query(`DELETE FROM ${t} WHERE user_id IN (SELECT id FROM "user" WHERE username LIKE 'zt\\_%')`);
}

async function up(pool, userId, { teams = 12, slate = true, nba = 0, follows = ["17", "2"], league = follows.length > 0, priv = false, games = 0, pictures = false } = {}) {
  const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
  const who = await one(`SELECT username FROM "user" WHERE id = $1`, [userId]);
  if (!/^zt_/.test(who?.username ?? "")) throw new Error("many-sports gives a zt_ person their sport, nobody else");
  const showOf = async (key) =>
    (await one(
      `INSERT INTO shows (slug, name, castaway_term, tribe_term, episode_term, kind, sports_league) VALUES ($1, $2, 'Player', 'Team', 'Game', 'sport', $3)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [`zt-ms-${key.split("/")[1]}`, key.split("/")[1].toUpperCase(), `zt-ms:${key}`]
    )).id;
  /** A season with `out` of its `count` played, a week apart, the next one in a few days; and theirs, up to the last. */
  const season = async (show, name, out, count) => {
    const n = (await one("SELECT COALESCE(max(season_number), 0) + 1 AS n FROM show_seasons WHERE show_id = $1", [show])).n;
    const was = await one("SELECT id FROM show_seasons WHERE show_id = $1 AND name = $2", [show, name]);
    const id = was?.id ?? (await one(
      `INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, air_time, air_tz, episode_minutes, episode_count)
       VALUES ($1, $2, $3, 'airing', current_date + 4 - 7 * $4::int, '13:00', 'America/New_York', 195, $5) RETURNING id`,
      [show, n, name, out, count]
    )).id;
    await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through, private) VALUES ($1, $2, $3, $4) ON CONFLICT (user_id, season_id) DO UPDATE SET private = EXCLUDED.private", [userId, id, out, priv]);
    return id;
  };
  const got = { nfl: [], slate: null, nba: [] };
  const nfl = teams || slate ? await showOf(NFL) : null;
  for (const t of TEAMS[NFL].slice(0, teams)) got.nfl.push(await season(nfl, `${t[2]}, 2026 season`, 13, 14));
  if (slate) {
    got.slate = await season(nfl, "NFL 2026", 14, 15);
    await pool.query("INSERT INTO sports_slates (season_id, provider, league, season, stage, cadence, windows, key) VALUES ($1, 'zt-ms', $2, 2026, 'regular', 'week', '[]', 'zt-ms:nfl:2026') ON CONFLICT DO NOTHING", [got.slate, NFL]);
  }
  if (nba) {
    const show = await showOf(NBA);
    for (const t of TEAMS[NBA].slice(0, nba)) got.nba.push(await season(show, `${t[2]}, 2026-27 season`, 9, 12));
  }
  for (const [i, id] of follows.entries()) {
    const [, city, short, abbr, color] = TEAMS[NFL].find((t) => t[0] === id);
    await pool.query(
      "INSERT INTO team_follows (user_id, league, team_id, name, short, abbreviation, color, my_team, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now() - interval '60 days' + $9 * interval '1 day') ON CONFLICT DO NOTHING",
      [userId, NFL, id, `${city} ${short}`, short, abbr, color, i === 0, i]
    );
  }
  if (league) await pool.query("INSERT INTO league_follows (user_id, league) VALUES ($1, $2) ON CONFLICT DO NOTHING", [userId, NFL]);
  const { rows: couches } = await pool.query("SELECT couch_id FROM couch_members WHERE user_id = $1", [userId]);
  if (games && got.nfl.length)
    for (const c of couches) {
      const from = await one("SELECT state FROM leagues WHERE couch_id = $1 AND deleted_at IS NULL AND slug NOT LIKE 'zt-ms-%' ORDER BY created_at, slug LIMIT 1", [c.couch_id]);
      if (!from) continue;
      for (let i = 0; i < games; i++) {
        const { season_number: n } = await one("SELECT season_number FROM show_seasons WHERE id = $1", [got.nfl[i % got.nfl.length]]);
        const state = { ...from.state, settings: { ...from.state.settings, showId: "zt-ms-nfl", wikiSeason: n, archivedAt: new Date().toISOString() } };
        await pool.query(
          "INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING",
          [GAMES[i % GAMES.length], `zt-ms-${c.couch_id.slice(0, 8)}-${i}`, crypto.randomBytes(4).toString("hex").toUpperCase(), JSON.stringify(state), userId, c.couch_id]
        );
      }
    }
  if (pictures) {
    for (const l of [NFL, NBA]) {
      const dir = path.join(".ui-atlas", "real-pictures", l.replace("/", "-"));
      for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith(".webp")) : [])
        for (const c of couches) await pool.query("INSERT INTO couch_pictures (couch_id, key, picture, type, set_by, source) VALUES ($1, $2, $3, 'image/webp', $4, 'load') ON CONFLICT DO NOTHING", [c.couch_id, `team:${l}:${f.slice(0, -5)}`, fs.readFileSync(path.join(dir, f)), userId]);
    }
  }
  return got;
}

module.exports = { up, down, NFL, NBA, TEAMS };

if (require.main === module)
  (async () => {
    if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("many-sports runs against a local database only");
    const args = process.argv.slice(3);
    const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
    const pool = new Pool({ connectionString: DB });
    try {
      if (process.argv[2] === "down") await down(pool);
      else if (process.argv[2] === "up") {
        const { rows } = await pool.query(`SELECT id FROM "user" WHERE username = $1`, [arg("who", "zt_nd_riley")]);
        if (!rows[0]) throw new Error(`nobody called ${arg("who", "zt_nd_riley")}: put new-fixture.js up first`);
        const follows = arg("follows", "17,2").split(",").filter(Boolean);
        const got = await up(pool, rows[0].id, { teams: Number(arg("teams", "12")), slate: arg("slate", "yes") !== "no", nba: Number(arg("nba", "0")), follows, league: follows.length > 0 || args.includes("--league"), priv: args.includes("--private"), games: Number(arg("games", "0")), pictures: args.includes("--pictures") });
        console.log(`[zt] ${arg("who", "zt_nd_riley")}: ${got.nfl.length} NFL teams' seasons${got.slate ? " and the league's own" : ""}, ${got.nba.length} NBA teams', following ${follows.length} teams, ${arg("games", "0")} games on their couches`);
      } else throw new Error("up or down");
    } finally {
      await pool.end();
    }
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
