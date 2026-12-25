// Migration 0480's versions (docs/PLAN-settle-once.md step 3a; src/lib/server/cards.ts), checked on any database inside one transaction
// its caller opens and rolls back: for each row of the plan's Appendix A, writing it moves the version a card is kept against (the game's,
// the season's, the person's), and writing it again unchanged, or changing only its bookkeeping (updated_at and the like), moves nothing.
// And the card itself: one kept before each write (a mark, for the person's) is made again exactly when its versions moved, by the
// test cards.ts and marks.ts read with (repeated here: change one, change this).
// What a person does for a whole season moves the games they play on it and no other game. Everything it writes is its own world of
// zt- rows (version-world.js), made inside the transaction: it reads and writes nobody's games, and checks that it didn't.
// A write's moves are made as it commits (0480's cards_apply, by a deferred trigger), and this transaction never commits: each write
// here is followed by SELECT cards_apply(), which makes them then, as the commit would (card-deadlocks.js checks the commit's own).
//
// Used by tests/cards.test.js (the local database) and check-card-versions.js (a Neon branch, from scripts/rehearse-migrations.js).
//   await client.query("BEGIN"); await checkCards(client, check); await client.query("ROLLBACK");
// `check(ok, what, detail)` records each; `note(line)` says what it couldn't check.
const { versionWorld, strayWrites } = require("./version-world");

const SEASON_JOIN = `JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'`;

async function checkCards(c, check, note = () => {}) {
  if (!(await c.query("SELECT to_regclass('league_versions') AS t")).rows[0].t) {
    note("migration 0480 not applied here");
    return false;
  }
  // A seat on a game on a season and couch (a's), and another game on that season they don't play (b's), all zt- rows.
  const w = await versionWorld(c);
  const at = { league: w.league, couch: w.couch, user: w.user, seat: w.seat, season: w.season, show: w.show, num: w.num };
  const other = w.other;
  // The world's sports game (sports_events is keyed by provider, league and event only).
  const ev = `zt-${w.tag}`;

  const v = async (table, key, id) => Number((await c.query(`SELECT v FROM ${table} WHERE ${key} = $1`, [id])).rows[0]?.v ?? 0);
  // What's been written so far moved, as its commit would move it (above).
  const apply = () => c.query("SELECT cards_apply()");
  const game = (id = at.league) => v("league_versions", "league_id", id);
  const season = (id = at.season) => v("season_versions", "season_id", id);
  const person = (id = at.user) => v("user_versions", "user_id", id);
  const otherGame = () => game(other);
  const notOther = other ? [otherGame] : [];
  const names = new Map([[game, "the game"], [season, "the season"], [person, "the person"], [otherGame, "a game they don't play"]]);
  // A card and a mark kept before each write, as cards.ts and marks.ts keep them (their versions as they stand), and whether each still
  // holds after it, by the same test the reads make: the card moves (it's made again) exactly when its versions do.
  const keepCard = (league) =>
    c.query(
      `INSERT INTO game_cards (league_id, seat, mark, engine, format, season_id, league_v, season_v, list)
       SELECT $1, 'zt', 0, 'zt', 0, $2, COALESCE((SELECT v FROM league_versions WHERE league_id = $1), 0), COALESCE((SELECT v FROM season_versions WHERE season_id = $2), 0), '{}'
       ON CONFLICT (league_id, seat, mark) DO UPDATE SET league_v = EXCLUDED.league_v, season_v = EXCLUDED.season_v`,
      [league, at.season]
    );
  const cardHolds = async (league) =>
    (await c.query(
      `SELECT c.league_v = COALESCE(lv.v, 0) AND c.season_v = COALESCE(sv.v, 0) AS holds FROM game_cards c
         LEFT JOIN league_versions lv ON lv.league_id = c.league_id LEFT JOIN season_versions sv ON sv.season_id = c.season_id
        WHERE c.league_id = $1 AND c.seat = 'zt' AND c.mark = 0`,
      [league]
    )).rows[0].holds;
  const GAMES = `SELECT md5(string_agg(l.id::text || ':' || COALESCE(lv.v, 0), ',' ORDER BY l.id)) FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${SEASON_JOIN}
                  LEFT JOIN league_versions lv ON lv.league_id = l.id WHERE m.user_id = $1 AND ss.id = $2`;
  const keepMark = () =>
    c.query(
      `INSERT INTO season_marks (user_id, season_id, mark, engine, format, user_v, season_v, games)
       SELECT $1, $2, 0, 'zt', 0, COALESCE((SELECT v FROM user_versions WHERE user_id = $1), 0), COALESCE((SELECT v FROM season_versions WHERE season_id = $2), 0), COALESCE((${GAMES}), '')
       ON CONFLICT (user_id, season_id) DO UPDATE SET user_v = EXCLUDED.user_v, season_v = EXCLUDED.season_v, games = EXCLUDED.games`,
      [at.user, at.season]
    );
  const markHolds = async () =>
    (await c.query(
      `SELECT k.user_v = COALESCE((SELECT v FROM user_versions WHERE user_id = $1), 0) AND k.season_v = COALESCE((SELECT v FROM season_versions WHERE season_id = $2), 0)
              AND k.games = COALESCE((${GAMES}), '') AS holds FROM season_marks k WHERE k.user_id = $1 AND k.season_id = $2`,
      [at.user, at.season]
    )).rows[0].holds;
  /** `fn` moves each of `of` by `by` (0: not at all), and a card kept before it (a mark, for the person) is made again exactly then. */
  const moves = async (what, fn, by = 1, of = [game]) => {
    await apply();
    const before = await Promise.all(of.map((f) => f()));
    await keepCard(at.league);
    if (other) await keepCard(other);
    await keepMark();
    await fn();
    await apply();
    const after = await Promise.all(of.map((f) => f()));
    for (const [i, f] of of.entries()) {
      const moved = after[i] - before[i];
      const name = names.get(f) ?? "the other game";
      check(by ? moved >= 1 : moved === 0, `${what}: ${by ? "moves" : "doesn't move"} ${name}`, `moved ${moved}`);
      const holds = f === person ? await markHolds() : await cardHolds(f === otherGame ? other : at.league);
      const kept = f === person ? "their kept mark" : f === otherGame ? "its kept card" : "the game's kept card";
      check(holds === !by, `${what}: ${by ? "makes" : "leaves"} ${kept}${by ? " again" : " as it is"}`, holds ? "still holds" : "made again");
    }
  };

  // The game's own row: its state by value, its columns, never updated_at alone.
  await moves("its state changed", () => c.query("UPDATE leagues SET state = jsonb_set(state, '{ztCards}', '1') WHERE id = $1", [at.league]));
  await moves("its state saved unchanged", () => c.query("UPDATE leagues SET state = state WHERE id = $1", [at.league]), 0);
  await moves("only its updated_at", () => c.query("UPDATE leagues SET updated_at = now() + interval '1 minute' WHERE id = $1", [at.league]), 0);
  await moves("its name", () => c.query("UPDATE leagues SET name = name || ' zt' WHERE id = $1", [at.league]));
  await moves("its couch", () => c.query("UPDATE leagues SET couch_id = NULL WHERE id = $1", [at.league]));
  await c.query("UPDATE leagues SET couch_id = $2 WHERE id = $1", [at.league, at.couch]);

  // Its seats: a seat's mark moves the game and the person (their marks); whether they've seen its explainer moves nothing.
  await moves("a seat's reveal mark", () => c.query("UPDATE league_memberships SET results_seen_through = COALESCE(results_seen_through, 0) + 1 WHERE league_id = $1 AND user_id = $2", [at.league, at.user]), 1, [game, person]);
  await moves("a seat saved unchanged", () => c.query("UPDATE league_memberships SET role = role WHERE league_id = $1 AND user_id = $2", [at.league, at.user]), 0, [game, person]);
  await moves("only seeing its explainer", () => c.query("UPDATE league_memberships SET explainer_seen_at = now() WHERE league_id = $1 AND user_id = $2", [at.league, at.user]), 0, [game, person]);

  // A game's own tables: in, unchanged, out.
  const own = [
    ["an answer", "game_answers", "INSERT INTO game_answers (league_id, player_id, question, episode, answer) VALUES ($1, $2, 'zt', 1, '\"a\"')", "UPDATE game_answers SET updated_at = now() + interval '1 minute' WHERE league_id = $1 AND question = 'zt'"],
    ["a twist's choice", "twist_choices", "INSERT INTO twist_choices (league_id, episode, player_id, twist) VALUES ($1, 999, $2, 'zt')", "UPDATE twist_choices SET updated_at = now() + interval '1 minute' WHERE league_id = $1 AND episode = 999"],
    ["a host's card", "host_cards", "INSERT INTO host_cards (league_id, episode, player_id, moments) VALUES ($1, 999, $2, ARRAY['zt'])", "UPDATE host_cards SET updated_at = now() + interval '1 minute' WHERE league_id = $1 AND episode = 999"],
    ["a secret role's deal", "secret_role_deals", "INSERT INTO secret_role_deals (league_id, seed, seats, holders, role) VALUES ($1, 'zt', '[]', '[]', 'zt')", "UPDATE secret_role_deals SET seed = seed WHERE league_id = $1 AND role = 'zt'"],
    ["a question's line", "question_lines", "INSERT INTO question_lines (league_id, question, episode, event_id, line) VALUES ($1, 'zt', 999, '', 1.5)", "UPDATE question_lines SET line = line WHERE league_id = $1 AND question = 'zt'"],
    ["a computer player's call", "bot_calls", "INSERT INTO bot_calls (league_id, question, episode, answer, made_by) VALUES ($1, 'zt', 999, '\"a\"', 'bot')", "UPDATE bot_calls SET answer = answer WHERE league_id = $1 AND question = 'zt'"],
    ["the couch's word", "couch_words", "INSERT INTO couch_words (league_id, question, episode, said_by, answer) VALUES ($1, 'zt', 999, $2, '\"a\"')", "UPDATE couch_words SET answer = answer WHERE league_id = $1 AND question = 'zt'"],
  ];
  for (const [what, table, insert, same] of own) {
    const args = (sql) => [at.league, at.seat, at.user].slice(0, Math.max(1, ...[...sql.matchAll(/\$(\d)/g)].map((m) => Number(m[1]))));
    await moves(`${what} in`, () => c.query(insert, args(insert)));
    await moves(`${what} saved unchanged`, () => c.query(same, args(same)), 0);
    const which = table === "secret_role_deals" ? "role = 'zt'" : ["twist_choices", "host_cards"].includes(table) ? "episode = 999" : "question = 'zt'";
    await moves(`${what} out`, () => c.query(`DELETE FROM ${table} WHERE league_id = $1 AND ${which}`, [at.league]));
  }

  // A person's season-wide rows: the games they play on it, never another's; a follow moves their mark too.
  const plays = [game, ...notOther];
  const playsBy = (by) => [1, ...notOther.map(() => 0)].map((x) => (by ? x : 0));
  const movesEach = async (what, fn, expect) => {
    await apply();
    const before = await Promise.all(plays.map((f) => f()));
    await keepCard(at.league);
    if (other) await keepCard(other);
    await fn();
    await apply();
    const after = await Promise.all(plays.map((f) => f()));
    for (const [i, f] of plays.entries()) {
      check(expect[i] ? after[i] > before[i] : after[i] === before[i], `${what}: ${expect[i] ? "moves" : "doesn't move"} ${names.get(f) ?? "the other game"}`, `moved ${after[i] - before[i]}`);
      const holds = await cardHolds(f === otherGame ? other : at.league);
      check(holds === !expect[i], `${what}: ${expect[i] ? "makes" : "leaves"} ${f === otherGame ? "its kept card" : "the game's kept card"}${expect[i] ? " again" : " as it is"}`, holds ? "still holds" : "made again");
    }
  };
  await c.query("DELETE FROM episode_calls WHERE user_id = $1 AND season_id = $2 AND episode = 999", [at.user, at.season]);
  await movesEach("a Weekly Call", () => c.query("INSERT INTO episode_calls (user_id, season_id, episode, question, answer) VALUES ($1, $2, 999, 'zt', 'a')", [at.user, at.season]), playsBy(1));
  await movesEach("a Weekly Call touched", () => c.query("UPDATE episode_calls SET updated_at = now() + interval '1 minute' WHERE user_id = $1 AND season_id = $2 AND episode = 999", [at.user, at.season]), playsBy(0));
  await movesEach("what they said happened", () => c.query("INSERT INTO episode_call_says (user_id, season_id, episode, question, happened) VALUES ($1, $2, 999, 'zt', true)", [at.user, at.season]), playsBy(1));
  const card = (await c.query("INSERT INTO bingo_cards (user_id, season_id, episode, squares) VALUES ($1, $2, 999, '[]') RETURNING id", [at.user, at.season])).rows[0].id;
  await movesEach("a bingo mark", () => c.query("INSERT INTO bingo_marks (card_id, square) VALUES ($1, 3)", [card]), playsBy(1));
  await moves("a follow's mark", async () => {
    await c.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 0) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = COALESCE(show_follows.seen_through, 0) + 1", [at.user, at.season]);
  }, 1, [game, person]);
  await moves("a follow touched", () => c.query("UPDATE show_follows SET updated_at = now() + interval '1 minute', nudge_off_at = now() WHERE user_id = $1 AND season_id = $2", [at.user, at.season]), 0, [game, person]);

  // Who's on the couch: the couch's games.
  const member = w.runner;
  await moves("a couch member's role", () => c.query("UPDATE couch_members SET role = CASE WHEN role = 'owner' THEN 'member' ELSE 'owner' END WHERE couch_id = $1 AND user_id = $2", [at.couch, member]));
  await moves("a couch member's chat setting", () => c.query("UPDATE couch_members SET chat_notify = CASE WHEN chat_notify = 'all' THEN 'quiet' ELSE 'all' END WHERE couch_id = $1 AND user_id = $2", [at.couch, member]), 0);
  await moves("the couch's name", () => c.query("UPDATE couches SET name = name || ' zt' WHERE id = $1", [at.couch]));

  // The season's tables.
  const seasonRows = [
    ["research's result", "INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type) VALUES ($1, 999, 'event', 'zt', '', 'zt')", "UPDATE season_decisions SET kind = kind WHERE season_id = $1 AND episode_number = 999"],
    ["someone in its cast", "INSERT INTO season_cast (season_id, name) VALUES ($1, 'zt')", "UPDATE season_cast SET name = name WHERE season_id = $1 AND name = 'zt'"],
    ["an episode", "INSERT INTO season_episodes (season_id, number) VALUES ($1, 999)", "UPDATE season_episodes SET updated_at = now() + interval '1 minute' WHERE season_id = $1 AND number = 999"],
    ["a rule change", "INSERT INTO season_rule_changes (season_id, proposal) VALUES ($1, '{}')", "UPDATE season_rule_changes SET updated_at = now() + interval '1 minute' WHERE season_id = $1 AND proposal = '{}'"],
    ["a card's choices", "INSERT INTO card_choices (season_id, episode, asked, moments, status) VALUES ($1, 999, '[]', '[]', 'live')", "UPDATE card_choices SET status = status WHERE season_id = $1 AND episode = 999"],
    ["a sports game on it", `INSERT INTO season_events (season_id, episode, provider, league, event_id) VALUES ($1, 999, 'zt', 'zt/zt', '${ev}')`, "UPDATE season_events SET name = name WHERE season_id = $1 AND episode = 999"],
  ];
  for (const [what, insert, same] of seasonRows) {
    await moves(`${what} in`, () => c.query(insert, [at.season]), 1, [season]);
    await moves(`${what} saved unchanged`, () => c.query(same, [at.season]), 0, [season]);
  }
  // Its rulebook (one a season): the one it has, else a new one.
  const book = (await c.query("SELECT id FROM rulebooks WHERE season_id = $1", [at.season])).rows[0]?.id;
  if (book) await moves("its rulebook", () => c.query("UPDATE rulebooks SET name = name || ' zt' WHERE id = $1", [book]), 1, [season]);
  else await moves("its rulebook", () => c.query("INSERT INTO rulebooks (name, owner_kind, blocks, season_id) VALUES ('zt', 'season', '[]', $1)", [at.season]), 1, [season]);
  await moves("its rulebook touched", () => c.query("UPDATE rulebooks SET updated_at = now() + interval '1 minute' WHERE season_id = $1", [at.season]), 0, [season]);
  await moves("its own row", () => c.query("UPDATE show_seasons SET name = COALESCE(name, '') || ' zt' WHERE id = $1", [at.season]), 1, [season]);
  await moves("its own row touched", () => c.query("UPDATE show_seasons SET updated_at = now() + interval '1 minute' WHERE id = $1", [at.season]), 0, [season]);
  await moves("its show", () => c.query("UPDATE shows SET name = name || ' zt' WHERE id = $1", [at.show]), 1, [season]);
  await moves("its show touched", () => c.query("UPDATE shows SET updated_at = now() + interval '1 minute' WHERE id = $1", [at.show]), 0, [season]);
  // 0514: a show's pictures, a season's name and pictures, and its research clock are nothing a card says.
  const has0514 = !!(await c.query("SELECT 1 FROM pg_trigger WHERE tgname = 'cards_bump_siblings_added'").then((r) => r.rowCount));
  if (has0514) {
    await moves("its show's pictures", () => c.query("UPDATE shows SET art_url = 'zt', backdrop_url = 'zt', logo_url = 'zt', tmdb_id = 1, art_checked_at = now(), subreddit = 'zt' WHERE id = $1", [at.show]), 0, [season]);
    await moves("its name and pictures", () => c.query("UPDATE show_seasons SET called = 'zt', art_url = 'zt', photos_checked_at = now(), bot_research_schedule = '{}' WHERE id = $1", [at.season]), 0, [season]);
    // And a season added to its show, or taken from it, but for the show's second, which changes what a moment added mid-season counts from.
    await c.query("SAVEPOINT zt_seasons");
    const add = (n) => c.query("INSERT INTO show_seasons (show_id, season_number) VALUES ($1, $2)", [at.show, n]);
    const drop = (n) => c.query("DELETE FROM show_seasons WHERE show_id = $1 AND season_number = $2", [at.show, n]);
    await moves("a third season added to its show", () => add(21), 0, [season]);
    await moves("and taken from it", () => drop(21), 0, [season]);
    await c.query("DELETE FROM show_seasons WHERE show_id = $1 AND id <> $2", [at.show, at.season]);
    await moves("a second season added to its show", () => add(21), 1, [season]);
    await moves("two more at once", () => c.query("INSERT INTO show_seasons (show_id, season_number) VALUES ($1, 22), ($1, 23)", [at.show]), 0, [season]);
    await moves("all but it taken from the show", () => c.query("DELETE FROM show_seasons WHERE show_id = $1 AND id <> $2", [at.show, at.season]), 1, [season]);
    await moves("two added at once to a show with one", () => c.query("INSERT INTO show_seasons (show_id, season_number) VALUES ($1, 22), ($1, 23)", [at.show]), 1, [season]);
    await c.query("ROLLBACK TO SAVEPOINT zt_seasons");
  } else note("migration 0514 not applied here: a show's pictures and its other seasons not checked");
  await moves("research's report", () => c.query("INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance) VALUES ($1, $2, 999, '{}', '{}')", [at.show, at.num]), 1, [season]);
  await moves("the wiki's episodes", () => c.query("INSERT INTO wiki_extractions (show_id, season_number, kind, payload, provenance) VALUES ($1, $2, 'episodes', '{}', '{}')", [at.show, at.num]), 1, [season]);

  // A sports game: the seasons it's on; touched by sports/matchup.ts with nothing changed, or asked about again, it moves nothing.
  await moves("a sports game's score", () => c.query("INSERT INTO sports_events (provider, league, event_id, state) VALUES ('zt', 'zt/zt', $1, 'pre')", [ev]), 1, [season]);
  await moves("a sports game touched", () => c.query("UPDATE sports_events SET updated_at = now() + interval '1 minute', checked_at = now(), read_tries = COALESCE(read_tries, 0) + 1 WHERE provider = 'zt' AND event_id = $1", [ev]), 0, [season]);
  await moves("a sports game's lines", () => c.query(`UPDATE sports_events SET state = 'in', lines = '{"zt": 1}' WHERE provider = 'zt' AND event_id = $1`, [ev]), 1, [season]);
  await moves("a sports game's plays", () => c.query("INSERT INTO sports_plays (provider, league, event_id, plays) VALUES ('zt', 'zt/zt', $1, '[]')", [ev]), 1, [season]);
  await moves("a sports game's plays kept again", () => c.query("UPDATE sports_plays SET kept_at = now() + interval '1 minute' WHERE provider = 'zt' AND event_id = $1", [ev]), 0, [season]);
  await moves("a sports slate", () => c.query("INSERT INTO sports_slates (season_id, provider, league, season, stage, cadence, windows, key) VALUES ($1, 'zt', 'zt/zt', 2099, 'regular', 'week', '[]', $2)", [at.season, ev]), 1, [season]);
  // A season of games someone chose, or a team's (air-times.ts stampSeasonLast and regularEnd read its key, regular season and end):
  // a team out (team-season.ts's ended_at) ends a game that follows it.
  await moves("a matchup's games", () => c.query("INSERT INTO sports_matchups (season_id, provider, league, events, key, made_by, regular_through) VALUES ($1, 'zt', 'zt/zt', ARRAY[$2], $2, $3, 17)", [at.season, ev, at.user]), 1, [season]);
  await moves("a team's season ended", () => c.query("UPDATE sports_matchups SET ended_at = now() WHERE season_id = $1", [at.season]), 1, [season]);
  await moves("a matchup saved unchanged", () => c.query("UPDATE sports_matchups SET events = events WHERE season_id = $1", [at.season]), 0, [season]);
  await moves("a matchup's games added to", () => c.query("UPDATE sports_matchups SET events = events || ARRAY['zt-more'] WHERE season_id = $1", [at.season]), 1, [season]);

  // What a computer player's answers wait on (a look settles them: league-read.ts settleLeague, bots.ts botsDue): a season's trivia
  // key (trivia-key.ts) and its outside numbers (outside-numbers.ts).
  await moves("a trivia question", () => c.query(`INSERT INTO trivia_questions (season_id, made_after, episode, kind, question, options, answer, source, status) VALUES ($1, 1, 1, 'text', 'zt', '[]', 'zt', 'zt', 'live')`, [at.season]), 1, [season]);
  await moves("a trivia question dropped", () => c.query("UPDATE trivia_questions SET status = 'dropped' WHERE season_id = $1", [at.season]), 1, [season]);
  await moves("a trivia question saved unchanged", () => c.query("UPDATE trivia_questions SET status = status WHERE season_id = $1", [at.season]), 0, [season]);
  // 0481: a flag on a question (its key leaves out one an admin pulled), and whether its flagger is an admin.
  if (await c.query("SELECT 1 FROM pg_trigger WHERE tgname = 'cards_bump' AND tgrelid = 'trivia_flags'::regclass").then((r) => r.rowCount)) {
    const q = (await c.query("SELECT id FROM trivia_questions WHERE season_id = $1 LIMIT 1", [at.season])).rows[0].id;
    await moves("a trivia question flagged", () => c.query("INSERT INTO trivia_flags (question_id, user_id) VALUES ($1, $2)", [q, at.user]), 1, [season]);
    await moves("a flag's time rewritten", () => c.query("UPDATE trivia_flags SET flagged_at = now() + interval '1 minute' WHERE question_id = $1", [q]), 0, [season]);
    await moves("its flagger made an admin", () => c.query(`UPDATE "user" SET role = 'admin' WHERE id = $1`, [at.user]), 1, [season]);
    await moves("its flagger's role saved unchanged", () => c.query(`UPDATE "user" SET role = role WHERE id = $1`, [at.user]), 0, [season]);
    await moves("its flagger no longer an admin", () => c.query(`UPDATE "user" SET role = NULL WHERE id = $1`, [at.user]), 1, [season]);
    await moves("a flag taken back", () => c.query("DELETE FROM trivia_flags WHERE question_id = $1", [q]), 1, [season]);
  } else note("migration 0481 not applied here: trivia flags not checked");
  // 0482: a trivia round played (a game's sheet asks nothing of a round its seat's account has played: answers.ts playedOf), a show's
  // format (a season with no rulebook reads its blocks), a rulebook a game points at by rulebook_id (a couch's shared one), a season
  // added to the show or taken from it (db/rulebooks.js defaultNewMoments counts them).
  const has0482 = !!(await c.query("SELECT 1 FROM pg_trigger WHERE tgname = 'cards_bump' AND tgrelid = 'trivia_plays'::regclass").then((r) => r.rowCount));
  if (has0482) {
    const play = (week, user = at.user) =>
      c.query("INSERT INTO trivia_plays (user_id, show_id, week, season_id, score, questions, answers, round) VALUES ($1, $2, $3, $4, 1, 1, '{}', 'zt')", [user, at.show, week, at.season]);
    await moves("a trivia round played", () => play("2099-01-01"), 1, [game]);
    await moves("a trivia round's answers", () => c.query(`UPDATE trivia_plays SET answers = '{"zt": 1}' WHERE user_id = $1 AND week = '2099-01-01'`, [at.user]), 1, [game]);
    await moves("a trivia round's time rewritten", () => c.query("UPDATE trivia_plays SET played_at = now() + interval '1 minute' WHERE user_id = $1 AND week = '2099-01-01'", [at.user]), 0, [game]);
    await moves("a trivia round taken back", () => c.query("DELETE FROM trivia_plays WHERE user_id = $1 AND week = '2099-01-01'", [at.user]), 1, [game]);
    if (other) await moves("a trivia round played", () => play("2099-01-08"), 0, notOther);
    const fmt = `zt-f-${w.tag}`;
    const was = (await c.query("SELECT format FROM shows WHERE id = $1", [at.show])).rows[0].format;
    await c.query("INSERT INTO show_formats (id, name, proposal) VALUES ($1, 'zt', '{}')", [fmt]);
    await c.query("UPDATE shows SET format = $2 WHERE id = $1", [at.show, fmt]);
    await moves("its show's format", () => c.query("UPDATE show_formats SET name = name || ' zt' WHERE id = $1", [fmt]), 1, [season]);
    await moves("its show's format touched", () => c.query("UPDATE show_formats SET updated_at = now() + interval '1 minute' WHERE id = $1", [fmt]), 0, [season]);
    await c.query("UPDATE shows SET format = $2 WHERE id = $1", [at.show, was]);
    if (other) {
      const book = (await c.query("SELECT id FROM rulebooks WHERE season_id = $1 AND league_id IS NULL ORDER BY created_at LIMIT 1", [at.season])).rows[0].id;
      await c.query("UPDATE leagues SET rulebook_id = $2 WHERE id = $1", [other, book]);
      await moves("a rulebook a game points at", () => c.query("UPDATE rulebooks SET name = name || ' zt' WHERE id = $1", [book]), 1, [otherGame]);
      await moves("a rulebook a game points at, touched", () => c.query("UPDATE rulebooks SET updated_at = now() + interval '1 minute' WHERE id = $1", [book]), 0, [otherGame]);
    }
  } else note("migration 0482 not applied here: trivia plays, formats, shared rulebooks and a show's seasons not checked");
  await moves("an outside number", () => c.query("INSERT INTO outside_numbers (season_id, episode, source, what, after_days, value, read_at) VALUES ($1, 1, 'tvmaze', 'rating', 7, 8.1, now())", [at.season]), 1, [season]);
  await moves("an outside number read again", () => c.query("UPDATE outside_numbers SET read_at = now() + interval '1 minute' WHERE season_id = $1", [at.season]), 0, [season]);

  // How far someone is: the games they've shown, their spoiler settings; what they share moves the games they play.
  await moves("a game shown", () => c.query("INSERT INTO sports_shown (user_id, league, event_id) VALUES ($1, 'zt/zt', $2)", [at.user, ev]), 1, [person]);
  await c.query("INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING", [at.user]);
  await moves("Hide scores", () => c.query("UPDATE user_settings SET show_results_immediately = NOT COALESCE(show_results_immediately, false) WHERE user_id = $1", [at.user]), 1, [person]);
  await moves("Hide scores (the game)", () => c.query("UPDATE user_settings SET show_results_immediately = NOT COALESCE(show_results_immediately, false) WHERE user_id = $1", [at.user]), 0, [game]);
  await moves("Where I am", () => c.query("UPDATE user_settings SET share_where = NOT COALESCE(share_where, true) WHERE user_id = $1", [at.user]), 1, [game, person]);
  await moves("when they read their notes", () => c.query("UPDATE user_settings SET notes_read_at = now() + interval '1 minute', updated_at = now() WHERE user_id = $1", [at.user]), 0, [game, person]);

  // A game whose settings name a season the catalog doesn't have keeps a card with no season (cards.ts: its season_v 0). Adding that
  // season, or a show renamed to the slug it names, makes it again; and a season deleted makes the cards of the games on it again.
  const named = async (settings, n) =>
    (await c.query("INSERT INTO leagues (name, slug, join_code, state, created_by) VALUES ('zt versions', $1, $2, $3, $4) RETURNING id", [
      `${w.slug}-named-${n}`,
      `ZT${w.tag}N${n}`,
      JSON.stringify({ settings }),
      w.runner,
    ])).rows[0].id;
  const laterSeason = await named({ showId: w.slug, wikiSeason: 3 }, 1);
  const newSlug = await named({ showId: `${w.slug}-renamed`, wikiSeason: 1 }, 2);
  w.extraLeagues = [laterSeason, newSlug];
  const keepFor = (league, seasonId) =>
    c.query(
      `INSERT INTO game_cards (league_id, seat, mark, engine, format, season_id, league_v, season_v, list)
       SELECT $1, 'zt', 0, 'zt', 0, $2::uuid, COALESCE((SELECT v FROM league_versions WHERE league_id = $1), 0),
              COALESCE((SELECT v FROM season_versions WHERE season_id = $2::uuid), 0), '{}'
       ON CONFLICT (league_id, seat, mark) DO UPDATE SET season_id = EXCLUDED.season_id, league_v = EXCLUDED.league_v, season_v = EXCLUDED.season_v`,
      [league, seasonId]
    );
  const remade = async (what, league, seasonId, fn) => {
    await apply();
    await keepFor(league, seasonId);
    const before = await cardHolds(league);
    await fn();
    await apply();
    const after = await cardHolds(league);
    check(before && !after, `${what}: makes the card of a game on it again`, !before ? "didn't hold before" : "still holds");
  };
  let third;
  await remade("a season added that a game names", laterSeason, null, async () => {
    third = (await c.query("INSERT INTO show_seasons (show_id, season_number) VALUES ($1, 3) RETURNING id", [at.show])).rows[0].id;
    w.extraSeasons = [third];
  });
  await remade("a show renamed to the slug a game names", newSlug, null, () => c.query("UPDATE shows SET slug = $2 WHERE id = $1", [at.show, `${w.slug}-renamed`]));
  await c.query("UPDATE shows SET slug = $2 WHERE id = $1", [at.show, w.slug]);
  await remade("a season deleted", laterSeason, third, () => c.query("DELETE FROM show_seasons WHERE id = $1", [third]));
  // 0482: a season added to the show, or taken from it, moves its other seasons (since 0514, only its second: above).
  let seventh;
  if (has0482 && !has0514) {
    await moves("a season added to its show", async () => {
      seventh = (await c.query("INSERT INTO show_seasons (show_id, season_number) VALUES ($1, 7) RETURNING id", [at.show])).rows[0].id;
      w.extraSeasons.push(seventh);
    }, 1, [season]);
    await moves("a season taken from its show", () => c.query("DELETE FROM show_seasons WHERE id = $1", [seventh]), 1, [season]);
  }

  // A write that moves several versions moves them in one order, as it commits: games, then seasons, then the person, each by id,
  // whatever order its statements and their rows came in. Two writes that move the same ones then take them in the same order, so
  // neither holds one the other waits for (a deadlock fails one of them: a person's save, a 500; card-deadlocks.js runs them side by
  // side). Each version as it moves is logged by a trigger made inside the transaction, rolled back with it.
  await c.query("CREATE TEMP TABLE zt_moved (n BIGSERIAL, kind TEXT, id TEXT)");
  await c.query(`CREATE FUNCTION zt_moved_log() RETURNS trigger AS $$ BEGIN
                   INSERT INTO zt_moved (kind, id) VALUES (TG_TABLE_NAME, COALESCE(to_jsonb(NEW)->>'league_id', to_jsonb(NEW)->>'season_id', to_jsonb(NEW)->>'user_id'));
                   RETURN NULL; END $$ LANGUAGE plpgsql`);
  for (const t of ["league_versions", "season_versions", "user_versions"]) await c.query(`CREATE TRIGGER zt_moved AFTER INSERT OR UPDATE ON ${t} FOR EACH ROW EXECUTE FUNCTION zt_moved_log()`);
  const rank = { league_versions: 0, season_versions: 1, user_versions: 2 };
  const inOrder = async (what, fn) => {
    await apply();
    await c.query("DELETE FROM zt_moved");
    await fn();
    await apply();
    const { rows } = await c.query("SELECT kind, id FROM zt_moved ORDER BY n");
    const sorted = [...rows].sort((x, y) => rank[x.kind] - rank[y.kind] || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    const ok = rows.length >= 2 && rows.every((r, i) => r.kind === sorted[i].kind && r.id === sorted[i].id);
    check(ok, `${what}: moves its ${rows.length} versions in order`, rows.map((r) => `${r.kind.split("_")[0]} ${r.id.slice(0, 8)}`).join(" > "));
  };
  const runner = w.runner;
  await c.query("INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING", [runner]);
  await inOrder("a Weekly Call by someone in three games", () => c.query("INSERT INTO episode_calls (user_id, season_id, episode, question, answer) VALUES ($1, $2, 998, 'zt', 'a')", [runner, at.season]));
  await inOrder("their follow's mark", () => c.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 1) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = COALESCE(show_follows.seen_through, 0) + 1", [runner, at.season]));
  await inOrder("their Where I am", () => c.query("UPDATE user_settings SET share_where = NOT COALESCE(share_where, true) WHERE user_id = $1", [runner]));
  await inOrder("a couch's name (its games)", () => c.query("UPDATE couches SET name = name || ' zt' WHERE id = $1", [at.couch]));
  await inOrder("a show's name (its seasons)", () => c.query("UPDATE shows SET name = name || ' zt' WHERE id = $1", [at.show]));
  // The first season has the sports game already (its episode 999, above); the second gets it too.
  await c.query("INSERT INTO season_episodes (season_id, number) VALUES ($1, 999)", [w.season2]);
  await c.query("INSERT INTO season_events (season_id, episode, provider, league, event_id) VALUES ($1, 999, 'zt', 'zt/zt', $2)", [w.season2, ev]);
  await inOrder("a sports game on two seasons", () => c.query("UPDATE sports_events SET state = 'post' WHERE provider = 'zt' AND event_id = $1", [ev]));
  await inOrder("a show renamed to the slug a game names (the game, its seasons)", () => c.query("UPDATE shows SET slug = $2 WHERE id = $1", [at.show, `${w.slug}-renamed`]));
  await c.query("UPDATE shows SET slug = $2 WHERE id = $1", [at.show, w.slug]);
  await inOrder("a game's own rulebook on its season", () => c.query("INSERT INTO rulebooks (name, owner_kind, blocks, season_id, league_id) VALUES ('zt', 'league', '[]', $1, $2)", [at.season, at.league]));
  // Several statements, the person's first: still the games, then the person, at the commit.
  await inOrder("the person's spoiler setting, then a seat's mark, then their Weekly Call (three statements)", async () => {
    await c.query("UPDATE user_settings SET show_results_immediately = NOT COALESCE(show_results_immediately, false) WHERE user_id = $1", [runner]);
    await c.query("UPDATE league_memberships SET results_seen_through = COALESCE(results_seen_through, 0) + 1 WHERE league_id = $1 AND user_id = $2", [w.third, runner]);
    await c.query("INSERT INTO episode_calls (user_id, season_id, episode, question, answer) VALUES ($1, $2, 997, 'zt', 'a')", [runner, at.season]);
  });
  // 0481: someone who flagged questions on two seasons made an admin: both seasons, in order.
  if (await c.query("SELECT 1 FROM pg_trigger WHERE tgname = 'cards_bump_role'").then((r) => r.rowCount)) {
    const flagged = (
      await c.query(
        `INSERT INTO trivia_questions (season_id, made_after, episode, kind, question, options, answer, source, status)
         SELECT s, 1, 1, 'text', 'zt order', '[]', 'zt', 'zt', 'live' FROM unnest($1::uuid[]) s RETURNING id`,
        [[w.season2, at.season]]
      )
    ).rows.map((r) => r.id);
    for (const q of flagged) await c.query("INSERT INTO trivia_flags (question_id, user_id) VALUES ($1, $2)", [q, runner]);
    await inOrder("a flagger made an admin (the seasons of their flags)", () => c.query(`UPDATE "user" SET role = 'admin' WHERE id = $1`, [runner]));
  }
  // 0482: a trivia round played by someone in three games; a show's format (its seasons); a rulebook three games point at (the games,
  // then its season).
  if (has0482) {
    await inOrder("a trivia round played by someone in three games", () =>
      c.query("INSERT INTO trivia_plays (user_id, show_id, week, season_id, score, questions, answers, round) VALUES ($1, $2, '2099-02-01', $3, 1, 1, '{}', 'zt')", [runner, at.show, at.season])
    );
    const fmt = `zt-g-${w.tag}`;
    await c.query("INSERT INTO show_formats (id, name, proposal) VALUES ($1, 'zt', '{}')", [fmt]);
    const was = (await c.query("SELECT format FROM shows WHERE id = $1", [at.show])).rows[0].format;
    await c.query("UPDATE shows SET format = $2 WHERE id = $1", [at.show, fmt]);
    await inOrder("a show's format (its seasons)", () => c.query("UPDATE show_formats SET name = name || ' zt' WHERE id = $1", [fmt]));
    await c.query("UPDATE shows SET format = $2 WHERE id = $1", [at.show, was]);
    const book = (await c.query("SELECT id FROM rulebooks WHERE season_id = $1 AND league_id IS NULL ORDER BY created_at LIMIT 1", [at.season])).rows[0].id;
    await c.query("UPDATE leagues SET rulebook_id = $2 WHERE id = ANY($1::uuid[])", [w.games, book]);
    await inOrder("a rulebook three games point at (the games, then its season)", () => c.query("UPDATE rulebooks SET name = name || ' zt' WHERE id = $1", [book]));
  }
  await inOrder("a seat moved to another game (both games, then the person)", () => c.query("UPDATE league_memberships SET league_id = $2 WHERE league_id = $1 AND user_id = $3", [at.league, other, at.user]));

  // A write rolled back to a savepoint takes its moves with it (a transaction's own setting is rolled back with it); one in a savepoint
  // kept keeps them.
  await moves("a write rolled back to a savepoint", async () => {
    await c.query("SAVEPOINT zt_moves");
    await c.query("UPDATE leagues SET name = name || ' zt' WHERE id = $1", [other]);
    await c.query("ROLLBACK TO SAVEPOINT zt_moves");
  }, 0, [otherGame]);
  await moves("a write in a savepoint kept", async () => {
    await c.query("SAVEPOINT zt_moves");
    await c.query("UPDATE leagues SET name = name || ' zt' WHERE id = $1", [other]);
    await c.query("RELEASE SAVEPOINT zt_moves");
  }, 1, [otherGame]);

  const stray = await strayWrites(c, w);
  check(!stray.length, "touches nothing outside its own zt- rows", `${stray.length} rows outside: ${stray.slice(0, 5).join(", ")}`);
  return true;
}

module.exports = { checkCards };
