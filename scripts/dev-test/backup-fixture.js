/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only test bank: linked-fixture.js's group of three leagues, filled so that every table a league backup
// holds (scripts/backup-common.js) has rows: a zt show, season and format of its own; a second person;
// cast, results, research, rule and cast changes, wiki reads and proposals; invites, a ruleset, waiver claims,
// blind picks, team notes, chat with a reaction and reads (and the couch's own chat about the season, with its
// read: step 4); settings and notification prefs; rulebooks (the season's, with a show change and a suggested fix, a
// league's own copy, a library starting point) and a line in the desk's history (step 6b part 2). Also the foreign
// key cycles (the group's favourite league, a league's ruleset, a season's and a league's rulebook); and an answer the
// couch gave for one of its own moments (step 6b part 3), a draft result the couch scored live (community scoring, 0457), and
// one league outside the group that a cast change points at, so a --group backup has a reference to settle. Since 2026-12-22 also a
// stage of a game (a league of its own, on no group), what's kept beside a game's state (secret roles, a twist, a host's card, the
// couch's word, a line, the bot's call), calls on a show and mid-game, pictures as big as the database takes, a sport's game with its
// final and plays, the bot's trivia and bingo bank, what waits for the desk, and what people keep for themselves. The rows are there to
// be carried, not played: games that score by them are check-restored-games.js's.
//
//   node scripts/dev-test/backup-fixture.js up      create (or refresh) it, print the group id
//   node scripts/dev-test/backup-fixture.js down    remove every row it made
//
// Also a module: `const { up, down } = require("./backup-fixture")`; `up` resolves { groupId, leagues }.
// Everything is keyed on zt- slugs, the zt-show / zt-format ids and zt_ usernames. Never run it against a
// real database (it refuses a non-local one).
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Pool } = require("pg");
const linked = require("./linked-fixture");
const { sayOnNight } = require("./said-lines");

const SHOW = "zt-show";
const FORMAT = "zt-format";
const ANN = "zt_bk_ann";
// Nobody's sports data (as the gameplay bench's is): no job asks a provider about it.
const PROVIDER = "zt-backup";
/** `size` bytes for a picture: every value there is, in order, then noise (what a careless text column would lose). */
const bytes = (size) => Buffer.concat([Buffer.from(Array.from({ length: 256 }, (_, i) => i)), crypto.randomBytes(size - 256)]);

async function down(pool) {
  await pool.query("DELETE FROM shows WHERE slug = $1", [SHOW]); // seasons, cast, results, research, wiki reads go with it
  await pool.query("DELETE FROM show_formats WHERE id = $1", [FORMAT]);
  // None of these hangs off the show: the desk's history names things by id, and a library rulebook has no season.
  await pool.query("DELETE FROM admin_changes WHERE text LIKE 'zt:%'");
  await pool.query("DELETE FROM rulebooks WHERE owner_kind = 'library' AND name LIKE 'zt %'");
  // An AI ask's row outlives everything it names (0490: each is set to null), as a report and a pasted thread do; a sport's game and a
  // switch hang off nothing.
  await pool.query("DELETE FROM ai_usage WHERE feature = 'zt-backup'");
  await pool.query("DELETE FROM issue_reports WHERE message LIKE 'zt:%'");
  await pool.query("DELETE FROM reddit_picks WHERE title LIKE 'zt:%'");
  await pool.query("DELETE FROM sports_plays WHERE provider = $1", [PROVIDER]);
  await pool.query("DELETE FROM sports_events WHERE provider = $1", [PROVIDER]);
  await pool.query("DELETE FROM app_settings WHERE key = 'zt_backup'");
  await linked.down(pool); // every zt- league (zt-outside included), the group, zt_tester
  await pool.query(`DELETE FROM "user" WHERE username = $1`, [ANN]);
}

async function up(pool) {
  await down(pool);
  const leagues = await linked.up(pool);
  const [classic, roster, poolLeague] = leagues.map((l) => l.leagueId);
  const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
  const { id: me, group_id: groupId } = await one(
    `SELECT u.id, l.group_id FROM "user" u JOIN leagues l ON l.created_by = u.id WHERE u.username = $1 AND l.id = $2`,
    [linked.USERNAME, classic]
  );
  const ann = (await one(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt")
    VALUES ('zt_bk_ann_id', $1, 'zt_bk_ann@example.invalid', true, $1, $1, now(), now()) RETURNING id`, [ANN])).id;
  const players = (await one("SELECT state->'players' AS p FROM leagues WHERE id = $1", [classic])).p;
  await pool.query(`INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'member')`, [classic, ann, players[1].id]);

  // The leagues play a zt season of a zt show with a zt format.
  await pool.query(`INSERT INTO show_formats (id, name, status, proposal, created_by) VALUES ($1, 'ZT format', 'draft', '{}', $2)`, [FORMAT, me]);
  const show = (await one(`INSERT INTO shows (slug, name, format, created_by) VALUES ($1, 'ZT Show', $2, $3) RETURNING id`, [SHOW, FORMAT, me])).id;
  const season = (await one(
    `INSERT INTO show_seasons (show_id, season_number, name, status, cast_created_by_league) VALUES ($1, 1, 'ZT Show 1', 'airing', $2) RETURNING id`,
    [show, classic]
  )).id;
  await pool.query(
    `UPDATE leagues SET state = jsonb_set(jsonb_set(state, '{settings,showId}', to_jsonb($1::text)), '{settings,wikiSeason}', '1') WHERE id = ANY($2::uuid[])`,
    [SHOW, [classic, roster, poolLeague]]
  );
  const outside = (await one(
    `INSERT INTO leagues (name, slug, join_code, state, created_by) SELECT 'ZT Outside', 'zt-outside', 'ZTOUTS', state, created_by FROM leagues WHERE id = $1 RETURNING id`,
    [classic]
  )).id;

  // Season level.
  const cast = (await one(`INSERT INTO season_cast (season_id, name, tribe_name, sort_order) VALUES ($1, 'Castaway 0', 'Red', 0) RETURNING id`, [season])).id;
  await pool.query(`INSERT INTO season_cast (season_id, name, tribe_name, sort_order) VALUES ($1, 'Castaway 1', 'Blue', 1)`, [season]);
  await pool.query(
    `INSERT INTO season_cast_changes (season_id, season_cast_id, field, before, after, changed_by, by_league) VALUES ($1, $2, 'tribe_name', 'Red', 'Blue', $3, $4)`,
    [season, cast, ann, outside]
  );
  const extraction = (await one(
    `INSERT INTO wiki_extractions (show_id, season_number, kind, payload, provenance) VALUES ($1, 1, 'episodes', '{"episodes": []}', '{}') RETURNING id`,
    [show]
  )).id;
  const research = (await one(
    `INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance) VALUES ($1, 1, 1, '{"exiled": ["Castaway 0"]}', '{}') RETURNING id`,
    [show]
  )).id;
  const decision = (await one(
    `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, extraction_id, research_id, sources, status, decided_by)
     VALUES ($1, 1, 'exiled', 'Castaway 0', '', '', $2, $3, ARRAY['wiki', 'research'], 'accepted', $4) RETURNING id`,
    [season, extraction, research, me]
  )).id;
  await pool.query(`INSERT INTO season_rule_changes (season_id, status, summary, proposal, created_by) VALUES ($1, 'draft', 'zt', '{}', $2)`, [season, me]);
  await pool.query(
    `INSERT INTO season_episodes (season_id, number, air_at, runtime_min, note, reported_in) VALUES ($1, 2, '2026-11-05T01:00:00Z', 120, 'zt: a week off', 1)`,
    [season]
  );
  await pool.query(
    `INSERT INTO episode_research_items (league_id, research_id, episode_number, kind, castaway_name, sources, decided_by) VALUES ($1, $2, 1, 'exiled', 'Castaway 0', ARRAY['zt'], $3)`,
    [classic, research, me]
  );
  await pool.query(`INSERT INTO league_applied_decisions (league_id, decision_id, decided_at, detail) VALUES ($1, $2, now(), '{"zt": true}')`, [classic, decision]);
  await pool.query(`INSERT INTO wiki_proposals (league_id, kind, payload, provenance) VALUES ($1, 'eliminations', '{}', '{}')`, [classic]);
  await pool.query(
    `INSERT INTO wiki_proposal_items (league_id, extraction_id, episode_number, kind, castaway_name, method, event_type, decided_by) VALUES ($1, $2, 1, 'exiled', 'Castaway 0', '', '', $3)`,
    [classic, extraction, me]
  );

  // League level, both cycles included.
  const ruleset = (await one(`INSERT INTO league_rulesets (league_id, name, data, parent_kind, created_by) VALUES ($1, 'ZT rules', '{}', 'none', $2) RETURNING id`, [roster, me])).id;
  await pool.query("UPDATE leagues SET ruleset_id = $1 WHERE id = $2", [ruleset, roster]);
  await pool.query("UPDATE league_groups SET favorite_league_id = $1, name = 'ZT couch' WHERE id = $2", [poolLeague, groupId]);
  await pool.query(`INSERT INTO league_invites (league_id, invited_by, identifier, player_id) VALUES ($1, $2, 'zt_someone', $3)`, [classic, me, players[2].id]);
  await pool.query(`INSERT INTO waiver_claims (league_id, period_id, player_id, pairs, updated_by) VALUES ($1, 'zt-p1', $2, '[]', $3)`, [roster, players[0].id, me]);
  await pool.query(`INSERT INTO blind_draft_picks (league_id, player_id, castaway_ids, locked_at) VALUES ($1, $2, '["k1", "k2"]', now())`, [classic, players[0].id]);
  await pool.query(`INSERT INTO draft_queues (league_id, player_id, castaway_ids) VALUES ($1, $2, '["k3", "k1"]')`, [classic, players[0].id]);
  await pool.query(`INSERT INTO game_join_requests (league_id, user_id, decided_at, decided_by, outcome) VALUES ($1, $2, now(), $3, 'let-in')`, [classic, ann, me]);
  await pool.query(`INSERT INTO episode_team_notes (league_id, episode_number, player_id, why_text) VALUES ($1, 1, $2, 'zt: why')`, [classic, players[0].id]);
  // A game's answers (0200, step A4): the tester's on Episode 1.
  await pool.query(`INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by) VALUES ($1, $2, 'zt-q', 1, '"yes"', $3)`, [classic, players[0].id, me]);
  const msg = (await one(`INSERT INTO chat_messages (league_id, user_id, author_name, type, text) VALUES ($1, $2, $3, 'message', 'zt hi') RETURNING id`, [classic, me, linked.USERNAME])).id;
  await pool.query(`INSERT INTO chat_messages (league_id, user_id, author_name, type, text, edited_at) VALUES ($1, $2, $3, 'message', 'zt hey', now())`, [poolLeague, ann, ANN]);
  await pool.query(`INSERT INTO chat_reactions (message_id, user_id, emoji) VALUES ($1, $2, '🔥')`, [msg, ann]);
  await pool.query(`INSERT INTO chat_reads (league_id, user_id, last_read_at) VALUES ($1, $2, now())`, [classic, me]);
  await pool.query(`INSERT INTO user_settings (user_id, show_results_immediately) VALUES ($1, true) ON CONFLICT (user_id) DO NOTHING`, [me]);
  await pool.query(`INSERT INTO notification_prefs (user_id, disabled) VALUES ($1, '["chat"]')`, [ann]);
  // Couches and follows (step 0b): the group is one couch, with an invite code, and both people follow the season.
  const couch = (await one(`INSERT INTO couches (name, created_by) VALUES ('ZT couch', $1) RETURNING id`, [me])).id;
  await pool.query("UPDATE leagues SET couch_id = $1 WHERE id = ANY($2::uuid[])", [couch, [classic, roster, poolLeague]]);
  await pool.query(`INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, 'owner', 'game'), ($1, $3, 'member', 'couch')`, [couch, me, ann]);
  await pool.query(`INSERT INTO couch_invites (code, couch_id, created_by) VALUES ('ZTCOUCH1', $1, $2)`, [couch, me]);
  // A game's own link (0517), and whose link somebody came by.
  await pool.query(`INSERT INTO game_invites (code, league_id, created_by) VALUES ('ZTGAME01', $1, $2)`, [classic, me]);
  await pool.query(`UPDATE league_memberships SET invited_by = $2 WHERE league_id = $1 AND user_id = $3`, [classic, me, ann]);
  await pool.query(`INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 4), ($3, $2, 0)`, [me, season, ann]);
  // The couch's own chat about the season (step 4, migration 0110: no league), with a reaction, and how far it's read.
  const couchMsg = (await one(`INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text) VALUES ($1, $2, $3, $4, 'message', 'zt couch hi') RETURNING id`, [
    couch, season, ann, ANN,
  ])).id;
  await pool.query(`INSERT INTO chat_reactions (message_id, user_id, emoji) VALUES ($1, $2, '👍')`, [couchMsg, me]);
  await pool.query(`INSERT INTO couch_chat_reads (couch_id, season_id, user_id, last_read_at) VALUES ($1, $2, $3, now())`, [couch, season, me]);
  // A line in Recent changes (0111), with its undo.
  await pool.query(
    `INSERT INTO league_changes (batch, league_id, user_id, kind, tier, episode, text, undo, undo_until)
     VALUES (gen_random_uuid(), $1, $2, 'settings', 1, NULL, 'zt changed a setting', '{"type":"settings","field":"zt","before":1,"after":2}', now() + interval '1 day')`,
    [classic, me]
  );
  // Results from everyone (0112): a couch's submission sourcing the season's result, a flag on it, and a house ruling.
  const sent = (await one(
    `INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance, source, submitted_by, couch_id, covers)
     VALUES ($1, 1, 1, '{"facts": []}', '{}', 'paste', $2, $3, '{"people": ["Castaway 0"], "kinds": null}') RETURNING id`,
    [show, ann, couch]
  )).id;
  await pool.query(`INSERT INTO fact_sources (decision_id, research_id, method, confidence) VALUES ($1, $2, '', 'high')`, [decision, sent]);
  await pool.query(`INSERT INTO fact_disputes (season_id, episode_number, decision_id, user_id, couch_id, reason, note) VALUES ($1, 1, $2, $3, $4, 'didnt-happen', 'zt: it was the other one')`, [
    season, decision, ann, couch,
  ]);
  await pool.query(`INSERT INTO league_rulings (league_id, decision_id, keeps, ruled_by) VALUES ($1, $2, '{"kind": "exiled"}', $3)`, [classic, decision, me]);
  // The same result put right from the Episodes tab (0492): ann's fix, the tester saying so too and settling it by hand, its line in the desk's
  // History, and what ann was asked about it first.
  const line = (await one(`INSERT INTO admin_changes (entity, entity_id, action, text, undo, user_id) VALUES ('season', $1, 'episode', 'zt: Episode 1 fixed', '{"type": "fix"}', $2) RETURNING id`, [season, me])).id;
  const fix = (await one(
    `INSERT INTO result_fixes (season_id, episode_number, verb, about, takes, puts, note, state, settled_how, settled_by, settled_at, why, pages, sure, done, moved, change_id)
     VALUES ($1, 1, 'person', '{"type": "exiled", "names": ["Castaway 0"]}', $2::jsonb, '[{"name": "Castaway 1", "type": "exiled"}]', 'zt: it was the other one', 'fixed', 'hand', $3, now(), 'zt: seen on air',
             '["https://zt.example/recap"]', true, '{"takes": [], "puts": [{"name": "Castaway 1", "type": "exiled"}]}', $4::jsonb, $5) RETURNING id`,
    [season, JSON.stringify([{ id: decision, name: "Castaway 0", type: "exiled" }]), me, JSON.stringify({ [classic]: { points: { [players[0].id]: -1 }, places: {} } }), line]
  )).id;
  await pool.query(`INSERT INTO result_fix_people (fix_id, user_id, couch_id, by_hand) VALUES ($1, $2, $4, false), ($1, $3, NULL, true)`, [fix, ann, me, couch]);
  await pool.query(
    `INSERT INTO result_opinions (season_id, episode_number, type, name, couch_id, asked_by, asked_of, answer, words, answered_at) VALUES ($1, 1, 'exiled', 'Castaway 0', $2, $3, $4, 'no', 'zt: it was the other one', now())`,
    [season, couch, me, ann]
  );
  // Rulebooks (0107; backed up since step 6b part 2) and the desk (0113): the season's, edited, which the season points
  // back at; a league's own copy, which the league points back at; a starting point in the library; a show change, a
  // suggested fix, and the desk's line for the change.
  const book = (await one(`INSERT INTO rulebooks (name, owner_kind, season_id, status, blocks, version) VALUES ('ZT rulebook', 'season', $1, 'in_force', '{"kind": "competition"}', 2) RETURNING id`, [season])).id;
  await pool.query("UPDATE show_seasons SET rulebook_id = $1 WHERE id = $2", [book, season]);
  const own = (await one(
    `INSERT INTO rulebooks (name, owner_kind, league_id, season_id, status, blocks, parent_kind, parent_id) VALUES ('ZT own copy', 'league', $1, $2, 'in_force', '{"kind": "competition"}', 'rulebook', $3) RETURNING id`,
    [classic, season, book]
  )).id;
  await pool.query("UPDATE leagues SET rulebook_id = $1 WHERE id = $2", [own, classic]);
  await pool.query(`INSERT INTO rulebooks (name, owner_kind, is_template, status, blocks) VALUES ('zt starting point', 'library', true, 'in_force', '{"kind": "competition"}')`);
  await pool.query(`INSERT INTO rulebook_edits (rulebook_id, kind, from_episode, status, summary, base_version, created_by) VALUES ($1, 'show_changed', 3, 'in_force', 'zt: a new twist', 1, $2)`, [book, me]);
  await pool.query(`INSERT INTO rulebook_suggestions (rulebook_id, season_id, user_id, couch_id, about, note) VALUES ($1, $2, $3, $4, 'segment', 'zt: reward is only some weeks')`, [
    book, season, ann, couch,
  ]);
  await pool.query(`INSERT INTO admin_changes (entity, entity_id, action, text, undo, user_id) VALUES ('rulebook', $1, 'showChanged', 'zt: the show changed from Episode 3', '{"type": "rulebookEdit"}', $2)`, [book, me]);
  await pool.query(`INSERT INTO couch_answers (couch_id, season_id, episode_number, moment_id, user_id, picks) VALUES ($1, $2, 1, 'criedAtTribal', $3, '[{"name": "Castaway 0"}]')`, [couch, season, ann]);
  // A note left for a friend at an episode (0501), and a show's cut-out pictures (0499).
  await pool.query("INSERT INTO episode_notes (couch_id, season_id, from_user, to_user, episode, text) VALUES ($1, $2, $3, $4, 1, 'zt: wait for it')", [couch, season, ann, me]);
  await pool.query("INSERT INTO show_cuts (show_id, v, near, far) VALUES ($1, 'zt', '\x0102'::bytea, '\x0304'::bytea)", [show]);
  // And our AI's look at the same moment (0506), with its check of it.
  await pool.query("INSERT INTO couch_moment_checks (couch_id, season_id, moment_id, label, reliable, about, checked_at) VALUES ($1, $2, 'criedAtTribal', 'zt cried', 'high', 'person', now())", [couch, season]);
  await pool.query("INSERT INTO couch_moment_looks (couch_id, season_id, episode_number, moment_id, happened, answered_at) VALUES ($1, $2, 1, 'criedAtTribal', 'unknown', now())", [couch, season]);
  await pool.query(`INSERT INTO results_plans (couch_id, season_id, plan, unlocked_by) VALUES ($1, $2, 'tap', $3)`, [couch, season, ann]);
  // Looks right to us (0124): the couch checked the season's rulebook.
  await pool.query(`INSERT INTO rulebook_checks (rulebook_id, couch_id, user_id) VALUES ($1, $2, $3)`, [book, couch, ann]);
  // Hide from guide (0125): ann hid the show, and a TV listing nobody has made a show of.
  await pool.query(`INSERT INTO guide_hidden (user_id, show_id, tvmaze_id, name) VALUES ($1, $2, NULL, 'ZT Show'), ($1, NULL, 990099, 'ZT Listing')`, [ann, show]);
  // A planned night (0127): ann's watch along for Episode 2's live airing, the tester invited and in.
  const night = (await one(
    `INSERT INTO watch_plans (couch_id, season_id, episode, how, starts_at, created_by) VALUES ($1, $2, 2, 'live', now() + interval '3 days', $3) RETURNING id`,
    [couch, season, ann]
  )).id;
  await pool.query(`INSERT INTO watch_plan_people (plan_id, user_id, answer, invited, answered_at) VALUES ($1, $2, 'in', false, now()), ($1, $3, 'in', true, now())`, [night, ann, me]);
  // Rate it (0128): the tester's stars and take for Episode 1, ann's stars.
  await pool.query(`INSERT INTO episode_ratings (user_id, season_id, episode, stars, take) VALUES ($1, $3, 1, 4, 'zt: a good one'), ($2, $3, 1, 3, NULL)`, [me, ann, season]);
  // React with a GIF (0162): the tester's GIF for Episode 1.
  await pool.query(
    `INSERT INTO episode_gifs (user_id, season_id, episode, gif) VALUES ($1, $2, 1, '{"id":"ztbackup","url":"https://static.klipy.com/zt/backup.gif","w":200,"h":150,"title":"zt"}')`,
    [me, season]
  );
  // Call it (0129): the tester's two calls on Episode 2, what ann said happened in Episode 1, and ann's poll with a vote each.
  await pool.query(`INSERT INTO episode_calls (user_id, season_id, episode, question, answer) VALUES ($1, $2, 2, 'out', 'zt-cast'), ($1, $2, 2, 'm:idolPlayed', 'yes')`, [me, season]);
  await pool.query(`INSERT INTO episode_call_says (user_id, season_id, episode, question, happened) VALUES ($1, $2, 1, 'm:hostSings', true)`, [ann, season]);
  const poll = (await one(
    `INSERT INTO couch_polls (couch_id, season_id, episode, question, options, created_by, closes_at) VALUES ($1, $2, 2, 'zt: who goes next?', '[{"key": "1", "label": "Castaway 0"}, {"key": "2", "label": "Castaway 1"}]', $3, now() + interval '3 days') RETURNING id`,
    [couch, season, ann]
  )).id;
  await pool.query(`INSERT INTO couch_poll_votes (poll_id, user_id, option) VALUES ($1, $2, '1'), ($1, $3, '2')`, [poll, ann, me]);
  // Bingo and trivia (0130): the tester's card for Episode 1 with two squares ticked, and ann's trivia play on the show.
  const card = (await one(
    `INSERT INTO bingo_cards (user_id, season_id, episode, squares) VALUES ($1, $2, 1, '[{"key": "m:idolPlayed", "label": "Played an idol"}, {"key": "free", "label": "Free"}]') RETURNING id`,
    [me, season]
  )).id;
  await pool.query(`INSERT INTO bingo_marks (card_id, square) VALUES ($1, 0), ($1, 2)`, [card]);
  await pool.query(`INSERT INTO trivia_plays (user_id, show_id, week, season_id, score, questions, answers) VALUES ($1, $2, '2026-10-26', $3, 2, 3, '{"winner:zt": "Castaway 0"}')`, [
    ann, show, season,
  ]);
  // Watch along (0131): ann's comment and a GIF said to the couch at moments of Episode 1, and the tester's reaction on their own.
  await pool.query(
    `INSERT INTO watch_reactions (season_id, episode, runtime_ms, user_id, couch_id, kind, text, gif) VALUES
       ($1, 1, 61000, $2, $3, 'text', 'zt: that cold open', NULL),
       ($1, 1, 95000, $2, $3, 'gif', NULL, '{"id": "zt1", "url": "https://media.giphy.com/media/zt1/200w.gif", "w": 200, "h": 150, "title": "zt"}'),
       ($1, 1, 120500, $4, NULL, 'fire', NULL, NULL)`,
    [season, ann, couch, me]
  );
  // As they're kept since 0510: ann's line at a moment of Episode 1, the tester's answer to it, a note to herself watching alone, and a line to the
  // couch on no show.
  const along = await sayOnNight(pool, { seasonId: season, episode: 1, ms: 61000, userId: ann, couchId: couch, text: "zt: that opening again" });
  await pool.query("UPDATE chat_messages SET answers = $2 WHERE id = $1", [await sayOnNight(pool, { seasonId: season, episode: 1, ms: 61000, userId: me, couchId: couch, text: "zt: right?" }), along]);
  await sayOnNight(pool, { seasonId: season, episode: 1, ms: 90000, userId: ann, couchId: null, kind: "note", text: "zt: alone" });
  await pool.query("INSERT INTO chat_messages (couch_id, user_id, author_name, type, text, episode, said_in) VALUES ($1, $2, $3, 'message', 'zt: dinner?', 0, 'couch')", [couch, ann, ANN]);
  // Community scoring (0457): ann's draft of Episode 1's Immunity winner, scored to the couch, the tester agreeing with it
  // live, and the tester having opened it.
  const live = (await one(
    `INSERT INTO live_results (season_id, episode, couch_id, entry, kind, moment, people) VALUES ($1, 1, $2, 'immunityChallenge', 'event', 'individualImmunity', '{"Castaway 0"}') RETURNING id`,
    [season, couch]
  )).id;
  await pool.query(`INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode) VALUES ($1, $2, 1800000, 'stream'), ($1, $3, 1810000, 'live')`, [live, ann, me]);
  await pool.query(`INSERT INTO live_result_marks (result_id, user_id, revealed_at) VALUES ($1, $2, now())`, [live, me]);
  // And one of research's results nobody scored (0458), opened by the tester.
  await pool.query(`INSERT INTO live_research_marks (season_id, episode, item, user_id, revealed_at) VALUES ($1, 1, 'rs_00000000000000000001', $2, now())`, [season, me]);

  // The bot's run log (0065) and the AI ask it made (0490): the clock's quick check on Episode 1 (its parsed answer, which a backup
  // leaves out), ann's One tap, and the ask's row, the tester's.
  const botRun = (await one(
    `INSERT INTO bot_research_runs (season_id, episode_number, slot, kind, finished_at, ok, message, result, seconds)
     VALUES ($1, 1, 'quick@5', 'quick', now(), true, 'zt: one went home', '{"left": "zt-parsed-answer"}', 33.4) RETURNING id`,
    [season]
  )).id;
  await pool.query(`INSERT INTO bot_research_runs (season_id, episode_number, slot, kind, couch_id, asked_by) VALUES ($1, 1, 'tap', 'full', $2, $3)`, [season, couch, ann]);
  await pool.query(
    `INSERT INTO ai_usage (feature, way, provider, trigger, user_id, couch_id, league_id, season_id, episode_number, ref, prompt_chars, answer_chars, est_usd, reused_by)
     VALUES ('zt-backup', 'bot', 'chatgpt', 'person', $1, $2, $3, $4, 1, $5, 1200, 900, 0.17, '{"stored": 2}')`,
    [me, couch, classic, season, `run:${botRun}`]
  );

  await beside(pool, { one, me, ann, classic, roster, couch, season, book, botRun, live, players });

  console.log(`[zt] backup fixture up: group ${groupId}, ${leagues.length} linked leagues + a stage + zt-outside, every backed-up table filled`);
  return { groupId, leagues };
}

/** A row or two in each table backups took from 2026-12-22. */
async function beside(pool, { one, me, ann, classic, roster, couch, season, book, botRun, live, players }) {
  const q = (sql, params) => pool.query(sql, params);
  const [p1, p2, p3] = players.map((p) => p.id);

  // A stage of the first game (0203): a league of its own, on the couch and on no group, tied to it by both columns or neither.
  await q(
    `INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id, stage_of, stage_key) SELECT 'ZT Stage', 'zt-stage', 'ZTSTGE', state, created_by, couch_id, id, 'pre' FROM leagues WHERE id = $1`,
    [classic]
  );

  // Kept beside a game's state. Secret roles (0210), twists (0211: one filed, one still open), a host's card (0212), the couch's word
  // (0472), the line an over/under plays by (0306), the bot's call (0206), votes on a change (0205), a shared seat's move (0202).
  await q(`INSERT INTO secret_role_deals (league_id, seed, seats, holders, role) VALUES ($1, 'zt-seed', $2, $3, 'Traitor')`, [classic, JSON.stringify([p1, p2, p3]), JSON.stringify([p2])]);
  await q(`INSERT INTO twist_choices (league_id, episode, player_id, twist, filed, how) VALUES ($1, 5, $2, 'double', true, 'chosen'), ($1, 6, $2, 'double', false, NULL)`, [roster, p1]);
  await q(`INSERT INTO host_cards (league_id, episode, player_id, moments, filed, how) VALUES ($1, 5, $2, ARRAY['idolPlayed', 'rewardWin'], true, 'host')`, [classic, p1]);
  await q(`INSERT INTO couch_words (league_id, question, episode, said_by, answer) VALUES ($1, 'zt-q', 1, $2, '"yes"'), ($1, 'zt-count', 0, $3, '12.5')`, [classic, me, ann]);
  await q(`INSERT INTO question_lines (league_id, question, episode, event_id, line, read_at) VALUES ($1, 'zt-total', 1, 'zt-1', 237.5, now()), ($1, 'zt-total', 2, '', 44, NULL)`, [classic]);
  await q(`INSERT INTO bot_calls (league_id, question, episode, answer, note, made_by) VALUES ($1, 'zt-q', 1, '"no"', 'zt: a hunch', 'stand-in')`, [classic]);
  await q(`INSERT INTO stage_change_votes (league_id, change_key, player_id, vote, user_id) VALUES ($1, 'pre@zt', $2, 'start', $3), ($1, 'moment:zt', $2, 'skip', NULL)`, [classic, p1, me]);
  await q(`INSERT INTO seat_moves (league_id, player_id, kind, episode_id, user_id) VALUES ($1, $2, 'lineup', 'zt-e1', $3)`, [roster, p1, ann]);

  // Calls: on the show (0467: one carried into the next, a computer player's answer, what was said happened, and the couch's draft
  // result scored from it) and mid-game (0491).
  const calls = `INSERT INTO show_calls (season_id, episode, couch_id, made_by, ask, anchor, made_at_ms, span_ms, mode, bots, carried_from) VALUES ($1, $2, $3, $4, '{"form": "zt"}', '{"n": 1}', 61000, 300000, 'stream', 1, $5) RETURNING id`;
  const call = (await one(calls, [season, 1, couch, ann, null])).id;
  await one(calls, [season, 2, couch, ann, call]);
  await one(calls, [season, 1, null, me, null]);
  await q(`INSERT INTO show_call_answers (call_id, who, user_id, answer, at_ms) VALUES ($1, $2, $2, 'Castaway 0', 62000), ($1, 'bot:1', NULL, 'Castaway 1', NULL)`, [call, me]);
  // A night's polls (0545): Episode 1's one, and the tester's answer to it with the couch.
  await q(`INSERT INTO night_polls (season_id, episode, polls) VALUES ($1, 1, '[{"key": "best", "form": "faces", "ask": "Who had the best night?", "at": 1, "when": "end"}]')`, [season]);
  await q(`INSERT INTO night_poll_answers (user_id, season_id, episode, poll, couch_id, answer, asked_ms, at_ms) VALUES ($1, $2, 1, 'best', $3, 'zt-cast', 3600000, 3610000)`, [me, season, couch]);
  // A public lobby (0546) of Episode 1 with the tester in it, its bots and its questions; and a line they took down (0547).
  const lobby = (await one(`INSERT INTO lobbies (season_id, episode, kind, n, seats, bots) VALUES ($1, 1, 'see', 1, 10, '[{"name": "Rex", "picks": {"answers": {"q1": "yes"}}}]') RETURNING id`, [season])).id;
  await q(`INSERT INTO lobby_seats (lobby_id, user_id, season_id, episode, kind, name, colour, face, picks) VALUES ($1, $2, $3, 1, 'see', 'Quick Rose', '#e86f9a', 'cat.none.open.smile', '{"answers": {"q1": "no"}}')`, [lobby, me, season]);
  await q(`INSERT INTO lobby_asks (season_id, episode, questions) VALUES ($1, 1, '[{"shape": "any", "question": "Does somebody find an idol?", "options": null, "about": {"m": "idol"}, "points": 1}]')`, [season]);
  await q(`INSERT INTO lobby_says (user_id, season_id, episode, question, says) VALUES ($1, $2, 1, 'q1', 'yes')`, [me, season]);
  await q(`INSERT INTO lobby_out (lobby_id, user_id) VALUES ($1, $2)`, [lobby, me]);
  await q(`INSERT INTO lobby_started (user_id, season_id, episode, kind, picks, locked_at) VALUES ($1, $2, 1, 'few', NULL, now())`, [me, season]);
  await q(`INSERT INTO lobby_settled (season_id, episode, question, comes) VALUES ($1, 1, 'q1', '["yes"]')`, [season]);
  await q(`INSERT INTO lines_down (source, line, season_id, episode, said, by_user, everybody) VALUES ('reddit', 'zt1', $1, 1, 'zt: a line', $2, true)`, [season, me]);
  await q(`INSERT INTO show_call_said (call_id, user_id, answer, at_ms) VALUES ($1, $2, 'Castaway 0', 90000)`, [call, ann]);
  await q("UPDATE live_results SET call_id = $1 WHERE id = $2", [call, live]);
  const midgame = (await one(
    `INSERT INTO midgame_calls (couch_id, league, event_id, play, at, make, came, came_at) VALUES ($1, 'football/zt', 'zt-1', 'zt-play', now(), '{"ask": "zt: a first down?"}', 'yes', now()) RETURNING id`,
    [couch]
  )).id;
  await q(`INSERT INTO midgame_call_answers (call_id, who, user_id, answer, moment) VALUES ($1, $2, $2, 'yes', now()), ($1, 'bot:Ada', NULL, 'no', NULL)`, [midgame, ann]);
  await q(`INSERT INTO midgame_asks (couch_id, league, event_id, user_id, kind, moment, call_id) VALUES ($1, 'football/zt', 'zt-1', $2, 'football-line', now(), $3), ($1, 'football/zt', 'zt-1', $2, 'football-first', now(), NULL)`, [couch, ann, midgame]);

  // The couch's room for a league (0314): a message, how far ann has read, and the lap it's the message of (0452).
  const room = (await one(
    `INSERT INTO chat_messages (couch_id, sports_league, sports_event, sports_event_name, sports_moment, user_id, author_name, type, text) VALUES ($1, 'football/zt', 'zt-1', 'ZTs at ZTs', 1766400000123, $2, $3, 'message', 'zt: what a game') RETURNING id`,
    [couch, ann, ANN]
  )).id;
  await q(`INSERT INTO league_chat_reads (couch_id, league, user_id, last_read_at) VALUES ($1, 'football/zt', $2, now())`, [couch, ann]);
  await q(
    `INSERT INTO sports_laps (couch_id, league, game_id, user_id, team_id, message_id, skipped, team, opponent, score) VALUES
       ($1, 'football/zt', 'zt-1', $2, '9101', $3, false, '{"name": "ZTs"}', '{"name": "Others"}', ARRAY[24, 17]), ($1, 'football/zt', 'zt-1', $4, '9101', NULL, true, '{"name": "ZTs"}', '{"name": "Others"}', ARRAY[24, 17])`,
    [couch, ann, room, me]
  );

  // Pictures (0450, 0135, 0455), one of each at its most.
  await q(`INSERT INTO couch_pictures (couch_id, key, picture, type, set_by) VALUES ($1, 'team:football/zt:9101', $2, 'image/webp', $3), ($1, 'team:football/zt:9102', $4, 'image/png', $3)`, [couch, bytes(102400), me, bytes(256)]);
  await q(`INSERT INTO user_pictures (user_id, picture, type) VALUES ($1, $2, 'image/jpeg')`, [ann, bytes(102400)]);
  await q(`INSERT INTO league_art_pictures (user_id, league, picture, type, version) VALUES ($1, 'football/zt', $2, 'image/jpeg', 1766400000123)`, [me, bytes(409600)]);

  // A test couch (0151): the tester's, ann standing in for the tester.
  await q(`INSERT INTO test_couches (couch_id, owner_id, source_couch_id, source_season_id, rules) VALUES ($1, $2, $1, $3, 'same')`, [couch, me, season]);
  await q(`INSERT INTO test_players (user_id, couch_id, stands_for, position) VALUES ($1, $2, $3, 1)`, [ann, couch, me]);

  // What the season's games are graded on: a card the bot chose (0208), an outside number and why there was none (0213), a trivia round
  // with a flag (0140), and bingo's bank with one (0146).
  await q(`INSERT INTO card_choices (season_id, episode, asked, moments, cannot, status, run_id) VALUES ($1, 2, '["idolPlayed", "rewardWin"]', '["rewardWin"]', '["idolPlayed"]', 'live', $2)`, [season, botRun]);
  await q(`INSERT INTO outside_numbers (season_id, episode, source, what, after_days, value, why) VALUES ($1, 1, 'tvmaze', 'rating', 7, 8.1, NULL), ($1, 2, 'tvmaze', 'rating', 7, NULL, 'none')`, [season]);
  const trivia = (await one(
    `INSERT INTO trivia_questions (season_id, made_after, episode, kind, question, options, answer, why, source, status, run_id) VALUES ($1, 1, 1, 'cast', 'zt: who went home?', '["Castaway 0", "Castaway 1"]', 'Castaway 0', 'zt', 'https://example.invalid', 'live', $2) RETURNING id`,
    [season, botRun]
  )).id;
  await q(`INSERT INTO trivia_flags (question_id, user_id) VALUES ($1, $2)`, [trivia, me]);
  const square = (await one(`INSERT INTO bingo_squares (season_id, episode, label, likelihood, status, run_id, pasted_by) VALUES ($1, 2, 'zt: it rains', 'likely', 'live', $2, $3) RETURNING id`, [season, botRun, me])).id;
  await q(`INSERT INTO bingo_square_flags (square_id, user_id) VALUES ($1, $2)`, [square, ann]);

  // A sport's games (0148, 0300, 0304, 0464, 0150): each an episode's (the season's Episodes 1 and 2), one final with its line, its box
  // score and its plays, and how the season was made of them.
  await q(`INSERT INTO season_episodes (season_id, number, air_at) VALUES ($1, 1, now() - interval '8 days') ON CONFLICT DO NOTHING`, [season]);
  await q(
    `INSERT INTO season_events (season_id, episode, provider, league, event_id, name, starts_at, teams, lines_at, lines_final) VALUES
       ($1, 1, $2, 'football/zt', 'zt-1', 'ZTs at ZTs', now() - interval '8 days', '[{"id": "9101", "name": "ZTs"}]', now(), true), ($1, 2, $2, 'football/zt', 'zt-2', 'ZTs at Others', now() + interval '1 day', NULL, NULL, false)`,
    [season, PROVIDER]
  );
  await q(
    `INSERT INTO sports_events (provider, league, event_id, name, starts_at, state, teams, final, final_at, odds, odds_at, lines, people, lines_at) VALUES
       ($1, 'football/zt', 'zt-1', 'ZTs at ZTs', now() - interval '8 days', 'post', '[{"id": "9101", "score": 24, "winner": true}]', true, now(), '{"overUnder": 44.5}', now(), '{"4431": {"rushYds": 112}}', '{"4431": {"name": "Castaway 0"}}', now())`,
    [PROVIDER]
  );
  await q(`INSERT INTO sports_plays (provider, league, event_id, plays) VALUES ($1, 'football/zt', 'zt-1', '[{"id": "1", "clock": 900, "score": [7, 0]}]')`, [PROVIDER]);
  await q(`INSERT INTO sports_matchups (season_id, provider, league, events, key, made_by) VALUES ($1, $2, 'football/zt', ARRAY['zt-1', 'zt-2'], 'zt-backup:zt-1,zt-2', $3)`, [season, PROVIDER, ann]);
  await q(`INSERT INTO sports_slates (season_id, provider, league, season, stage, cadence, windows, key, made_by) VALUES ($1, $2, 'football/zt', 2099, 'regular', 'week', '[["2099-01-01", "2099-01-07"]]', 'zt-backup:slate', $3)`, [season, PROVIDER, me]);
  await q(`INSERT INTO sports_links (season_id, provider, league, linked) VALUES ($1, $2, 'football/zt', 2)`, [season, PROVIDER]);
  await q(`INSERT INTO game_lines (season_id, episode, provider, athlete, name, team, tables, event_id) VALUES ($1, 1, $2, '4431', 'Castaway 0', 'ZTs', '[{"name": "Rushing", "labels": ["YDS"], "values": ["112"]}]', 'zt-1')`, [season, PROVIDER]);

  // Written for the season (0473, 0437), an episode's own runs (0431), and what waits for the desk: a cast and a rulebook answer (0426,
  // 0432), a show change with a vote on it (0116), who set the show up and got it ready (0122, 0160), results asked for (0152), and the
  // catch-up with an answer held (0441).
  await q(`INSERT INTO season_moment_suggestions (season_id, moments, made_by, made_at) VALUES ($1, '[{"label": "zt: someone cries"}]', $2, now())`, [season, me]);
  await q(`INSERT INTO season_game_ideas (season_id, ideas, asked, made_by, made_at) VALUES ($1, '[{"name": "zt idea"}]', '{"by": "zt"}', $2, now())`, [season, me]);
  await q(`INSERT INTO bot_research_episodes (season_id, episode_number, schedule, updated_by) VALUES ($1, 2, '[{"kind": "quick", "on": false}]', $2)`, [season, me]);
  await q(`INSERT INTO season_cast_answers (season_id, source, answer, people, by_user) VALUES ($1, 'paste', 'zt: Castaway 0', '[{"name": "Castaway 0"}]', $2)`, [season, me]);
  await q(`INSERT INTO rulebook_answers (rulebook_id, kind, source, answer, by_user) VALUES ($1, 'check', 'paste', 'zt: nothing changed', $2)`, [book, me]);
  const notice = (await one(`INSERT INTO rulebook_notices (season_id, episode_number, note, run_id) VALUES ($1, 2, 'zt: a new twist', $2) RETURNING id`, [season, botRun])).id;
  await q(`INSERT INTO rulebook_notice_votes (notice_id, user_id, couch_id, is_new) VALUES ($1, $2, $3, true)`, [notice, ann, couch]);
  await q(
    `INSERT INTO show_setups (season_id, started_by, couch_id, via, stage, rules_answer, cast_answer, cast_from, kind, seconds, rulebook_id, done_by, done_at) VALUES ($1, $2, $3, 'paste', 'done', 'zt: rules', 'zt: cast', 'chat', 'competition', 33.4, $4, $2, now())`,
    [season, ann, couch, book]
  );
  await q(`INSERT INTO season_fills (season_id, started_by, episodes, step) VALUES ($1, $2, false, 'cast')`, [season, ann]);
  await q(`INSERT INTO library_imports (show_id, season_id, label, tvmaze_id, season_number, hash, made, added) SELECT show_id, id, 'zt: a season', 1, season_number, 'zt', '2026-01-01', '{"called": "zt"}' FROM show_seasons WHERE id = $1`, [season]);
  await q(`INSERT INTO research_asks (season_id, episode_number, asked_by) VALUES ($1, 1, $2)`, [season, ann]);
  await q(`INSERT INTO season_catchups (season_id, step) VALUES ($1, 'episodes')`, [season]);
  await q(`INSERT INTO catchup_episodes (season_id, episode_number, status) VALUES ($1, 1, 'held')`, [season]);
  await q(`INSERT INTO catchup_holds (season_id, episode_number, answer, facts, moves, decided_at, decided_by, decision) VALUES ($1, 1, '{"zt": 1}', '[]', '[]', now(), $2, 'left')`, [season, me]);
  await q(`INSERT INTO catchup_answers (season_id, step, episode_number, answer, source) VALUES ($1, 'episode', 1, 'zt: an answer', 'loaded')`, [season]);

  // Games typed (0214): one, a change to it, and a team's (no season) with the games picked from it, which a CHECK wants beside the ask it
  // came from. A thread pasted (0475), a report (0001), and a switch (0027).
  const typed = (await one(`INSERT INTO game_word_asks (user_id, season_id, couch_id, words, answer, result, seconds) VALUES ($1, $2, $3, 'zt: pick who goes home', '{}', '{"ok": true}', 12.5) RETURNING id`, [ann, season, couch])).id;
  await q(`INSERT INTO game_word_asks (user_id, season_id, couch_id, change_of, words, change) VALUES ($1, $2, $3, $4, 'zt: pick who goes home', 'zt: three each')`, [ann, season, couch, typed]);
  const team = (await one(`INSERT INTO game_word_asks (user_id, league, team, words) VALUES ($1, 'football/zt', '9101', 'zt: their next three') RETURNING id`, [ann])).id;
  await q(`INSERT INTO game_word_asks (user_id, league, team, words, change_of, picked) VALUES ($1, 'football/zt', '9101', 'zt: their next three', $2, '["zt-1"]')`, [ann, team]);
  await q(`INSERT INTO reddit_picks (key, sub, thread_id, title, url, set_by) VALUES ($1, 'ztshow', 'zt1abc', 'zt: Episode 1 Discussion', 'https://www.reddit.com/r/ztshow/comments/zt1abc/', $2)`, [`ep:${season}:1`, ann]);
  await q(`INSERT INTO issue_reports (user_id, username, league_id, league_name, type, message) VALUES ($1, $2, $3, 'Hosers', 'issue', 'zt: the button did nothing')`, [ann, ANN, classic]);
  await q(`INSERT INTO app_settings (key, value) VALUES ('zt_backup', '{"on": true}') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`);

  // What people keep for themselves: days (0157), follows (0307, 0313), a saved game (0442), sports games shown, recorded and left
  // partway (0470, 0438, 0465), a suggestion put away (0459), and the way in's two answers (0471).
  await q(`INSERT INTO user_days (user_id, day) VALUES ($1, '2026-10-31'), ($1, '2026-11-01'), ($2, '2026-11-01')`, [ann, me]);
  await q(`INSERT INTO team_follows (user_id, league, team_id, name, short, abbreviation, color, my_team) VALUES ($1, 'football/zt', '9101', 'The ZTs', 'ZTs', 'ZT', '35b5a5', true)`, [ann]);
  await q(`INSERT INTO league_follows (user_id, league) VALUES ($1, 'football/zt'), ($2, 'football/zt')`, [ann, me]);
  await q(`INSERT INTO saved_games (user_id, key, key_hash, base, name, spec, length, saved_on, season_id) VALUES ($1, 'zt', 'zt', 'outlast', 'ZT game', '{"get": {"by": "draft"}}', 'season', 'ZT Show 1', $2)`, [ann, season]);
  await q(`INSERT INTO sports_shown (user_id, league, event_id) VALUES ($1, 'football/zt', 'zt-1')`, [ann]);
  await q(`INSERT INTO sports_recordings (user_id, game_id, league) VALUES ($1, 'zt-2', 'football/zt')`, [me]);
  await q(`INSERT INTO sports_places (user_id, game_id, league, place, clock) VALUES ($1, 'zt-1', 'football/zt', '{"wall": 1766400000123, "moment": null, "mode": "live", "running": true}', NULL)`, [me]);
  await q(`INSERT INTO sports_suggestion_dismissals (user_id, key) VALUES ($1, 'rivalry:zt-1')`, [ann]);
  await q(`INSERT INTO early_access_answers (user_id, shows, heard, heard_other) VALUES ($1, ARRAY['ZT Show', 'ZT "quoted", with a comma'], 'other', 'zt: a friend')`, [ann]);
}

module.exports = { up, down, PROVIDER };

if (require.main === module) {
  const url = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("backup-fixture runs against a local database only");
  const pool = new Pool({ connectionString: url });
  const cmd = process.argv[2];
  (cmd === "up" ? up(pool) : cmd === "down" ? down(pool).then(() => console.log("[zt] backup fixture down")) : Promise.reject(new Error("usage: up | down")))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
