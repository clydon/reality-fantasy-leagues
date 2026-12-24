/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only world for the looks pass's show screens (docs/design-round/looks-show.md): one made-up couch (alex, riley, jordan, sam; casey only
// watches) on shows of every shape, so a screen is drawn on each before and after:
//
//   survivor   Survivor 51 as it happened, through Ep 8, five games on it; sam is two behind in every one (episodes-lab-world.js --stage=after)
//   crew       Below Deck 13, a show nobody leaves, through Ep 4 AND NO FURTHER (Ep 5 airs Monday); two games on it: Charter League (a lineup, start
//              3 of 5) and Galley Cup (best 3 of 5). sam is on 2, jordan on 3
//   race       The Amazing Race 39, teams of two, through Leg 6 of 12, watched only; it has no write-ups. sam is on 4
//   house      Big Brother 28, 36 episodes, three a week; Ep 15 aired last night and its results aren't in. sam is on 12
//   ready      Hell's Kitchen 25, added a minute ago: its rules are in, its cast is being found (--ready=cast, the default), or its episodes
//              are being looked up (--ready=episodes), or it stopped partway (--ready=stuck)
//
// The clock is Thursday 12 November 2026, 7:30 PM Eastern (tonight-lab-world.js's `after`), in .ui-atlas/ti/clock.json.
//
//   node scripts/dev-test/looks-show-world.js up --source=restore_<a local copy whose Below Deck 13 stops at Ep 4> [--ready=cast|episodes|stuck] [--keep]
//       --keep: the Survivor couch is up already (episodes-lab-world.js --stage=after); only the other shows are made again
//   BASE=http://localhost:3151 node scripts/dev-test/episodes-lab-shots.js --set=looks-partway --who=sam --world=.ui-atlas/looks/world-crew.json
//   TRY_HOST=localhost TRY_CLOCK=.ui-atlas/ti/clock.json bash scripts/server/try-release.sh up <package> 3151
//   node scripts/dev-test/looks-show-world.js finished --source=restore_<...>
//       in place of all of it, Survivor 51 over (tonight-lab-world.js --stage=complete): its five games finished, the season ended at its real
//       last episode, and Survivor 52 to come, so there's something to run them back on. To keep the other shows up beside it, give it a
//       database of its own (AUTH_DATABASE_URL=... in front; try-release.sh's TRY_DB=restore_<name> serves it) and its own clock file.
//   node scripts/dev-test/looks-show-world.js down
//
// Reads only a show's own tables from --source (real-season.js), never a person's. Refuses a crew season with a result past Ep 4: nobody on this
// machine's pictures should learn what they haven't seen. Local database, zt rows only. Writes .ui-atlas/looks/world.json: { couchId, users,
// shows: { survivor, crew, race, house, ready } (season ids), leagues: { crew: [...] } }.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { Pool } = require("pg");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
const OUT = path.join(".ui-atlas", "looks", "world.json");
const NOW = "2026-11-12T19:30:00-05:00";
const DAY = 86_400_000;

/** The shows copied beside Survivor. `last`: when its newest episode aired; `days`: the days between two of them, over and over. */
const SHOWS = {
  crew: { show: "below-deck", season: 13, slug: "zt-nd-below-deck", name: "ZT Below Deck", through: 4, last: "2026-11-09T20:00:00-05:00", days: [7], seen: { alex: 4, riley: 4, jordan: 3, sam: 2, casey: 4 }, never: 4 },
  race: { show: "the-amazing-race", season: 39, slug: "zt-nd-race", name: "ZT The Amazing Race", through: 6, last: "2026-11-11T21:30:00-05:00", days: [7], seen: { alex: 6, riley: 6, jordan: 5, sam: 4, casey: 6 } },
  // Sunday, Wednesday, Thursday. Ep 15 was Wednesday's.
  house: { show: "big-brother", season: 28, slug: "zt-nd-house", name: "ZT Big Brother", through: 15, results: 14, last: "2026-11-11T20:00:00-05:00", days: [3, 1, 3], seen: { alex: 15, riley: 14, jordan: 14, sam: 12, casey: 15 } },
  ready: { show: "hell-s-kitchen", season: 25, slug: "zt-nd-ready", name: "ZT Hell's Kitchen", through: 7, results: 0, last: "2026-11-05T20:00:00-05:00", days: [7], seen: { alex: 0 } },
};

(async () => {
  if (!["up", "finished", "down"].includes(args[0])) throw new Error("up, finished or down");
  const lab = (...a) => execFileSync(process.execPath, a, { stdio: "inherit" });
  if (args[0] === "down") return lab(path.join(__dirname, "tonight-lab-world.js"), "down");
  const source = arg("source", null);
  if (!source) throw new Error("--source=restore_<name>");
  if (args[0] === "finished") return finished(lab, source);
  if (!args.includes("--keep")) lab(path.join(__dirname, "episodes-lab-world.js"), "up", "--stage=after", `--source=${source}`);
  // The rest is written on the world's clock too.
  process.env.GYS_CLOCK_FILE = path.join(".ui-atlas", "ti", "clock.json");
  require("./fake-clock.cjs");
  const real = require("./real-season");
  const pool = new Pool({ connectionString: DB });
  try {
    const users = Object.fromEntries((await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`)).rows.map((u) => [u.username.slice(6), u.id]));
    if (!users.alex) throw new Error("the couch isn't up");
    const couchId = (await pool.query("SELECT couch_id FROM leagues WHERE slug = 'zt-nd-lineup'")).rows[0].couch_id;
    const out = { couchId, users, at: NOW, shows: { survivor: (await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'zt-nd-survivor'")).rows[0].id }, leagues: {} };
    await pool.query("DELETE FROM leagues WHERE slug LIKE 'zt-nd-crew%'");
    for (const [key, s] of Object.entries(SHOWS)) {
      const { seasonId, format } = await real.copySeason(pool, { source, show: s.show, season: s.season, slug: s.slug, name: s.name, by: users.alex, once: true });
      out.shows[key] = seasonId;
      if (s.never) {
        const { rows } = await pool.query("SELECT max(episode_number) AS n FROM season_decisions WHERE season_id = $1", [seasonId]);
        if (rows[0].n > s.never) {
          await pool.query("DELETE FROM shows WHERE slug = $1", [s.slug]);
          throw new Error(`${source}'s ${s.show} ${s.season} has results past Episode ${s.never}: use a copy that stops there`);
        }
      }
      const total = (await pool.query("SELECT episode_count FROM show_seasons WHERE id = $1", [seasonId])).rows[0].episode_count;
      await pool.query("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number > $2", [seasonId, s.results ?? s.through]);
      await pool.query("DELETE FROM season_episodes WHERE season_id = $1 AND number > $2", [seasonId, s.results ?? s.through]);
      // When each one airs, back and on from the newest.
      const at = new Map([[s.through, Date.parse(s.last)]]);
      for (let n = s.through - 1; n >= 1; n--) at.set(n, at.get(n + 1) - s.days[(((n - s.through) % s.days.length) + s.days.length) % s.days.length] * DAY);
      for (let n = s.through + 1; n <= Math.min(total ?? 99, s.through + 8); n++) at.set(n, at.get(n - 1) + s.days[(n - 1 - s.through) % s.days.length] * DAY);
      for (const [n, t] of at)
        await pool.query("INSERT INTO season_episodes (season_id, number, air_at, source) VALUES ($1, $2, $3, 'admin') ON CONFLICT (season_id, number) DO UPDATE SET air_at = $3", [seasonId, n, new Date(t).toISOString()]);
      await pool.query("UPDATE show_seasons SET premiere_date = ($2::timestamptz AT TIME ZONE air_tz)::date, status = 'airing', release = 'weekly', results_by = 'admin' WHERE id = $1", [seasonId, new Date(at.get(1)).toISOString()]);
      for (const [who, seen] of Object.entries(s.seen))
        await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $3", [users[who], seasonId, seen]);
      if (key === "crew") out.leagues.crew = await crewGames(pool, { seasonId, format, users, couchId, through: s.through, seen: s.seen, episodes: total ?? 16 });
      if (key === "ready") await gettingReady(pool, seasonId, users.alex, arg("ready", "cast"));
    }
    // By their own names, for pictures somebody reads (their slugs still say whose they are).
    await pool.query("UPDATE shows SET name = regexp_replace(name, '^ZT ', '') WHERE slug LIKE 'zt-nd-%'");
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
    // One a show, as episodes-lab-shots.js reads a world (--world=.ui-atlas/looks/world-crew.json).
    for (const [stage, seasonId] of Object.entries(out.shows)) fs.writeFileSync(OUT.replace(/\.json$/, `-${stage}.json`), JSON.stringify({ stage, seasonId, at: NOW }));
    console.log(`[looks-show-world] up at ${NOW}; sign in as zt_nd_sam (behind), zt_nd_alex, zt_nd_casey (watches); ${OUT}`);
  } finally {
    await pool.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

/** Survivor 51 as it ended, and the next season listed. */
async function finished(lab, source) {
  lab(path.join(__dirname, "tonight-lab-world.js"), "up", "--stage=complete", `--source=${source}`);
  const pool = new Pool({ connectionString: DB });
  try {
    const { rows } = await pool.query("SELECT ss.id, ss.show_id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'zt-nd-survivor' AND ss.season_number = 51");
    const last = (await pool.query("SELECT max(episode_number) AS n FROM season_decisions WHERE season_id = $1 AND status = 'accepted'", [rows[0].id])).rows[0].n;
    await pool.query("UPDATE show_seasons SET episode_count = $2, status = 'completed' WHERE id = $1", [rows[0].id, last]);
    await pool.query("DELETE FROM season_episodes WHERE season_id = $1 AND number > $2", [rows[0].id, last]);
    await pool.query("INSERT INTO show_seasons (show_id, season_number, status, episode_count, premiere_date) VALUES ($1, 52, 'upcoming', $2, '2027-02-24') ON CONFLICT DO NOTHING", [rows[0].show_id, last]);
    await pool.query("UPDATE shows SET name = regexp_replace(name, '^ZT ', '') WHERE slug LIKE 'zt-nd-%'");
    console.log(`[looks-show-world] finished: Survivor 51 ended with Episode ${last}, 52 to come; .ui-atlas/ti/world.json`);
  } finally {
    await pool.end();
  }
}

/** Two games on the crew: everybody may have anybody, five each, by hand so the four don't hold the same five. The season's own accepted moments score. */
async function crewGames(pool, { seasonId, format, users, couchId, through, seen, episodes }) {
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
  const { buildDemoState } = jiti("../../src/lib/game/demo-season-builder.ts");
  const S = require("../../src/lib/game/state-logic.js");
  const raw = require("../../src/lib/game/start-gallery/bases.json");
  const bases = Array.isArray(raw) ? raw : raw.bases || Object.values(raw);
  const cast = (await pool.query("SELECT id, name, photo_url, goes_by FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [seasonId])).rows;
  const events = (await pool.query("SELECT episode_number AS ep, castaway_name AS name, event_type AS type FROM season_decisions WHERE season_id = $1 AND kind = 'event' AND status = 'accepted' ORDER BY episode_number, created_at", [seasonId])).rows;
  const book = (await pool.query("SELECT data FROM show_formats WHERE id = $1", [format])).rows[0].data;
  const [showSlug] = (await pool.query("SELECT s.slug, ss.season_number FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId])).rows;
  const people = ["alex", "riley", "jordan", "sam"];
  const Cap = (w) => w[0].toUpperCase() + w.slice(1);
  const HOLD = { alex: [0, 1, 3, 5, 7], riley: [1, 2, 4, 6, 8], jordan: [0, 2, 3, 6, 8], sam: [1, 3, 4, 5, 8] };
  // (Nobody on the show who shares a name with somebody on the couch: "behind Alex" would be either.)
  const others = cast.map((c, i) => i).filter((i) => !people.includes(cast[i].name.split(" ")[0].toLowerCase()));
  for (const w of people) HOLD[w] = HOLD[w].map((i) => others[i]);
  const ids = [];
  for (const [slug, name, base] of [["zt-nd-crew-league", "Charter League", "fantasy"], ["zt-nd-crew-cup", "Galley Cup", "bestball"]]) {
    const state = JSON.parse(
      JSON.stringify(
        buildDemoState(
          {
            id: "zt-nd", showId: showSlug.slug, showName: "ZT Below Deck", seasonName: "ZT Below Deck 13", episodeCount: episodes, scoringEvents: [],
            players: people.map((key) => ({ key, name: Cap(key), color: "#888" })),
            // (Nobody leaves: they'd go after the last one.)
            castaways: cast.map((c, i) => ({ key: `k${i}`, name: c.name, placement: i + 1, photoUrl: c.photo_url, groupKey: null, exitEpisode: 99, exitMethod: "" })),
          },
          "active-roster",
          through
        )
      )
    );
    // Its moments are worth what the season's own rulebook says, as a game started on it has them.
    const eventPoints = Object.fromEntries((book.events ?? []).map((e) => [e.id, e.defaultPoints ?? 0]));
    Object.assign(state.settings, { showId: showSlug.slug, showFormat: format, showFormatData: { ...book, id: format }, wikiSeason: showSlug.season_number, ownershipMode: "shared", eventPoints });
    S.migrateLeagueState(state);
    const pid = (who) => state.players.find((p) => p.name === Cap(who)).id;
    state.castaways.forEach((c, i) => {
      c.ownerIds = people.filter((w) => HOLD[w].includes(i)).map(pid);
      c.seasonCastId = cast[i].id;
      if (cast[i].goes_by) c.goesBy = cast[i].goes_by;
    });
    state.midSeason = { ...(state.midSeason || {}), log: [] };
    const problems = S.setGame(state, JSON.parse(JSON.stringify(bases.find((b) => b.id === base).spec)), {});
    if (problems.length) throw new Error(`${name}: ${JSON.stringify(problems)}`);
    const cid = new Map(state.castaways.map((c) => [c.name, c.id]));
    for (const ep of state.episodes) {
      ep.bets = [];
      ep.scoringEvents = events.filter((e) => e.ep === ep.number && cid.has(e.name)).map((e, i) => ({ id: `zt_${ep.number}_${i}`, type: e.type, castawayId: cid.get(e.name) }));
      ep.lineups = Object.fromEntries(people.map((w, k) => [pid(w), [0, 1, 2].map((j) => state.castaways[HOLD[w][(j + ep.number + k) % 5]].id)]));
    }
    const { rows } = await pool.query("INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id", [name, slug, slug.replace(/[^a-z]/g, "").slice(6, 12).toUpperCase().padEnd(6, "O"), JSON.stringify(state), users.alex, couchId]);
    ids.push(rows[0].id);
    for (const w of people)
      await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, $5)", [rows[0].id, users[w], pid(w), w === "alex" ? "commissioner" : "member", seen[w]]);
  }
  return ids;
}

/** A season partway through being got ready (lib/season-fill.ts): what's in is in, what's next isn't, and our bot is on it as far as the page can tell. */
async function gettingReady(pool, seasonId, by, where) {
  if (where === "cast") await pool.query("DELETE FROM season_cast WHERE season_id = $1", [seasonId]);
  if (where === "episodes") {
    // Three of the seven are in.
    await pool.query("UPDATE season_episodes SET title = 'Episode ' || number, headline = NULL, summary = CASE WHEN number <= 3 THEN 'The chefs met, cooked and argued about it.' END, summary_at = CASE WHEN number <= 3 THEN now() END WHERE season_id = $1", [seasonId]);
  }
  await pool.query(
    `INSERT INTO season_fills (season_id, started_by, episodes, step, asking_at, step_at, stuck_at, message, tries)
     VALUES ($1, $2, true, $3, CASE WHEN $4 THEN NULL ELSE now() END, now() - interval '40 seconds', CASE WHEN $4 THEN now() END, CASE WHEN $4 THEN 'ChatGPT''s answer couldn''t be read three times.' END, CASE WHEN $4 THEN 3 ELSE 0 END)`,
    [seasonId, by, where === "stuck" ? "cast" : where, where === "stuck"]
  );
  if (where === "stuck") await pool.query("DELETE FROM season_cast WHERE season_id = $1", [seasonId]);
}
