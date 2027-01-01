/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Shared by backup-leagues.js and restore-leagues.js (docs/PLAN-new-design.md, step 0a): which tables a
// league backup holds and why it goes without each of the others, how to look up their columns, keys and
// foreign keys, and the one way both scripts read rows back, so a backup and a restore can be compared hash
// for hash.
//
// EVERY table is in one list or the other: TABLES (a backup holds it) or NOT_KEPT (it doesn't, and why).
// tests/backup-tables.test.js reads the migrations and fails for a table in neither. A new table goes in TABLES
// when people made it, chose it, or a score is worked out from it and it can't be made again; in doubt, keep it.
//
// A row is read as Postgres prints it (row_to_json, in UTC, over a fixed column list), and a table as its
// rows ordered by primary key, byte order rather than collation (production and the local copy needn't
// sort text alike). Same data, same text, same hash.
const crypto = require("crypto");

// Every table a backup holds, in four groups. People are only those the other rows point at.
const LEAGUE_TABLES = [
  "leagues", "league_memberships", "league_groups", "couches", "couch_members", "couch_invites", "game_invites", "league_invites", "league_rulesets", "waiver_claims",
  "blind_draft_picks", "episode_team_notes", "league_applied_decisions", "chat_messages", "chat_reactions",
  "chat_reads", "couch_chat_reads", "wiki_proposals", "wiki_proposal_items", "league_changes", "league_rulings", "couch_answers",
  "couch_moment_checks", "couch_moment_looks",
  "results_plans", "draft_queues", "game_join_requests", "watch_plans", "watch_plan_people", "couch_polls", "couch_poll_votes", "episode_notes", "point_sets",
  "game_answers",
  // Kept beside a game's state (every route sends the state whole, so a secret can't be in it) and read into its score: who holds a
  // secret role, each episode's twist, the host's card, the couch's word, the line an over/under plays by, the bot's own calls, the votes
  // on a change. Then what the couch did and set.
  "secret_role_deals", "twist_choices", "host_cards", "couch_words", "question_lines", "bot_calls", "stage_change_votes", "seat_moves",
  "midgame_calls", "midgame_call_answers", "midgame_asks", "sports_laps", "league_chat_reads", "couch_pictures", "test_couches", "test_players",
];
const SEASON_TABLES = [
  "shows", "show_cuts", "show_formats", "show_seasons", "season_cast", "season_cast_changes", "season_decisions",
  "season_rule_changes", "episode_research", "episode_research_items", "wiki_extractions", "season_episodes", "show_follows",
  "fact_sources", "fact_disputes",
  // A result put right from the Episodes tab: who sent it, who settled it and why, and what someone said they saw.
  "result_fixes", "result_fix_people", "result_opinions",
  "rulebooks", "rulebook_edits", "rulebook_suggestions", "admin_changes", "rulebook_checks",
  "guide_hidden", "episode_ratings", "episode_calls", "episode_call_says", "bingo_cards", "bingo_marks", "trivia_plays",
  "watch_reactions", "episode_gifs", "live_results", "live_result_taps", "live_result_marks", "live_research_marks",
  "bot_research_runs", "ai_usage",
  // A show's calls, and what a game's questions, cards and computer players are graded on: a round's trivia key, a computer player's
  // bingo card and an outside number are read here every time, never kept with the game.
  "show_calls", "show_call_answers", "show_call_said", "card_choices", "outside_numbers", "trivia_questions", "trivia_flags",
  "bingo_squares", "bingo_square_flags",
  // The polls a night asked, and what each person said to them (0545): opinions, and nothing else has them.
  "night_polls", "night_poll_answers",
  // The public lobbies (0546): who was in each and what they picked, with what its bots did and the questions it asked. What it was worth is worked out from the season's results. And the lines people took down (0547).
  "lobbies", "lobby_seats", "lobby_out", "lobby_started", "lobby_asks", "lobby_says", "lobby_settled", "lines_down",
  // An episode's questions: what was asked of each episode, how it came out, and what everybody who watched said (0530). A game of them is graded on these every time.
  "story_questions", "story_says", "story_asks", "story_counts", "story_watch",
  // An award show's awards and nominees, which every ballot's picks are of, and who said so (0563).
  "season_awards", "award_nominees", "award_reads", "award_voices", "award_told", "award_words", "award_deserved",
  // What time a season's episodes come out, where its listing doesn't say, and the page that does; and who's said one was out before anybody could (0538).
  "season_hours", "season_outs", "season_calls",
  // A sport's season is its games, and every sports score is read from them each time. No job asks the provider again for one over
  // three days ago (sports/matchup.ts), so a game lost here is never scored again.
  "season_events", "sports_events", "sports_plays", "sports_matchups", "sports_slates", "sports_links", "game_lines",
  // What someone wrote, pasted, asked for or set, and what the desk has yet to settle.
  "season_moment_suggestions", "season_game_ideas", "bot_research_episodes", "season_cast_answers", "rulebook_answers", "rulebook_notices",
  "rulebook_notice_votes", "show_setups", "season_fills", "research_asks", "season_catchups", "catchup_episodes", "catchup_holds",
  "catchup_answers", "game_word_asks", "reddit_picks", "issue_reports",
  // What each import of a season brought in, which taking it back goes by, and where it and the site differed.
  "library_imports",
  // The site's switches, two of which a score hangs on: whether games play by their rulebooks, and how many sources settle a result.
  "app_settings",
];
// What people keep for themselves, on no game or season: every row of it brings its person along.
const OWN_TABLES = [
  "user_days", "user_pictures", "league_art_pictures", "team_follows", "league_follows", "saved_games", "sports_shown", "sports_recordings",
  "sports_places", "sports_suggestion_dismissals", "early_access_answers",
  // A party's night, kept for whoever was in it: nothing else has it (0521).
  "kept_nights",
];
const PEOPLE_TABLES = ["user", "user_settings", "notification_prefs"];
const TABLES = [...LEAGUE_TABLES, ...SEASON_TABLES, ...OWN_TABLES, ...PEOPLE_TABLES];

// Every other table, and why a backup goes without it.
const NOT_KEPT = {
  // Made again by the app, and from what.
  madeAgain: {
    schema_migrations: "db/migrate.js writes it; a backup's manifest lists them",
    demo_seasons: "migration 0026's own rows",
    game_cards: "a game as last worked out, from the game's rows at its next look (src/lib/server/cards.ts)",
    what_ifs: "a season played back as each kind of game, made again whenever someone looks (src/lib/server/what-ifs.ts)",
    season_marks: "how far someone is, worked out from their follows, settings and seats at the next look (src/lib/server/marks.ts)",
    league_versions: "0480's triggers, as rows go in",
    season_versions: "0480's triggers, as rows go in",
    user_versions: "0480's triggers, as rows go in",
    cards_pending: "0480's triggers: empty between writes",
    room_versions: "0479's triggers, as rows go in",
    episode_text_chunks: "vectors of episode_research's words, for the old side bets' Suggested answer: nothing has written or read them since 2026-12-23",
    tv_listings: "TVmaze's next eight days, read again once a day",
    award_facts: "what TMDB and Apple say of a nominee, asked again twice a year as their terms want (0563); who's nominated is award_nominees, kept",
    tv_fame: "how well known TMDB says each of those is, and what's trending, asked again once a day",
    sports_cache: "the sports providers' answers, asked again when next wanted (what a score reads of them is in sports_events, kept)",
    reddit_threads: "Reddit's own threads, read again while someone watches; kept two days",
    reddit_comments: "Reddit's own comments, read again while someone watches; kept two days",
    cast_fills: "the hold while a season's people are asked for: the next ask makes its own",
    episode_fills: "the hold while a season's recaps are asked for: the next ask makes its own",
    stat_fills: "the hold while a season's stats are read: the next read makes its own",
    season_name_asks: "which times the bot has been asked what a season's people go by: it asks again, and only blanks are ever filled (the names are in season_cast, kept)",
    seasons_to_follow: "a season whose results were just put right, waiting for its games to be counted again: the counting takes it out (0556); the results are in season_decisions, kept",
    prices_to_follow: "a season's rulebook waiting to be priced again and its games counted again: the pricing takes it out (0557), and one held is said again by the migration; the prices are in rulebooks, kept",
    season_numbers: "a season's clear leaders at a mark, made again from its results at the next look (0499; src/lib/server/season-number.ts)",
    user_last_seen: "stamped again at each person's next visit (the days they came, which count, are user_days, kept)",
  },
  // Left out on purpose.
  left: {
    session: "sign-ins: nobody is signed in to a restored copy",
    account: "passwords",
    verification: "codes sent to reset a password: short-lived, and a way in",
    push_subscriptions: "each phone's own push keys: a restored copy can reach nobody's phone",
    ai_asks: "an ask someone carries to ChatGPT, a week at most: its code is what lets the answer in",
    ai_briefs: "a question parked at a public link, a week at most",
    ai_brief_fetches: "a log of who opened one",
    live_previews: "the preview service's own database; empty in the app's",
    live_preview_entries: "a way in to a preview, used once; empty in the app's database",
    live_preview_months: "the preview service's own count; empty in the app's database",
    preview_uses: "a count against the week's allowance",
    sip_games: "a night's list of things to sip at, with no points and nobody winning: over by the morning (0531, 0585)",
    sip_taps: "who saw what happen on TV that night, from before Take a sip was a list: not read any more (0531)",
    talk_faces: "whose face is on which of Reddit's comments in a night's talk: the comments aren't ours to keep, and it's nothing without them (0591)",
    lobby_cheers: "an emoji tapped at a moment of a lobby's episode: nothing's counted from it (0592)",
    story_sets: "which episodes our bot's writing or answering just now, and when it last did (0530): it works that out again; the questions and answers are story_questions, kept",
    late_moves: "a count of one night's late picks, for its limit; the picks themselves are kept where every pick is (0529)",
    phone_clocks: "how far each phone's clock is from the server's, learned again the next time it asks for anything (0529)",
    sent_lines: "a phone's own key for a line it sent, two days at most, so one sent again is said once; the line itself is chat_messages, kept (0508)",
    user_steps: "which pages people opened, thirty days at most: a log, and not one to keep copies of (0505)",
    step_visits: "how far each visit got, with nobody in it: a number that's that visit's alone, thirty days at most (0554)",
    step_days: "how many visits got to each step in a day, once those are gone: a tally for the desk (0554)",
    preview_week_shares: "the week's allowance",
    user_about: "roughly where somebody is and what they're on, for the site's admins: said again at their next visit, and /privacy says it's in no backup (0542)",
    visit_about: "the same of each visit, thirty days at most (0542)",
    lobby_nights: "how many comments an episode's night had, for a tile (0550): looked for again the next time somebody opens it",
    letters_sent: "how many emails went out in a day, for that day's limit (0540)",
    new_accounts: "that the admins were told of an account as it was made: a restored database tells nobody of anybody again (0541). Whoever had only walked into a public lobby is then an account like any other",
    watch_sessions: "a watch along's clock, true for a minute (decided: docs/PLAN-new-design.md step 13; what was said in it is chat_messages, kept)",
    watch_session_people: "its heartbeats",
    sports_watching: "who has a game on right now: read for a day",
    watch_letters: "the letters that let somebody into tonight's watch along: over by the morning (0522)",
    watch_guests: "who came by them, for that night; what they said is chat_messages, kept (0522)",
    notifications: "the bell: notices, not the game, thirty days at most (decided: step 15)",
    waiver_runs_seen: "a seen mark (decided: step 15)",
    put_away: "what somebody tapped away in \"If you like\", a week at a time: a seen mark (0511)",
    quick_waits: "an answer nobody has trusted yet: what was asked, not what was played (decided: step 6c)",
    user_hidden_again: "a count each phone compares: a restored database starts at none and every phone forgets once (0493)",
    reminder_log: "a log of the reminders sent",
    desk_runs: "the desk's queue of Run now: each run it made is in bot_research_runs, kept",
    auto_research_attempts: "a log nothing has read since the bot's own clock",
    cast_stats: "nothing has read or written it since game_lines (0150)",
  },
};

// Columns a backup leaves out, and why: the manifest lists only the columns taken, so a restore has them empty and still checks.
const LEFT_OUT = {
  // A run's answer as parsed (bingo's squares, trivia's questions: 3 to 7 KB a run, 83% of the table's text in a 1,008-run log,
  // 2026-12-21). What it said is kept where it was filed (episode_research); the run's kind, times, outcome and line stay.
  bot_research_runs: ["result"],
};

// Tables a database has only from a migration on (docs/PLAN-new-design.md step 0b), and the files that fill them
// in from the leagues. A backup of a database from before it simply hasn't got them; restoring that backup runs
// the fill-in files, so the restore has them as the migration would have made them.
const LATER_TABLES = {
  couches: { since: "0100", fill: "0101_couches_backfill.sql" },
  couch_members: { since: "0100", fill: "0101_couches_backfill.sql" },
  couch_invites: { since: "0100", fill: null },
  game_invites: { since: "0517", fill: null },
  show_follows: { since: "0102", fill: "0103_show_follows_backfill.sql" },
  couch_chat_reads: { since: "0110", fill: null },
  league_changes: { since: "0111", fill: null },
  fact_sources: { since: "0112", fill: null },
  fact_disputes: { since: "0112", fill: null },
  league_rulings: { since: "0112", fill: null },
  // Rulebooks were left out until one could be edited (step 6b part 2): a database from before has its backfill's
  // legacy copies, which ensureSeasonRulebook makes again when a season is next read.
  rulebooks: { since: "0107", fill: null },
  rulebook_edits: { since: "0107", fill: null },
  rulebook_suggestions: { since: "0113", fill: null },
  admin_changes: { since: "0113", fill: null },
  couch_answers: { since: "0114", fill: null },
  results_plans: { since: "0115", fill: null },
  draft_queues: { since: "0117", fill: null },
  game_join_requests: { since: "0119", fill: null },
  rulebook_checks: { since: "0124", fill: null },
  guide_hidden: { since: "0125", fill: null },
  watch_plans: { since: "0127", fill: null },
  watch_plan_people: { since: "0127", fill: null },
  episode_ratings: { since: "0128", fill: null },
  episode_calls: { since: "0129", fill: null },
  episode_call_says: { since: "0129", fill: null },
  couch_polls: { since: "0129", fill: null },
  couch_poll_votes: { since: "0129", fill: null },
  bingo_cards: { since: "0130", fill: null },
  bingo_marks: { since: "0130", fill: null },
  trivia_plays: { since: "0130", fill: null },
  watch_reactions: { since: "0131", fill: null },
  episode_gifs: { since: "0162", fill: null },
  game_answers: { since: "0200", fill: null },
  live_results: { since: "0457", fill: null },
  live_result_taps: { since: "0457", fill: null },
  live_result_marks: { since: "0457", fill: null },
  live_research_marks: { since: "0458", fill: null },
  // The bot's run log was left out until 2026-12-21 (its runs' cost is counted from it: docs/AI-USAGE.md), so a backup from before
  // then has none, whatever its migrations: `taken`, the day backups began to take a table its database already had.
  bot_research_runs: { since: "0065", fill: null, taken: "2026-12-21" },
  ai_usage: { since: "0490", fill: null, taken: "2026-12-21" },
  result_fixes: { since: "0492", fill: null },
  result_fix_people: { since: "0492", fill: null },
  result_opinions: { since: "0492", fill: null },
  show_cuts: { since: "0499", fill: null },
  episode_notes: { since: "0501", fill: null },
  library_imports: { since: "0503", fill: null },
  story_questions: { since: "0530", fill: null },
  story_says: { since: "0530", fill: null },
  story_asks: { since: "0530", fill: null },
  story_counts: { since: "0535", fill: null },
  story_watch: { since: "0537", fill: null },
  season_hours: { since: "0538", fill: null },
  season_calls: { since: "0539", fill: null },
  season_outs: { since: "0538", fill: null },
  midgame_asks: { since: "0580", fill: null },
  season_awards: { since: "0563", fill: null },
  award_nominees: { since: "0563", fill: null },
  award_reads: { since: "0563", fill: null },
  award_voices: { since: "0565", fill: null },
  award_told: { since: "0565", fill: null },
  award_words: { since: "0566", fill: null },
  award_deserved: { since: "0569", fill: null },
  point_sets: { since: "0509", fill: null },
  couch_moment_checks: { since: "0506", fill: null },
  couch_moment_looks: { since: "0506", fill: null },
};
// Migrations that filled in columns or rows of a table the backup does hold: run again over the restored rows when the backup's database
// hadn't had them. Each says itself that it's safe to run twice.
const REFILLS = {
  // Where each line was typed and the episode it's on; and what was said in a watch along, copied from watch_reactions, where nothing reads it
  // any more (docs/PLAN-talk.md slice 2).
  "0510_lines_know_their_place.sql": ["chat_messages"],
  "0510_watch_lines.after.sql": ["chat_messages"],
  // "What do you watch?" on, where nobody had turned it off.
  "0512_everybodys_home.sql": ["app_settings"],
};

// Missed until 2026-12-22, when the list was held against every migration: each with the migration that made it.
const MISSED = {
  secret_role_deals: "0210", twist_choices: "0211", host_cards: "0212", couch_words: "0472", question_lines: "0306", bot_calls: "0206",
  stage_change_votes: "0205", seat_moves: "0202", midgame_calls: "0491", midgame_call_answers: "0491", sports_laps: "0452",
  league_chat_reads: "0314", couch_pictures: "0450", test_couches: "0151", test_players: "0151",
  show_calls: "0467", show_call_answers: "0467", show_call_said: "0467", night_polls: "0545", night_poll_answers: "0545", lobbies: "0546", lobby_seats: "0546", lobby_asks: "0546", lobby_says: "0549", lobby_out: "0552", lobby_started: "0552", lobby_settled: "0552", lines_down: "0547", card_choices: "0208", outside_numbers: "0213",
  trivia_questions: "0140", trivia_flags: "0140", bingo_squares: "0146", bingo_square_flags: "0146",
  season_events: "0148", sports_events: "0300", sports_plays: "0464", sports_matchups: "0300", sports_slates: "0304", sports_links: "0148",
  game_lines: "0150", season_moment_suggestions: "0473", season_game_ideas: "0437", bot_research_episodes: "0431",
  season_cast_answers: "0426", rulebook_answers: "0432", rulebook_notices: "0116", rulebook_notice_votes: "0116", show_setups: "0122",
  season_fills: "0160", research_asks: "0152", season_catchups: "0441", catchup_episodes: "0441", catchup_holds: "0441",
  catchup_answers: "0441", game_word_asks: "0214", reddit_picks: "0475", issue_reports: "0001", app_settings: "0027",
  user_days: "0157", user_pictures: "0135", league_art_pictures: "0455", team_follows: "0307", league_follows: "0313", saved_games: "0442",
  sports_shown: "0470", sports_recordings: "0438", sports_places: "0465", sports_suggestion_dismissals: "0459", early_access_answers: "0471", kept_nights: "0521",
};
for (const [table, since] of Object.entries(MISSED)) LATER_TABLES[table] = { since, fill: null, taken: "2026-12-22" };

/** Whether the database has this table. */
async function hasTable(db, table) {
  const { rows } = await db.query("SELECT to_regclass($1) IS NOT NULL AS ok", [`public.${q(table)}`]);
  return rows[0].ok;
}

/** The database's tables in neither list, each with its rows: production can be a migration ahead of the code that backs it up, where
 *  the unit test can't see it. */
async function unlisted(db) {
  const { rows } = await db.query("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1");
  const known = new Set([...TABLES, ...Object.values(NOT_KEPT).flatMap((g) => Object.keys(g))]);
  const out = [];
  for (const { t } of rows.filter((r) => !known.has(r.t))) out.push({ table: t, rows: (await db.query(`SELECT count(*)::int AS n FROM ${q(t)}`)).rows[0].n });
  return out;
}

const q = (ident) => `"${ident.replace(/"/g, '""')}"`;

/** A connection string described without its password: "host/database". */
function describeUrl(url) {
  const u = new URL(url);
  return `${u.hostname}${u.port ? ":" + u.port : ""}${u.pathname}`;
}

async function columnsOf(db, table) {
  const { rows } = await db.query(
    `SELECT attname FROM pg_attribute WHERE attrelid = $1::regclass AND attnum > 0 AND NOT attisdropped ORDER BY attnum`,
    [`public.${q(table)}`]
  );
  return rows.map((r) => r.attname);
}

/** The columns Postgres works out itself (leagues.settings since migration 0477): a row is read with them, so a restore can be compared,
 *  and never inserted with them. */
async function generatedOf(db, table) {
  const { rows } = await db.query(`SELECT attname FROM pg_attribute WHERE attrelid = $1::regclass AND attnum > 0 AND NOT attisdropped AND attgenerated <> ''`, [`public.${q(table)}`]);
  return rows.map((r) => r.attname);
}

async function primaryKeyOf(db, table) {
  const { rows } = await db.query(
    `SELECT a.attname FROM pg_index i
       JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
      WHERE i.indrelid = $1::regclass AND i.indisprimary
      ORDER BY array_position(i.indkey::int2[], a.attnum)`,
    [`public.${q(table)}`]
  );
  return rows.map((r) => r.attname);
}

/** Every foreign key in the public schema: { table, columns, refTable, refColumns, onDelete, notNull, checked }, a key's columns in its
 *  order (one, but for season_events': a sport's game hangs off its season's episode). */
async function foreignKeys(db) {
  const names = (rel, key) => `ARRAY(SELECT a.attname::text FROM unnest(${key}) WITH ORDINALITY k(n, i) JOIN pg_attribute a ON a.attrelid = ${rel} AND a.attnum = k.n ORDER BY k.i)`;
  const { rows } = await db.query(
    `SELECT c.conrelid::regclass::text AS tbl, c.confrelid::regclass::text AS ref, c.confdeltype AS del,
            ${names("c.conrelid", "c.conkey")} AS cols, ${names("c.confrelid", "c.confkey")} AS ref_cols,
            EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey) AND a.attnotnull) AS not_null,
            EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conrelid = c.conrelid AND k.contype = 'c' AND k.conkey && c.conkey) AS checked
       FROM pg_constraint c
       JOIN pg_namespace ns ON ns.oid = c.connamespace
      WHERE c.contype = 'f' AND ns.nspname = 'public'`
  );
  const bare = (t) => t.replace(/^public\./, "").replace(/^"(.*)"$/, "$1");
  // notNull: a column of it can't be empty. checked: a CHECK constraint reads one (rulebooks_owner_shape needs a season's season_id), so
  // a restore can't leave it empty for a moment.
  return rows.map((r) => ({ table: bare(r.tbl), columns: r.cols, refTable: bare(r.ref), refColumns: r.ref_cols, onDelete: r.del, notNull: r.not_null, checked: r.checked }));
}

/** A row's value of a key's columns, to look it up by. */
const keyOf = (row, columns) => (columns.length === 1 ? row[columns[0]] : JSON.stringify(columns.map((c) => row[c])));

/** How rows are read as text here: times in UTC, and a picture's bytes as hex, whatever the server's own settings. In a transaction. */
async function readAsText(db) {
  await db.query("SET LOCAL TIME ZONE 'UTC'");
  await db.query("SET LOCAL bytea_output = 'hex'");
}

/** A table's rows as text lines (row_to_json over `cols`), in primary-key byte order. Needs readAsText. */
async function rowLines(db, table, cols, pk, where = "TRUE", params = []) {
  const order = (pk.length ? pk : cols).map((c) => `convert_to(x.${q(c)}::text, 'UTF8')`).join(", ");
  const { rows } = await db.query(
    `SELECT row_to_json(x)::text AS j FROM (SELECT ${cols.map(q).join(", ")} FROM ${q(table)} WHERE ${where}) x ORDER BY ${order}`,
    params
  );
  return rows.map((r) => r.j);
}

const hashLines = (lines) => crypto.createHash("sha256").update(lines.join("\n")).digest("hex");

module.exports = {
  LEAGUE_TABLES, SEASON_TABLES, OWN_TABLES, PEOPLE_TABLES, TABLES, NOT_KEPT, LEFT_OUT, LATER_TABLES, REFILLS,
  q, hasTable, unlisted, describeUrl, columnsOf, generatedOf, primaryKeyOf, foreignKeys, keyOf, readAsText, rowLines, hashLines,
};
