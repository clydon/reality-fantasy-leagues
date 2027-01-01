/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Backs up everything people made, chose or scored by (docs/PLAN-new-design.md, step 0a): the leagues with their state and all that's
// kept beside it (members, answers, claims, secret roles, twists, the couch's word, the lines questions play by), their couches with
// their chat, calls and pictures; their seasons' shows, cast, results, research, rulebooks, trivia and bingo, and a sport's games with
// their finals; what people keep for themselves (follows, saved games, pictures, the days they came); the site's switches; and the
// people those rows point at (user, settings, notification prefs: never sessions, accounts or passwords).
//
// Which tables is backup-common.js's: TABLES, and NOT_KEPT for every other one with why (made again from what a backup holds, or left
// out on purpose: sign-ins, codes, phones' push keys, clocks, logs). tests/backup-tables.test.js fails for a migration's table in neither;
// a database ahead of this code can still have one, and the backup says so as it ends. A database from before a table's migration goes
// without it. The files hold people's faces, chat and emails: they stay on this machine.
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
// per table (Postgres's own text for each row; a picture's bytes as hex, two characters a byte) and manifest.json
// (row counts, a hash per table, each league's state hash, the migrations applied). restore-leagues.js loads it
// into a scratch database and checks it against the manifest. backups/ is gitignored.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const C = require("./backup-common");

// The group's couches, its people, and its seasons' and games' rulebooks (with the library's), as the slices below name them.
const COUCHES = "(SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[]))";
const PEOPLE = "(SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))";
const RULEBOOKS = "(SELECT id FROM rulebooks WHERE season_id = ANY($S::uuid[]) OR league_id = ANY($L::uuid[]) OR owner_kind = 'library')";
const SHOW_CALLS_IN = `season_id = ANY($S::uuid[]) AND (couch_id IN ${COUCHES} OR (couch_id IS NULL AND made_by IN ${PEOPLE}))`;
const GAMES_IN = "(provider, league, event_id) IN (SELECT provider, league, event_id FROM season_events WHERE season_id = ANY($S::uuid[]))";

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
  game_invites: "league_id = ANY($L::uuid[])",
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
  // couch when it's about one of the group's seasons, as its sports rooms do; a database from before 0110 has only league chat.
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
  // Results put right from the Episodes tab (0492): every fix to its seasons, whoever sent it, as the flags are; the second opinions its own
  // couches asked for.
  result_fixes: "season_id = ANY($S::uuid[])",
  result_fix_people: "fix_id IN (SELECT id FROM result_fixes WHERE season_id = ANY($S::uuid[]))",
  result_opinions: `season_id = ANY($S::uuid[]) AND couch_id IN ${COUCHES}`,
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
  // And what our AI found about them, with its check of each (0506).
  couch_moment_checks: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])) AND season_id = ANY($S::uuid[])",
  couch_moment_looks: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])) AND season_id = ANY($S::uuid[])",
  // How results get in (0115): One tap unlocked for the group's couches on its seasons, and who unlocked it.
  results_plans: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])) AND season_id = ANY($S::uuid[])",
  admin_changes: `entity = 'settings'
      OR (entity = 'season' AND entity_id IN (SELECT id::text FROM show_seasons WHERE id = ANY($S::uuid[])))
      OR (entity = 'rulebook' AND entity_id IN (SELECT id::text FROM rulebooks WHERE season_id = ANY($S::uuid[]) OR league_id = ANY($L::uuid[])))
      OR (entity = 'fact' AND entity_id IN (SELECT id::text FROM season_decisions WHERE season_id = ANY($S::uuid[])))
      OR (entity = 'castaway' AND entity_id IN (SELECT id::text FROM season_cast WHERE season_id = ANY($S::uuid[])))
      OR (entity = 'couch' AND entity_id IN (SELECT couch_id::text FROM leagues WHERE id = ANY($L::uuid[])))`,
  shows: "id IN (SELECT show_id FROM show_seasons WHERE id = ANY($S::uuid[]))",
  show_cuts: "show_id IN (SELECT show_id FROM show_seasons WHERE id = ANY($S::uuid[]))",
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
  // Before 0115 a run was only ever the clock's: no couch, nobody asking.
  bot_research_runs: (cols) => `season_id = ANY($S::uuid[])${cols.includes("couch_id") ? ` AND (couch_id IS NULL OR couch_id IN ${COUCHES}) AND (asked_by IS NULL OR asked_by IN ${PEOPLE})` : ""}`,
  ai_usage: `season_id = ANY($S::uuid[]) AND (couch_id IS NULL OR couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])))
      AND (league_id IS NULL OR league_id = ANY($L::uuid[]))
      AND (user_id IS NULL OR user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[])))`,
  // The couch's polls (0129): the group's couches' polls on its seasons, and their votes.
  episode_notes: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])) AND season_id = ANY($S::uuid[])",
  // Points saved with a name (0509): the group's couches'.
  point_sets: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[]))",
  couch_polls: "couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[])) AND season_id = ANY($S::uuid[])",
  couch_poll_votes: `poll_id IN (SELECT id FROM couch_polls WHERE couch_id IN (SELECT couch_id FROM leagues WHERE id = ANY($L::uuid[]))
      AND season_id = ANY($S::uuid[]))`,
  episode_research: "(show_id, season_number) IN (SELECT show_id, season_number FROM show_seasons WHERE id = ANY($S::uuid[]))",
  episode_research_items: `league_id = ANY($L::uuid[]) AND research_id IN (SELECT er.id FROM episode_research er
      JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number WHERE ss.id = ANY($S::uuid[]))`,
  wiki_extractions: "(show_id, season_number) IN (SELECT show_id, season_number FROM show_seasons WHERE id = ANY($S::uuid[]))",

  // What's kept beside a game's state and read into its score. Secret roles (0210): the deal, which a restored game would otherwise
  // make again among other seats. Twists (0211) and the host's cards (0212): a filed one is stamped on its episode from here at every
  // read, so without its row the episode plays the fallback. The couch's word (0472), the line an over/under was answered at (0306),
  // the bot's own calls (0206), the votes on a change of format or a new moment (0205), and who made a shared seat's move (0202).
  secret_role_deals: "league_id = ANY($L::uuid[])",
  twist_choices: "league_id = ANY($L::uuid[])",
  host_cards: "league_id = ANY($L::uuid[])",
  couch_words: "league_id = ANY($L::uuid[])",
  question_lines: "league_id = ANY($L::uuid[])",
  bot_calls: "league_id = ANY($L::uuid[])",
  stage_change_votes: "league_id = ANY($L::uuid[])",
  seat_moves: "league_id = ANY($L::uuid[])",
  // The calls a couch answered while a sports game was on (0491), its victory laps (0452), how far each has read its leagues' rooms
  // (0314), and the pictures it set for its teams (0450: bytes, a few KB to 40 KB each).
  midgame_calls: `couch_id IN ${COUCHES}`,
  midgame_call_answers: `call_id IN (SELECT id FROM midgame_calls WHERE couch_id IN ${COUCHES})`,
  midgame_asks: `couch_id IN ${COUCHES}`,
  sports_laps: `couch_id IN ${COUCHES}`,
  league_chat_reads: `couch_id IN ${COUCHES}`,
  couch_pictures: `couch_id IN ${COUCHES}`,
  // A super admin's test couch (0151): its games and players are in with everyone's, and only these rows say they aren't real people.
  test_couches: `couch_id IN ${COUCHES}`,
  test_players: `couch_id IN ${COUCHES}`,
  // Show calls (0467): the group's couches' on its seasons' episodes and its people's on their own, the answers and what was said happened.
  show_calls: SHOW_CALLS_IN,
  show_call_answers: `call_id IN (SELECT id FROM show_calls WHERE ${SHOW_CALLS_IN})`,
  show_call_said: `call_id IN (SELECT id FROM show_calls WHERE ${SHOW_CALLS_IN})`,
  // A night's polls (0545): the episodes' own, and what the group's people said with their couches or alone (someone else's stay out: they'd bring that person along).
  night_polls: "season_id = ANY($S::uuid[])",
  night_poll_answers: `season_id = ANY($S::uuid[]) AND user_id IN ${PEOPLE} AND (couch_id IS NULL OR couch_id IN ${COUCHES})`,
  // Public lobbies (0546) the group's people are in, and their own seats: everybody else in one is a stranger, and would bring themselves along. The lines they took down (0547).
  lobbies: `season_id = ANY($S::uuid[]) AND id IN (SELECT lobby_id FROM lobby_seats WHERE user_id IN ${PEOPLE})`,
  lobby_seats: `season_id = ANY($S::uuid[]) AND user_id IN ${PEOPLE}`,
  lobby_asks: "season_id = ANY($S::uuid[])",
  lobby_out: `user_id IN ${PEOPLE} AND lobby_id IN (SELECT id FROM lobbies WHERE season_id = ANY($S::uuid[])) AND lobby_id IN (SELECT lobby_id FROM lobby_seats WHERE user_id IN ${PEOPLE})`,
  lobby_started: `season_id = ANY($S::uuid[]) AND user_id IN ${PEOPLE}`,
  lobby_settled: "season_id = ANY($S::uuid[])",
  lobby_says: `season_id = ANY($S::uuid[]) AND user_id IN ${PEOPLE}`,
  lines_down: `season_id = ANY($S::uuid[]) AND by_user IN ${PEOPLE}`,
  // What a season's games are graded on: the cards the bot chose (0208), the outside numbers read once (0213), the trivia a round is
  // (0140: its key is read from the questions every time, less those an admin pulled) and bingo's bank (0146: a computer player's card
  // is dealt from it at every read). Everyone's flags: they decide what's left of both.
  card_choices: "season_id = ANY($S::uuid[])",
  outside_numbers: "season_id = ANY($S::uuid[])",
  trivia_questions: "season_id = ANY($S::uuid[])",
  trivia_flags: "question_id IN (SELECT id FROM trivia_questions WHERE season_id = ANY($S::uuid[]))",
  bingo_squares: "season_id = ANY($S::uuid[])",
  bingo_square_flags: "square_id IN (SELECT id FROM bingo_squares WHERE season_id = ANY($S::uuid[]))",
  // A sport's season (0148, 0150, 0300, 0304, 0464): which games its episodes are, how it was made (a matchup's games, a slate's weeks),
  // each game's final, line and plays, and its players' lines.
  season_events: "season_id = ANY($S::uuid[])",
  sports_events: GAMES_IN,
  sports_plays: GAMES_IN,
  sports_matchups: "season_id = ANY($S::uuid[])",
  sports_slates: "season_id = ANY($S::uuid[])",
  sports_links: "season_id = ANY($S::uuid[])",
  game_lines: "season_id = ANY($S::uuid[])",
  // A season's moments and games written for it (0473, 0437), an episode's own runs (0431), answers waiting for the desk (0426, 0432),
  // what the couches say of a show change (0116), who set the show up and how (0122, 0160), results asked for (0152), and the catch-up
  // with what it holds for the desk (0441).
  season_moment_suggestions: "season_id = ANY($S::uuid[])",
  season_game_ideas: "season_id = ANY($S::uuid[])",
  bot_research_episodes: "season_id = ANY($S::uuid[])",
  season_cast_answers: "season_id = ANY($S::uuid[])",
  rulebook_answers: `rulebook_id IN ${RULEBOOKS}`,
  rulebook_notices: "season_id = ANY($S::uuid[])",
  rulebook_notice_votes: "notice_id IN (SELECT id FROM rulebook_notices WHERE season_id = ANY($S::uuid[]))",
  show_setups: "season_id = ANY($S::uuid[])",
  season_fills: "season_id = ANY($S::uuid[])",
  library_imports: "season_id = ANY($S::uuid[])",
  // An episode's questions are its season's; a game's own only with that game, and what was said by whoever's in one of these.
  story_questions: "season_id = ANY($S::uuid[]) AND (league_id IS NULL OR league_id = ANY($L::uuid[]))",
  story_says: "question_id IN (SELECT id FROM story_questions WHERE season_id = ANY($S::uuid[]) AND (league_id IS NULL OR league_id = ANY($L::uuid[]))) AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))",
  story_asks: "league_id = ANY($L::uuid[])",
  story_counts: "season_id = ANY($S::uuid[]) AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))",
  story_watch: "season_id = ANY($S::uuid[])",
  season_hours: "season_id = ANY($S::uuid[])",
  season_calls: "season_id = ANY($S::uuid[])",
  season_awards: "season_id = ANY($S::uuid[])",
  award_nominees: "season_id = ANY($S::uuid[])",
  award_reads: "season_id = ANY($S::uuid[])",
  award_voices: `season_id = ANY($S::uuid[]) AND (couch_id IS NULL OR couch_id IN ${COUCHES}) AND (source <> 'self' OR by_user IN ${PEOPLE})`,
  award_words: "season_id = ANY($S::uuid[])",
  award_told: `season_id = ANY($S::uuid[]) AND user_id IN ${PEOPLE}`,
  award_deserved: `season_id = ANY($S::uuid[]) AND user_id IN ${PEOPLE}`,
  season_outs: "season_id = ANY($S::uuid[]) AND user_id IN (SELECT user_id FROM league_memberships WHERE league_id = ANY($L::uuid[]))",
  research_asks: "season_id = ANY($S::uuid[])",
  season_catchups: "season_id = ANY($S::uuid[])",
  catchup_episodes: "season_id = ANY($S::uuid[])",
  catchup_holds: "season_id = ANY($S::uuid[])",
  catchup_answers: "season_id = ANY($S::uuid[])",
  // The games the group's people typed (0214; a team's has no season), the Reddit threads they pasted (0475) and what they reported (0001).
  game_word_asks: `user_id IN ${PEOPLE} AND (season_id IS NULL OR season_id = ANY($S::uuid[]))`,
  reddit_picks: `set_by IN ${PEOPLE}`,
  issue_reports: `league_id = ANY($L::uuid[]) OR user_id IN ${PEOPLE}`,
  // The site's switches (0027), whole, as its lines in the desk's history are.
  app_settings: "TRUE",
  // What the group's people keep for themselves: the days they came (0157: couch points), their pictures (0135, 0455: bytes, 100 KB and
  // 400 KB at most), teams and leagues followed (0307, 0313), saved games (0442), the sports games they've shown, are watching later or
  // left partway (0470, 0438, 0465), suggestions put away (0459), and what they said on the way in (0471).
  user_days: `user_id IN ${PEOPLE}`,
  user_pictures: `user_id IN ${PEOPLE}`,
  league_art_pictures: `user_id IN ${PEOPLE}`,
  team_follows: `user_id IN ${PEOPLE}`,
  league_follows: `user_id IN ${PEOPLE}`,
  saved_games: `user_id IN ${PEOPLE}`,
  sports_shown: `user_id IN ${PEOPLE}`,
  sports_recordings: `user_id IN ${PEOPLE}`,
  sports_places: `user_id IN ${PEOPLE}`,
  sports_suggestion_dismissals: `user_id IN ${PEOPLE}`,
  early_access_answers: `user_id IN ${PEOPLE}`,
  kept_nights: `user_id IN ${PEOPLE}`,
};
// The leagues' chat, their couches' about the group's seasons (0110), and their couches' rooms for a sport's league (0314: no season).
function CHAT_IN(chatCols) {
  if (!chatCols.includes("couch_id")) return "league_id = ANY($L::uuid[])";
  const room = chatCols.includes("sports_league") ? " OR sports_league IS NOT NULL" : "";
  // Since 0510: what's said to the couch on no show, and what the group's people said watching one of its seasons alone.
  const placed = chatCols.includes("said_in");
  const alone = placed ? ` OR (league_id IS NULL AND couch_id IS NULL AND season_id = ANY($S::uuid[]) AND user_id IN ${PEOPLE})` : "";
  return `(league_id = ANY($L::uuid[]) OR (league_id IS NULL AND couch_id IN ${COUCHES} AND (season_id = ANY($S::uuid[])${room}${placed ? " OR season_id IS NULL" : ""}))${alone})`;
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
    await C.readAsText(db);

    // A group's games, and their stages (0203: leagues of their own, on no group).
    const staged = (await C.columnsOf(db, "leagues")).includes("stage_of");
    const { rows: leagues } = await db.query(
      `SELECT id, slug, name, md5(state::text) AS state_hash, state->'settings'->>'showId' AS show_slug, state->'settings'->>'wikiSeason' AS season
         FROM leagues ${groupId ? `WHERE group_id = $1${staged ? " OR stage_of IN (SELECT id FROM leagues WHERE group_id = $1)" : ""}` : ""} ORDER BY slug`,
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
    for (const table of [...C.LEAGUE_TABLES, ...C.SEASON_TABLES, ...C.OWN_TABLES].filter((t) => present.includes(t))) await take(table, groupId ? await sliceOf(table) : "TRUE");

    // Rows pointed at from outside their slice, then the people every row so far points at.
    for (const table of PULLED) {
      const have = new Set((parsed[table] || []).map((r) => r.id));
      const want = new Set();
      for (const fk of fks.filter((f) => f.refTable === table && f.columns.length === 1 && parsed[f.table])) {
        for (const r of parsed[fk.table]) if (r[fk.columns[0]] != null && !have.has(r[fk.columns[0]])) want.add(r[fk.columns[0]]);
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
    const unlisted = await C.unlisted(db);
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
      unlisted,
    };
    fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");

    const width = Math.max(...present.map((t) => t.length));
    for (const t of present) console.log(`  ${t.padEnd(width)}  ${String(tables[t].rows).padStart(6)}`);
    console.log(`[backup] ${leagues.length} leagues, ${seasonIds.length} seasons, ${tables.user.rows} people -> ${outDir}`);
    if (unlisted.length) {
      console.log(`[backup] NOT BACKED UP, and nothing says why: ${unlisted.map((t) => `${t.table} (${t.rows} rows)`).join(", ")}. The database has ${
        unlisted.length === 1 ? "a table" : "tables"
      } this code doesn't know: back up again from code with its migration, or list it in scripts/backup-common.js.`);
    }
  } catch (e) {
    await db.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    db.release();
    await pool.end();
  }
}

// Required (the unit test), it runs nothing and gives the slices.
module.exports = { GROUP_SLICES };

if (require.main === module)
  main().catch((e) => {
    console.error(`[backup] ${e.message}`);
    process.exitCode = 1;
  });
