/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Backs up everything the couch has played, before the new design changes anything (docs/PLAN-new-design.md,
// step 0a): the leagues with their state, members, groups, invites, rulesets, waiver claims, blind draft
// picks, team notes, applied results and chat (the couch's own chat about a show too, step 4); their couches (step 0b);
// their seasons' shows, formats, cast,
// results, rule changes, research, wiki reads, who follows them, and the bot's runs and what each AI ask cost; and the people those rows point at (user,
// settings, notification prefs: never sessions, accounts or passwords). A database from before step 0b's
// migrations has no couches or follows yet, and its backup goes without them.
//
//   node scripts/backup-leagues.js <outDir>                       every league, every season (the default)
//   node scripts/backup-leagues.js <outDir> --group=<group id>    one linked group's leagues and their seasons
//
// Run it from the repo root. It reads BACKUP_DATABASE_URL when set, else AUTH_DATABASE_URL from .env.local,
// and prints the host and database it's reading (never the password). For production, set the variable in
// your own terminal for the one command, never in a file:
//
//   PowerShell:  $env:BACKUP_DATABASE_URL = "<production connection string>"
//                node scripts/backup-leagues.js backups/prod-2026-10-24
//                Remove-Item Env:BACKUP_DATABASE_URL
//
// One read-only, repeatable-read transaction: a consistent snapshot that can't write. Writes one JSON file
// per table (Postgres's own text for each row) and manifest.json (row counts, a hash per table, each
// league's state hash, the migrations applied). restore-leagues.js loads it into a scratch database and
// checks it against the manifest. backups/ is gitignored.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const C = require("./backup-common");

// Community scoring's draft results (0457, casual backend 3.7) the group's: its couches' on its seasons' episodes, and its
// people's on their own (no couch: whoever added it).
const LIVE_RESULTS_IN = `season_id = ANY($S::uuid[]) AND (couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[]))
      OR (couch_id IS NULL AND id IN (SELECT result_id FROM live_result_taps
        WHERE user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[])))))`;

// Season-level rows hang off the leagues' seasons; in --group mode only those. A league names its season by
// show slug and season number in its state (settings.showId, settings.wikiSeason).
const GROUP_SLICES = {
  leagues: "id = ANY($L::uuid[])",
  league_memberships: "league_id = ANY($L::uuid[])",
  league_groups: "id IN (SELECT group_id FROM leagues WHERE id = ANY($L::uuid[]))",
  couches: "id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[]))",
  couch_members: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[]))",
  couch_invites: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[]))",
  league_invites: "league_id = ANY($L::uuid[])",
  league_rulesets: "league_id = ANY($L::uuid[]) OR id IN (SELECT ruleset_id FROM leagues WHERE id = ANY($L::uuid[]))",
  waiver_claims: "league_id = ANY($L::uuid[])",
  blind_draft_picks: "league_id = ANY($L::uuid[])",
  // The draft room's queues (0117): who each player starred, private like the blind picks.
  draft_queues: "league_id = ANY($L::uuid[])",
  // A game of questions' answers (0200, step A4 of docs/PLAN-start-a-game-gpt.md): its players' own.
  game_answers: "league_id = ANY($L::uuid[])",
  // Asking to join a game (0119, step 9): its requests, answered or not.
  game_join_requests: "league_id = ANY($L::uuid[])",
  episode_team_notes: "league_id = ANY($L::uuid[])",
  league_applied_decisions: "league_id = ANY($L::uuid[])",
  // A couch's chat about a show it has no game on (migration 0110: no league, its couch and season) comes with the
  // couch when it's about one of the group's seasons; a database from before 0110 has only league chat.
  chat_messages: (cols) => CHAT_IN(cols),
  chat_reactions: (cols, chatCols) => `message_id IN (SELECT id FROM chat_messages WHERE ${CHAT_IN(chatCols)})`,
  chat_reads: "league_id = ANY($L::uuid[])",
  couch_chat_reads: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])) AND season_id = ANY($S::uuid[])",
  wiki_proposals: "league_id = ANY($L::uuid[])",
  wiki_proposal_items: "league_id = ANY($L::uuid[])",
  league_changes: "league_id = ANY($L::uuid[])",
  // Results from everyone (0112): a game's house rulings, and its season's sources and flags.
  league_rulings: "league_id = ANY($L::uuid[])",
  fact_sources: "decision_id IN (SELECT id FROM season_decisions WHERE season_id = ANY($S::uuid[]))",
  fact_disputes: "season_id = ANY($S::uuid[])",
  // Rulebooks (0107, backed up since step 6b part 2): the seasons' and the leagues' own, every library one (the
  // starting points they come from: a handful), their edits and suggested fixes, and what the desk changed about any
  // of it (0113: an entity id, no foreign key), the site's settings with it.
  rulebooks: `season_id = ANY($S::uuid[]) OR league_id = ANY($L::uuid[]) OR owner_kind = 'library'`,
  rulebook_edits: `rulebook_id IN (SELECT id FROM rulebooks WHERE season_id = ANY($S::uuid[]) OR league_id = ANY($L::uuid[]) OR owner_kind = 'library')`,
  rulebook_suggestions: "season_id = ANY($S::uuid[])",
  // Looks right to us (0124, step 10 part 3): which couches checked the seasons' rulebooks someone made.
  rulebook_checks: "rulebook_id IN (SELECT id FROM rulebooks WHERE season_id = ANY($S::uuid[]))",
  // Hide from guide (0125, step 11): what the group's people hid from their guides, for the backup's shows and for TV
  // listings (a hidden show the backup doesn't hold stays out: its row would point at nothing).
  guide_hidden: `user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))
      AND (show_id IS NULL OR show_id IN (SELECT show_id FROM show_seasons WHERE id = ANY($S::uuid[])))`,
  // Planned nights (0127, step 11 part 3): the group's couches' watch alongs on its seasons (called off ones too: Undo), and
  // who's asked and what they said.
  watch_plans: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])) AND season_id = ANY($S::uuid[])",
  watch_plan_people: `plan_id IN (SELECT id FROM watch_plans WHERE couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[]))
      AND season_id = ANY($S::uuid[]))`,
  // Make it ours (0114): what the group's couches answered for their own moments on its seasons.
  couch_answers: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])) AND season_id = ANY($S::uuid[])",
  // How results get in (0115): One tap unlocked for the group's couches on its seasons, and who unlocked it. (A quick
  // check that waits, quick_waits, isn't kept: it's what was asked, not what was played. Nor is the researched trivia the bot's
  // runs wrote, trivia_questions and its flags (0140): a play keeps its score, and a run writes more. Nor
  // bingo's bank, bingo_squares and its flags (0146): a kept card carries its squares' labels, and a bank can be written again.)
  results_plans: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])) AND season_id = ANY($S::uuid[])",
  admin_changes: `entity = 'settings'
      OR (entity = 'season' AND entity_id IN (SELECT id::text FROM show_seasons WHERE id = ANY($S::uuid[])))
      OR (entity = 'rulebook' AND entity_id IN (SELECT id::text FROM rulebooks WHERE season_id = ANY($S::uuid[]) OR league_id = ANY($L::uuid[])))
      OR (entity = 'fact' AND entity_id IN (SELECT id::text FROM season_decisions WHERE season_id = ANY($S::uuid[])))
      OR (entity = 'castaway' AND entity_id IN (SELECT id::text FROM season_cast WHERE season_id = ANY($S::uuid[])))
      OR (entity = 'couch' AND entity_id IN (SELECT couch_id::text FROM leagues WHERE id = ANY($L::uuid[])))`,
  shows: "id IN (SELECT show_id FROM show_seasons WHERE id = ANY($S::uuid[]))",
  show_formats: "id IN (SELECT s.format FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = ANY($S::uuid[]))",
  show_seasons: "id = ANY($S::uuid[])",
  season_cast: "season_id = ANY($S::uuid[])",
  season_cast_changes: "season_id = ANY($S::uuid[])",
  season_decisions: "season_id = ANY($S::uuid[])",
  season_rule_changes: "season_id = ANY($S::uuid[])",
  season_episodes: "season_id = ANY($S::uuid[])",
  show_follows: "season_id = ANY($S::uuid[]) AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))",
  // Rate it (0128, step 12 part 1): the group's people's stars and takes for its seasons' episodes, as their follows are.
  episode_ratings: "season_id = ANY($S::uuid[]) AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))",
  // React with a GIF (0162, in place of Rate it's stars): the group's people's GIFs for its seasons' episodes, as their ratings are.
  episode_gifs: "season_id = ANY($S::uuid[]) AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))",
  // Call it (0129, step 12 part 2): the group's people's calls on its seasons' episodes (Weekly Calls and a pool count them), and
  // what they said happened on a talk show's.
  episode_calls: "season_id = ANY($S::uuid[]) AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))",
  episode_call_says: "season_id = ANY($S::uuid[]) AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))",
  // Bingo and trivia (0130, step 12 part 3): the group's people's cards on its seasons' episodes and what they ticked (Weekly
  // Bingo counts them, and a talk show's ticks are says), and their trivia plays on its seasons' shows.
  bingo_cards: "season_id = ANY($S::uuid[]) AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))",
  bingo_marks: `card_id IN (SELECT id FROM bingo_cards WHERE season_id = ANY($S::uuid[])
      AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[])))`,
  trivia_plays: `show_id IN (SELECT show_id FROM show_seasons WHERE id = ANY($S::uuid[]))
      AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))`,
  // Watch along (0131, step 13 part 1): what the group's couches said while watching its seasons' episodes, and what its people
  // said watching on their own (no couch: only theirs).
  watch_reactions: `season_id = ANY($S::uuid[]) AND (couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[]))
      OR (couch_id IS NULL AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))))`,
  // Community scoring (0457): the group's draft results (LIVE_RESULTS_IN), who added each, and who opened or hid each.
  live_results: LIVE_RESULTS_IN,
  live_result_taps: `result_id IN (SELECT id FROM live_results WHERE ${LIVE_RESULTS_IN})`,
  live_result_marks: `result_id IN (SELECT id FROM live_results WHERE ${LIVE_RESULTS_IN})`,
  // Research's results nobody scored (0458): the group's people's opened and hidden ones on its seasons' episodes.
  live_research_marks: "season_id = ANY($S::uuid[]) AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))",
  // The bot's runs (0065) on its seasons and what each AI ask cost (0490): the clock's own, and those the group's people, couches
  // and games set off (someone else's stay out: they'd bring that person along).
  bot_research_runs: `season_id = ANY($S::uuid[]) AND (couch_id IS NULL OR couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])))
      AND (asked_by IS NULL OR asked_by IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[])))`,
  ai_usage: `season_id = ANY($S::uuid[]) AND (couch_id IS NULL OR couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])))
      AND (league_id IS NULL OR league_id = ANY($L::uuid[]))
      AND (user_id IS NULL OR user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[])))`,
  // The couch's polls (0129): the group's couches' polls on its seasons, and their votes.
  couch_polls: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])) AND season_id = ANY($S::uuid[])",
  couch_poll_votes: `poll_id IN (SELECT id FROM couch_polls WHERE couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[]))
      AND season_id = ANY($S::uuid[]))`,
  episode_research: "(show_id, season_number) IN (SELECT show_id, season_number FROM show_seasons WHERE id = ANY($S::uuid[]))",
  episode_research_items: `league_id = ANY($L::uuid[]) AND research_id IN (SELECT er.id FROM episode_research er
      JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number WHERE ss.id = ANY($S::uuid[]))`,
  wiki_extractions: "(show_id, season_number) IN (SELECT show_id, season_number FROM show_seasons WHERE id = ANY($S::uuid[]))",
};
function CHAT_IN(chatCols) {
  return chatCols.includes("couch_id")
    ? "(league_id = ANY($L::uuid[]) OR (league_id IS NULL AND couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])) AND season_id = ANY($S::uuid[])))"
    : "league_id = ANY($L::uuid[])";
}

// Rows another table points at that a slice can miss (a result read from a wiki extraction of another
// season, say) are added; people are only ever added this way.
const PULLED = ["wiki_extractions", "user"];
const PEOPLE_SLICES = { user: "id = ANY($X::text[])", user_settings: "user_id = ANY($X::text[])", notification_prefs: "user_id = ANY($X::text[])" };

// A slice names its lists ($L the leagues, $S the seasons, $X ids pointed at); each query gets them numbered
// in the order it uses them, since Postgres refuses a parameter the query doesn't use.
function bind(where, lists) {
  const used = [];
  const sql = where.replace(/\$([LSX])/g, (_, n) => {
    if (!used.includes(n)) used.push(n);
    return `$${used.indexOf(n) + 1}`;
  });
  return [sql, used.map((n) => lists[n])];
}

async function main() {
  const outDir = process.argv[2];
  const groupArg = process.argv.find((a) => a.startsWith("--group="));
  const groupId = groupArg ? groupArg.slice(8) : null;
  if (!outDir || outDir.startsWith("--")) throw new Error("usage: node scripts/backup-leagues.js <outDir> [--group=<league_groups id>]");
  if (fs.existsSync(outDir) && fs.readdirSync(outDir).length) throw new Error(`${outDir} isn't empty: a backup never overwrites another`);

  const env = process.env.BACKUP_DATABASE_URL ? "BACKUP_DATABASE_URL" : "AUTH_DATABASE_URL";
  const url = process.env[env];
  if (!url) throw new Error("set BACKUP_DATABASE_URL, or AUTH_DATABASE_URL in .env.local");
  console.log(`[backup] reading ${C.describeUrl(url)} (from ${env})${groupId ? `, group ${groupId}` : ", every league"}`);

  const pool = new Pool({ connectionString: url });
  const db = await pool.connect();
  try {
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    await db.query("SET LOCAL TIME ZONE 'UTC'");

    const { rows: leagues } = await db.query(
      `SELECT id, slug, name, md5(state::text) AS state_hash, state->'settings'->>'showId' AS show_slug, state->'settings'->>'wikiSeason' AS season
         FROM leagues ${groupId ? "WHERE group_id = $1" : ""} ORDER BY slug`,
      groupId ? [groupId] : []
    );
    if (groupId && !leagues.length) throw new Error(`no leagues in group ${groupId}`);
    const leagueIds = leagues.map((l) => l.id);
    const { rows: seasons } = groupId
      ? await db.query(
          `SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
            WHERE (s.slug, ss.season_number::text) IN (SELECT * FROM unnest($1::text[], $2::text[]))`,
          [leagues.map((l) => l.show_slug), leagues.map((l) => l.season)]
        )
      : await db.query("SELECT id FROM show_seasons");
    const seasonIds = seasons.map((s) => s.id);

    const fks = await C.foreignKeys(db);
    const meta = {};
    const lines = {};
    const parsed = {};
    const take = async (table, where, extra = []) => {
      const cols = (await C.columnsOf(db, table)).filter((c) => !C.LEFT_OUT[table]?.includes(c));
      const pk = await C.primaryKeyOf(db, table);
      meta[table] = { columns: cols, primaryKey: pk };
      lines[table] = await C.rowLines(db, table, cols, pk, ...bind(where, { L: leagueIds, S: seasonIds, X: extra }));
      parsed[table] = lines[table].map((l) => JSON.parse(l));
    };
    // A database from before a later table's migration (C.LATER_TABLES) hasn't got it: the backup goes without.
    const present = [];
    for (const table of C.TABLES) if (await C.hasTable(db, table)) present.push(table);
    for (const table of C.TABLES.filter((t) => !present.includes(t))) {
      if (!C.LATER_TABLES[table]) throw new Error(`the database has no ${table} table`);
      console.log(`[backup] no ${table} table (it comes with migration ${C.LATER_TABLES[table].since}): left out`);
    }
    // A slice can depend on the table's columns (chat_messages before and after 0110).
    const chatCols = await C.columnsOf(db, "chat_messages");
    const sliceOf = async (table) => {
      const slice = GROUP_SLICES[table];
      return typeof slice === "function" ? slice(await C.columnsOf(db, table), chatCols) : slice;
    };
    for (const table of [...C.LEAGUE_TABLES, ...C.SEASON_TABLES].filter((t) => present.includes(t))) await take(table, groupId ? await sliceOf(table) : "TRUE");

    // Rows pointed at from outside their slice, then the people every row so far points at.
    for (const table of PULLED) {
      const have = new Set((parsed[table] || []).map((r) => r.id));
      const want = new Set();
      for (const fk of fks.filter((f) => f.refTable === table && parsed[f.table])) {
        for (const r of parsed[fk.table]) if (r[fk.column] != null && !have.has(r[fk.column])) want.add(r[fk.column]);
      }
      if (table === "user") {
        await take("user", PEOPLE_SLICES.user, [...want]);
        for (const t of ["user_settings", "notification_prefs"]) await take(t, PEOPLE_SLICES[t], [...want]);
      } else if (want.size) {
        // Only in --group mode (every row is already in otherwise). Read again whole, so it stays in key order.
        const before = lines[table].length;
        await take(table, `(${await sliceOf(table)}) OR id = ANY($X::uuid[])`, [...want]);
        console.log(`[backup] ${table}: +${lines[table].length - before} rows pointed at from outside their seasons`);
      }
    }

    const { rows: migrations } = await db.query("SELECT version FROM schema_migrations ORDER BY version");
    await db.query("COMMIT");

    fs.mkdirSync(outDir, { recursive: true });
    const tables = {};
    for (const table of present) {
      fs.writeFileSync(path.join(outDir, `${table}.json`), `[\n${lines[table].join(",\n")}\n]\n`, "utf8");
      tables[table] = { rows: lines[table].length, hash: C.hashLines(lines[table]), ...meta[table] };
    }
    const manifest = {
      format: 1,
      createdAt: new Date().toISOString(),
      source: { env, at: C.describeUrl(url) },
      scope: groupId ? { group: groupId } : "all",
      migrations: migrations.map((m) => m.version),
      leagues: leagues.map((l) => ({ id: l.id, slug: l.slug, name: l.name, stateHash: l.state_hash })),
      tables,
    };
    fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");

    const width = Math.max(...present.map((t) => t.length));
    for (const t of present) console.log(`  ${t.padEnd(width)}  ${String(tables[t].rows).padStart(6)}`);
    console.log(`[backup] ${leagues.length} leagues, ${seasonIds.length} seasons, ${tables.user.rows} people -> ${outDir}`);
  } catch (e) {
    await db.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    db.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error(`[backup] ${e.message}`);
  process.exitCode = 1;
});
