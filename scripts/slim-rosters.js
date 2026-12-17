// Takes the season's people out of the games that name nobody (docs/PLAN-settle-once.md step 1b): a Pick'em, an over/under, a call on a
// game (game-spec's needsPeople). Each was made with its whole season's roster, an NFL game's 2,673 players, 1.2 MB, read and written on
// every look, and never shown. New games are made without it since step 1 (db.ts storedWithoutPeople); this does the ones made before.
//
//   node scripts/slim-rosters.js                   what it would do, game by game (a dry run: nothing is written)
//   node scripts/slim-rosters.js --apply           does it
//   node scripts/slim-rosters.js --fill [--apply]  the way back: gives each such game stored without its people its season's again, as
//                                                  the app's lock does before a write (db.ts fillPeople), for code from before step 1
//
// The database is SLIM_DATABASE_URL when set, else AUTH_DATABASE_URL from .env.local; it says which (host and database, never the
// password). For production: take a backup first (scripts/backup-leagues.js), run it on a restored copy and compare (scripts/dev-test/
// cpu-cost.js same), then set SLIM_DATABASE_URL in your own terminal for the one command, never in a file.
//
// A game is left as it is when anything names one of its people: its own state (an owner, or an id anywhere outside the people:
// StateLogic.peopleNamedIn, the rule the app saves by) and every table with a league_id column (game_answers, league_changes,
// league_applied_decisions and the rest, whatever exists then), so a pick, an answer, a log line or an undo can never point at
// someone who's gone. Each game in its own transaction, its row locked; Postgres's trigger moves updated_at. Run it again
// any time: a game already without its people is skipped.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const StateLogic = require("../src/lib/game/state-logic.js");
const Spec = require("../src/lib/game/game-spec/index.js");

const apply = process.argv.includes("--apply");
const fill = process.argv.includes("--fill");

/** The season's approved people for a game, as season-cast.ts approvedCastFor reads them. */
async function seasonCast(db, settings) {
  const { rows } = await db.query(
    `SELECT sc.id, sc.name, sc.tribe_name AS "tribeName", sc.photo_url AS "photoUrl", ss.tribes_from_episode AS "tribesFromEpisode"
       FROM season_cast sc JOIN show_seasons ss ON ss.id = sc.season_id JOIN shows s ON s.id = ss.show_id
      WHERE s.slug = $1 AND ss.season_number = $2 AND ss.cast_approved_at IS NOT NULL
      ORDER BY sc.sort_order ASC, sc.name ASC`,
    [settings.showId, settings.wikiSeason]
  );
  return rows;
}

/** --fill: each game that names nobody and is stored without its people gets its season's (season-cast.ts applyCastToState). */
async function fillAll(pool, games) {
  let filled = 0;
  for (const g of games) {
    if (g.people || Spec.needsPeople(Spec.gameOf(g.settings))) continue;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query("SELECT state FROM leagues WHERE id = $1 FOR UPDATE", [g.id]);
      const state = rows[0]?.state;
      if (!state || state.castaways?.length || Spec.needsPeople(StateLogic.gameOf(state))) {
        await client.query("ROLLBACK");
        continue;
      }
      const cast = await seasonCast(client, state.settings);
      if (!cast.length) {
        await client.query("ROLLBACK");
        console.log(`  none   ${g.name} (${g.id}): its season has no approved people`);
        continue;
      }
      state.castaways = [];
      StateLogic.applySeasonCast(state, cast, { withTribes: StateLogic.castTribesDue(state, cast[0].tribesFromEpisode ?? null) });
      if (apply) await client.query("UPDATE leagues SET state = $1 WHERE id = $2", [JSON.stringify(state), g.id]);
      await client.query(apply ? "COMMIT" : "ROLLBACK");
      filled++;
      console.log(`  ${apply ? "filled" : "would "} ${g.name} (${g.id}): ${state.castaways.length} people`);
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  }
  console.log(`[slim] ${filled} game${filled === 1 ? "" : "s"} ${apply ? "filled" : "to fill"}.`);
}
const url = process.env.SLIM_DATABASE_URL || process.env.AUTH_DATABASE_URL;

(async () => {
  if (!url) throw new Error("No database: set SLIM_DATABASE_URL, or AUTH_DATABASE_URL in .env.local");
  const u = new URL(url);
  console.log(`[slim] ${u.hostname}${u.port ? ":" + u.port : ""}${u.pathname} ${apply ? "(writing)" : "(a dry run: nothing is written)"}`);
  const pool = new Pool({ connectionString: url, max: 2 });
  try {
    const { rows: tables } = await pool.query(
      `SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables t ON t.table_name = c.table_name AND t.table_schema = c.table_schema
        WHERE c.table_schema = 'public' AND c.column_name = 'league_id' AND t.table_type = 'BASE TABLE' AND c.table_name <> 'leagues' ORDER BY 1`
    );
    const { rows: games } = await pool.query(
      `SELECT id, name, settings, jsonb_array_length(COALESCE(state->'castaways', '[]'::jsonb)) AS people, length(state::text) AS size
         FROM leagues WHERE settings->>'showId' IS NOT NULL AND settings->>'wikiSeason' IS NOT NULL ORDER BY name, id`
    );
    if (fill) return await fillAll(pool, games);
    let slimmed = 0;
    let saved = 0;
    let kept = 0;
    for (const g of games) {
      if (!g.people || Spec.needsPeople(Spec.gameOf(g.settings))) continue;
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const { rows } = await client.query("SELECT state FROM leagues WHERE id = $1 FOR UPDATE", [g.id]);
        const state = rows[0]?.state;
        // Looked at again under the lock: written since the list was read.
        if (!state || !state.castaways?.length || Spec.needsPeople(StateLogic.gameOf(state))) {
          await client.query("ROLLBACK");
          continue;
        }
        // Their ids alone, for the tables (an owner is the state's).
        const bare = state.castaways.map((c) => ({ id: c.id }));
        const named = [];
        if (StateLogic.peopleNamedIn(JSON.stringify({ ...state, castaways: [] }), state.castaways)) named.push("its own state");
        for (const { table_name: t } of tables) {
          const { rows: found } = await client.query(`SELECT row_to_json(x)::text AS j FROM "${t}" x WHERE league_id = $1`, [g.id]);
          if (found.some((r) => StateLogic.peopleNamedIn(r.j, bare))) named.push(t);
        }
        if (named.length) {
          await client.query("ROLLBACK");
          kept++;
          console.log(`  kept   ${g.name} (${g.id}): its people are named in ${named.join(", ")}`);
          continue;
        }
        const { rows: sized } = await client.query(`SELECT length(jsonb_set(state, '{castaways}', '[]'::jsonb)::text) AS n FROM leagues WHERE id = $1`, [g.id]);
        if (apply) await client.query(`UPDATE leagues SET state = jsonb_set(state, '{castaways}', '[]'::jsonb) WHERE id = $1`, [g.id]);
        await client.query(apply ? "COMMIT" : "ROLLBACK");
        slimmed++;
        const after = Math.round(Number(sized[0].n) / 1000);
        saved += Number(g.size) / 1000 - after;
        console.log(`  ${apply ? "slimmed" : "would  "} ${g.name} (${g.id}): ${g.people} people, ${Math.round(Number(g.size) / 1000)} KB to ${after} KB`);
      } catch (e) {
        await client.query("ROLLBACK").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    }
    console.log(`[slim] ${slimmed} game${slimmed === 1 ? "" : "s"} ${apply ? "slimmed" : "to slim"}, ${(saved / 1000).toFixed(1)} MB; ${kept} kept for something that names their people.`);
  } finally {
    await pool.end();
  }
})().catch((e) => {
  console.error("[slim] failed:", e);
  process.exitCode = 1;
});
