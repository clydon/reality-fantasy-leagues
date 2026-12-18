-- Cards (docs/PLAN-settle-once.md step 3): what one game says to one seat at one mark, kept with the versions of what it was made
-- from, so a look reads the answer instead of working it out again. A version moves whenever something a card is made from is written,
-- whoever writes it (the app, a job, a hand in the console: 0477's lesson), by the triggers below; a card whose versions still match,
-- and whose next moment (`next_at`, the clock) is still to come, is served as it is.
--
-- Three versions:
--   league_versions: one game. Its state, its own columns, and every table a game is read with (Appendix A): the answers, choices and
--     cards it keeps beside its state, its seats, its couch's members; and what a person does for a whole season (a Weekly Call, a
--     bingo card, a follow), which moves only the games they play on that season, never every couch's.
--   season_versions: one season. What every game on it reads: its episodes and their times, its cast, research's results, its rules,
--     its events and their sports games.
--   user_versions: one person. What says how far they are (their follows, spoiler settings, the games they've shown, their seats):
--     their marks (season_marks) are kept against it.
-- Every comparison is of values: a write that changes nothing (the hourly job saving every game, sports/matchup.ts touching
-- sports_events.updated_at) moves nothing. A version row is made by its first move; none yet reads as 0.
-- A write's moves are noted as it goes (cards_note, in the transaction's own setting `cards.pending`) and made once, as it commits
-- (cards_apply, by a deferred trigger on cards_pending), in one order for every writer: games, then seasons, then people, each by id.
-- However a write's statements come, and in whatever order a statement's rows fire their triggers, two writes never each hold a
-- version the other waits for (a deadlock fails one of them: someone's save or a reveal, a 500), and a version is held only while its
-- write commits. Inside the writing transaction the versions haven't moved yet: SELECT cards_apply() moves them there (the checks do).
-- Two things would break the one order, and nothing does either: SET CONSTRAINTS ... IMMEDIATE (each note then made on its own, at
-- once), and another deferred trigger that could wait on a lock after this one.
-- The version tables have no foreign keys on purpose: a game's rows deleted with it would otherwise fail moving a version of a game
-- that's going. A row left behind by a deleted game is 16 bytes, and harmless.
CREATE TABLE IF NOT EXISTS league_versions (league_id UUID PRIMARY KEY, v BIGINT NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS season_versions (season_id UUID PRIMARY KEY, v BIGINT NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS user_versions (user_id TEXT PRIMARY KEY, v BIGINT NOT NULL DEFAULT 1);

-- A card (src/lib/server/cards.ts). `seat`: the player's id, '' for someone with no seat (a watcher, a commissioner who doesn't play);
-- `mark`: what it's seen through (9999: everything as it comes). `engine`: what made it (scripts/cards-engine.js, a hash of the code
-- taken at the build); a final card (a game over, nothing left to come) is served whatever engine made it. `format`: cards.ts's
-- CARDS_FORMAT, bumped by hand when a fix changes what old cards say: a card of another format is never served, final or not.
-- `next_at`: when the clock next changes it (null: never). `season_id`: the season it was made on, whose version it's kept against (a game moved to another season moves its own
-- version too). `list`: what a list of games needs of it (Home's moves, progress and results due); `view`: the whole GameView, for the
-- screens that move over later (null until one does). Both `json`, not `jsonb`: kept as written, so a card served reads byte for byte
-- as it did when it was made.
CREATE TABLE IF NOT EXISTS game_cards (
  league_id UUID NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  seat TEXT NOT NULL,
  mark INT NOT NULL,
  engine TEXT NOT NULL,
  format INT NOT NULL,
  season_id UUID,
  league_v BIGINT NOT NULL,
  season_v BIGINT NOT NULL,
  next_at TIMESTAMPTZ,
  final BOOLEAN NOT NULL DEFAULT false,
  list JSON NOT NULL,
  view JSON,
  made_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, seat, mark)
);

-- Your mark, kept (step 3b): how far someone is on a season (guard.ts seenThrough), which today reads every game of theirs on it.
-- Served while their own version, the season's and their games' on it (`games`: each game and its version, hashed) still match,
-- `next_at` is still to come, and the engine and format that worked it out are the ones running (as a card's: a release that changes
-- how seenThrough works makes every mark again). `mark` 9999: everything as it comes.
CREATE TABLE IF NOT EXISTS season_marks (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  mark INT NOT NULL,
  engine TEXT NOT NULL,
  format INT NOT NULL,
  user_v BIGINT NOT NULL,
  season_v BIGINT NOT NULL,
  games TEXT NOT NULL,
  next_at TIMESTAMPTZ,
  made_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, season_id)
);

-- The moves: noted while the write goes on, made as it commits (above). `cards.pending` holds the transaction's notes, a line each
-- ('l' and a game's id, 's' a season's, 'u' a person's), each once. Its first note adds a row to cards_pending, whose deferred trigger
-- makes them all at the commit. A savepoint rolled back takes its notes and its row with it (a transaction's own setting goes back
-- with it), so the two always agree.
CREATE TABLE IF NOT EXISTS cards_pending (id BIGSERIAL PRIMARY KEY);

CREATE OR REPLACE FUNCTION cards_note(kind TEXT, ids TEXT[]) RETURNS void AS $$
DECLARE
  p TEXT := COALESCE(current_setting('cards.pending', true), '');
  was TEXT := p;
  x TEXT;
BEGIN
  FOREACH x IN ARRAY COALESCE(ids, '{}'::text[]) LOOP
    CONTINUE WHEN x IS NULL;
    IF p = '' THEN
      p := E'\n' || kind || x || E'\n';
      INSERT INTO cards_pending DEFAULT VALUES;
    ELSIF strpos(p, E'\n' || kind || x || E'\n') = 0 THEN
      p := p || kind || x || E'\n';
    END IF;
  END LOOP;
  IF p <> was THEN PERFORM set_config('cards.pending', p, true); END IF;
END
$$ LANGUAGE plpgsql;

-- The notes made, in the one order: games, then seasons, then people, each by id (a person's by its bytes). At the commit (below), or
-- where a check reads the versions inside its own transaction.
CREATE OR REPLACE FUNCTION cards_apply() RETURNS void AS $$
DECLARE
  p TEXT := COALESCE(current_setting('cards.pending', true), '');
BEGIN
  IF p = '' THEN RETURN; END IF;
  PERFORM set_config('cards.pending', '', true);
  INSERT INTO league_versions (league_id, v)
  SELECT DISTINCT substr(k, 2)::uuid, 1 FROM unnest(string_to_array(p, E'\n')) AS k WHERE left(k, 1) = 'l' ORDER BY 1
  ON CONFLICT (league_id) DO UPDATE SET v = league_versions.v + 1;
  INSERT INTO season_versions (season_id, v)
  SELECT DISTINCT substr(k, 2)::uuid, 1 FROM unnest(string_to_array(p, E'\n')) AS k WHERE left(k, 1) = 's' ORDER BY 1
  ON CONFLICT (season_id) DO UPDATE SET v = season_versions.v + 1;
  INSERT INTO user_versions (user_id, v)
  SELECT DISTINCT substr(k, 2) COLLATE "C", 1 FROM unnest(string_to_array(p, E'\n')) AS k WHERE left(k, 1) = 'u' ORDER BY 1
  ON CONFLICT (user_id) DO UPDATE SET v = user_versions.v + 1;
END
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION cards_apply_at_commit() RETURNS trigger AS $$
BEGIN
  DELETE FROM cards_pending WHERE id = NEW.id;
  PERFORM cards_apply();
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS cards_apply ON cards_pending;
CREATE CONSTRAINT TRIGGER cards_apply AFTER INSERT ON cards_pending DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  EXECUTE FUNCTION cards_apply_at_commit();

CREATE OR REPLACE FUNCTION cards_bump_league(lid UUID) RETURNS void AS $$
BEGIN
  PERFORM cards_note('l', ARRAY[lid::text]);
END
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION cards_bump_season(sid UUID) RETURNS void AS $$
BEGIN
  PERFORM cards_note('s', ARRAY[sid::text]);
END
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION cards_bump_user(uid TEXT) RETURNS void AS $$
BEGIN
  PERFORM cards_note('u', ARRAY[uid]);
END
$$ LANGUAGE plpgsql;

-- Several games' versions, or several seasons'.
CREATE OR REPLACE FUNCTION cards_bump_leagues(ids UUID[]) RETURNS void AS $$
BEGIN
  PERFORM cards_note('l', ids::text[]);
END
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION cards_bump_seasons(ids UUID[]) RETURNS void AS $$
BEGIN
  PERFORM cards_note('s', ids::text[]);
END
$$ LANGUAGE plpgsql;

-- The games a person plays on a season (as league-season.ts LEAGUE_SEASON_JOIN finds a game's season).
CREATE OR REPLACE FUNCTION cards_bump_plays(uid TEXT, sid UUID) RETURNS void AS $$
BEGIN
  IF uid IS NULL OR sid IS NULL THEN RETURN; END IF;
  PERFORM cards_bump_leagues(ARRAY(
    SELECT l.id FROM league_memberships m JOIN leagues l ON l.id = m.league_id
      JOIN shows s ON s.slug = l.settings->>'showId'
      JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
     WHERE m.user_id = uid AND ss.id = sid));
END
$$ LANGUAGE plpgsql;

-- The games on a couch.
CREATE OR REPLACE FUNCTION cards_bump_couch(cid UUID) RETURNS void AS $$
BEGIN
  IF cid IS NULL THEN RETURN; END IF;
  PERFORM cards_bump_leagues(ARRAY(SELECT l.id FROM leagues l WHERE l.couch_id = cid));
END
$$ LANGUAGE plpgsql;

-- A show's seasons, by its id or by its show and number (episode_research, wiki_extractions).
CREATE OR REPLACE FUNCTION cards_bump_show_season(show UUID, num INT) RETURNS void AS $$
BEGIN
  PERFORM cards_bump_seasons(ARRAY(SELECT ss.id FROM show_seasons ss WHERE ss.show_id = show AND (num IS NULL OR ss.season_number = num)));
END
$$ LANGUAGE plpgsql;

-- A sports game's seasons: every season that has it as one of its events.
CREATE OR REPLACE FUNCTION cards_bump_event(prov TEXT, lg TEXT, ev TEXT) RETURNS void AS $$
BEGIN
  PERFORM cards_bump_seasons(ARRAY(SELECT e.season_id FROM season_events e WHERE e.provider = prov AND e.league = lg AND e.event_id = ev));
END
$$ LANGUAGE plpgsql;

-- Whether a row's update changed anything but the columns named (its bookkeeping: updated_at and the like).
CREATE OR REPLACE FUNCTION cards_changed(o JSONB, n JSONB, ignore TEXT[]) RETURNS boolean AS $$
  SELECT (o - ignore) IS DISTINCT FROM (n - ignore);
$$ LANGUAGE sql IMMUTABLE;

-- Where a row reaches its versions. `how`:
--   league: league_id               season: season_id               user: user_id
--   plays: a person's season-wide row (user_id, season_id): the games they play on that season
--   follow: a follow (user_id, season_id): the games they play on it, and their own version (their mark)
--   couch: couch_id (the couch's games)       show: show_id and season_number      event: provider, league, event_id
--   rulebook: its season or its game          bingo: a bingo card's person and season (bingo_marks, by card_id)
CREATE OR REPLACE FUNCTION cards_key(how TEXT, r JSONB) RETURNS TEXT AS $$
  SELECT CASE how
    WHEN 'league' THEN r->>'league_id'
    WHEN 'season' THEN r->>'season_id'
    WHEN 'user' THEN r->>'user_id'
    WHEN 'plays' THEN concat_ws('|', r->>'user_id', r->>'season_id')
    WHEN 'follow' THEN concat_ws('|', r->>'user_id', r->>'season_id')
    WHEN 'couch' THEN r->>'couch_id'
    WHEN 'show' THEN concat_ws('|', r->>'show_id', r->>'season_number')
    WHEN 'event' THEN concat_ws('|', r->>'provider', r->>'league', r->>'event_id')
    WHEN 'rulebook' THEN concat_ws('|', r->>'season_id', r->>'league_id')
    WHEN 'bingo' THEN r->>'card_id'
  END;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION cards_bump_for(how TEXT, r JSONB) RETURNS void AS $$
BEGIN
  IF how = 'league' THEN
    PERFORM cards_bump_league((r->>'league_id')::uuid);
  ELSIF how = 'season' THEN
    PERFORM cards_bump_season((r->>'season_id')::uuid);
  ELSIF how = 'user' THEN
    PERFORM cards_bump_user(r->>'user_id');
  ELSIF how = 'plays' THEN
    PERFORM cards_bump_plays(r->>'user_id', (r->>'season_id')::uuid);
  ELSIF how = 'follow' THEN
    PERFORM cards_bump_plays(r->>'user_id', (r->>'season_id')::uuid);
    PERFORM cards_bump_user(r->>'user_id');
  ELSIF how = 'couch' THEN
    PERFORM cards_bump_couch((r->>'couch_id')::uuid);
  ELSIF how = 'show' THEN
    PERFORM cards_bump_show_season((r->>'show_id')::uuid, (r->>'season_number')::int);
  ELSIF how = 'event' THEN
    PERFORM cards_bump_event(r->>'provider', r->>'league', r->>'event_id');
  ELSIF how = 'rulebook' THEN
    PERFORM cards_bump_league((r->>'league_id')::uuid);
    PERFORM cards_bump_season((r->>'season_id')::uuid);
  ELSIF how = 'bingo' THEN
    PERFORM cards_bump_plays(b.user_id, b.season_id) FROM bingo_cards b WHERE b.id = (r->>'card_id')::uuid;
  END IF;
END
$$ LANGUAGE plpgsql;

-- One trigger function for the tables keyed by something a version follows: TG_ARGV[0] is its `how`, the rest name the columns
-- whose change moves nothing. An update that moves a row (a seat to another game, a follow to another season) moves both.
CREATE OR REPLACE FUNCTION cards_bump_row() RETURNS trigger AS $$
DECLARE
  how TEXT := TG_ARGV[0];
  ignore TEXT[] := COALESCE(TG_ARGV[1:], '{}');
  n JSONB;
  o JSONB;
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM cards_bump_for(how, to_jsonb(OLD));
    RETURN NULL;
  END IF;
  n := to_jsonb(NEW);
  IF TG_OP = 'UPDATE' THEN
    o := to_jsonb(OLD);
    IF NOT cards_changed(o, n, ignore) THEN RETURN NULL; END IF;
    IF cards_key(how, o) IS DISTINCT FROM cards_key(how, n) THEN PERFORM cards_bump_for(how, o); END IF;
  END IF;
  PERFORM cards_bump_for(how, n);
  RETURN NULL;
END
$$ LANGUAGE plpgsql;

-- A game's own row: its state, compared by value (the hourly job saves every game, mostly unchanged), and its own columns. Two
-- triggers so a write that doesn't set the state never reads it to compare (`UPDATE OF state` fires only when it's set).
CREATE OR REPLACE FUNCTION cards_league_row() RETURNS trigger AS $$
BEGIN
  PERFORM cards_bump_league(NEW.id);
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS cards_bump ON leagues;
CREATE TRIGGER cards_bump AFTER INSERT ON leagues FOR EACH ROW EXECUTE FUNCTION cards_league_row();
DROP TRIGGER IF EXISTS cards_bump_state ON leagues;
CREATE TRIGGER cards_bump_state AFTER UPDATE OF state ON leagues FOR EACH ROW
  WHEN (OLD.state IS DISTINCT FROM NEW.state) EXECUTE FUNCTION cards_league_row();
DROP TRIGGER IF EXISTS cards_bump_columns ON leagues;
CREATE TRIGGER cards_bump_columns AFTER UPDATE ON leagues FOR EACH ROW
  WHEN ((OLD.name, OLD.slug, OLD.join_code, OLD.created_by, OLD.group_id, OLD.group_position, OLD.ruleset_id, OLD.couch_id, OLD.rulebook_id,
         OLD.solo, OLD.solo_season_id, OLD.deleted_at, OLD.deleted_by, OLD.stage_of, OLD.stage_key)
        IS DISTINCT FROM
        (NEW.name, NEW.slug, NEW.join_code, NEW.created_by, NEW.group_id, NEW.group_position, NEW.ruleset_id, NEW.couch_id, NEW.rulebook_id,
         NEW.solo, NEW.solo_season_id, NEW.deleted_at, NEW.deleted_by, NEW.stage_of, NEW.stage_key))
  EXECUTE FUNCTION cards_league_row();

-- Each table, as Appendix A lists it: how its rows reach their versions, and the columns that move nothing.
DO $$
DECLARE
  t RECORD;
BEGIN
  FOR t IN SELECT * FROM (VALUES
    -- A game's own: read by a view, written outside the lock.
    ('game_answers', 'league', ARRAY['updated_at']),
    ('twist_choices', 'league', ARRAY['updated_at']),
    ('host_cards', 'league', ARRAY['updated_at']),
    ('secret_role_deals', 'league', ARRAY[]::text[]),
    ('question_lines', 'league', ARRAY[]::text[]),
    ('bot_calls', 'league', ARRAY[]::text[]),
    ('couch_words', 'league', ARRAY[]::text[]),
    -- Its seats: a seat, a role, a reveal's mark (results_seen_through). Whether someone has seen the game's explainer moves nothing.
    ('league_memberships', 'league', ARRAY['explainer_seen_at']),
    -- By person and season: Weekly Calls and what they said happened, bingo cards and their marks, follows (who shares, how far).
    ('episode_calls', 'plays', ARRAY['updated_at']),
    ('episode_call_says', 'plays', ARRAY['updated_at']),
    ('bingo_cards', 'plays', ARRAY[]::text[]),
    ('show_follows', 'follow', ARRAY['updated_at', 'nudge_off_at']),
    -- Who's on the couch (who shares): the couch's games.
    ('couch_members', 'couch', ARRAY['chat_notify']),
    -- The season's.
    ('season_decisions', 'season', ARRAY[]::text[]),
    ('season_cast', 'season', ARRAY[]::text[]),
    ('season_episodes', 'season', ARRAY['updated_at']),
    ('season_rule_changes', 'season', ARRAY['updated_at']),
    ('season_events', 'season', ARRAY[]::text[]),
    ('card_choices', 'season', ARRAY[]::text[]),
    ('sports_slates', 'season', ARRAY['synced_at']),
    -- A season of games someone chose, or a team's: its games, its regular season and its end (a team out: team-season.ts's
    -- ended_at ends a game that follows it). air-times.ts stampSeasonLast and regularEnd read it while a card is made.
    ('sports_matchups', 'season', ARRAY[]::text[]),
    -- What a computer player's answers wait on, which a card's making settles first (league-read.ts settleLeague, bots.ts botsDue):
    -- the season's trivia key and its outside numbers. When a number was read moves nothing.
    ('trivia_questions', 'season', ARRAY[]::text[]),
    ('outside_numbers', 'season', ARRAY['read_at']),
    ('episode_research', 'show', ARRAY[]::text[]),
    ('wiki_extractions', 'show', ARRAY[]::text[]),
    ('rulebooks', 'rulebook', ARRAY['updated_at']),
    -- A sports game: its seasons. Its bookkeeping (when it was last asked about, a failed read) moves nothing.
    ('sports_events', 'event', ARRAY['updated_at', 'checked_at', 'read_tries', 'read_error', 'odds_at']),
    ('sports_plays', 'event', ARRAY['kept_at']),
    -- How far someone is (season_marks): the games they've shown.
    ('sports_shown', 'user', ARRAY[]::text[])
  ) AS x(name, how, ignore)
  LOOP
    IF to_regclass(t.name) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('DROP TRIGGER IF EXISTS cards_bump ON %I', t.name);
    EXECUTE format('CREATE TRIGGER cards_bump AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION cards_bump_row(%s)',
                   t.name, array_to_string(ARRAY(SELECT quote_literal(a) FROM unnest(ARRAY[t.how] || t.ignore) a), ', '));
  END LOOP;
END
$$;

-- bingo_marks: the card's person and season.
DROP TRIGGER IF EXISTS cards_bump ON bingo_marks;
CREATE TRIGGER cards_bump AFTER INSERT OR UPDATE OR DELETE ON bingo_marks FOR EACH ROW EXECUTE FUNCTION cards_bump_row('bingo');

-- The games whose settings name a show's season (its slug and number, as league-season.ts's join finds it; any number: null).
CREATE OR REPLACE FUNCTION cards_bump_named(show UUID, num INT) RETURNS void AS $$
BEGIN
  PERFORM cards_bump_leagues(ARRAY(SELECT l.id FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId'
                                    WHERE s.id = show AND (num IS NULL OR l.settings->>'wikiSeason' = num::text)));
END
$$ LANGUAGE plpgsql;

-- A season's own row: changed, its version. Added to the catalog (or moved to another show or number), the games whose settings name
-- it, whose cards were made with no season (a card keeps no season version then, so nothing else would move them); deleted, its
-- version, so the cards of the games on it are made again. A show's row (its kind, its words, its seasons' art): every season of the
-- show, and on a new slug the games that name it.
CREATE OR REPLACE FUNCTION cards_season_row() RETURNS trigger AS $$
BEGIN
  IF TG_TABLE_NAME = 'show_seasons' THEN
    IF TG_OP = 'DELETE' THEN
      PERFORM cards_bump_season(OLD.id);
      RETURN NULL;
    END IF;
    IF TG_OP = 'INSERT' OR (OLD.show_id, OLD.season_number) IS DISTINCT FROM (NEW.show_id, NEW.season_number) THEN
      PERFORM cards_bump_named(NEW.show_id, NEW.season_number);
    END IF;
    IF TG_OP = 'UPDATE' THEN
      PERFORM cards_bump_season(NEW.id);
    END IF;
  ELSE
    IF OLD.slug IS DISTINCT FROM NEW.slug THEN
      PERFORM cards_bump_named(NEW.id, NULL);
    END IF;
    PERFORM cards_bump_show_season(NEW.id, NULL);
  END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS cards_bump ON show_seasons;
CREATE TRIGGER cards_bump AFTER INSERT OR DELETE ON show_seasons FOR EACH ROW EXECUTE FUNCTION cards_season_row();
DROP TRIGGER IF EXISTS cards_bump_moved ON show_seasons;
CREATE TRIGGER cards_bump_moved AFTER UPDATE ON show_seasons FOR EACH ROW
  WHEN (cards_changed(to_jsonb(OLD), to_jsonb(NEW), ARRAY['updated_at'])) EXECUTE FUNCTION cards_season_row();
DROP TRIGGER IF EXISTS cards_bump ON shows;
CREATE TRIGGER cards_bump AFTER UPDATE ON shows FOR EACH ROW
  WHEN (cards_changed(to_jsonb(OLD), to_jsonb(NEW), ARRAY['updated_at'])) EXECUTE FUNCTION cards_season_row();

-- How results show for someone (their spoiler settings) and what they share: their own version; and what they share is read with
-- every game they play (others' marks are words on its screens), so those games move too.
CREATE OR REPLACE FUNCTION cards_user_settings() RETURNS trigger AS $$
DECLARE
  r RECORD;
BEGIN
  IF TG_OP = 'DELETE' THEN r := OLD; ELSE r := NEW; END IF;
  IF TG_OP <> 'UPDATE' OR (OLD.share_where, OLD.share_now, OLD.share_ratings, OLD.share_reactions, OLD.share_gifs)
                          IS DISTINCT FROM (NEW.share_where, NEW.share_now, NEW.share_ratings, NEW.share_reactions, NEW.share_gifs) THEN
    PERFORM cards_bump_leagues(ARRAY(SELECT m.league_id FROM league_memberships m WHERE m.user_id = r.user_id));
  END IF;
  PERFORM cards_bump_user(r.user_id);
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS cards_bump ON user_settings;
CREATE TRIGGER cards_bump AFTER INSERT OR DELETE ON user_settings FOR EACH ROW EXECUTE FUNCTION cards_user_settings();
DROP TRIGGER IF EXISTS cards_bump_moved ON user_settings;
CREATE TRIGGER cards_bump_moved AFTER UPDATE ON user_settings FOR EACH ROW
  WHEN ((OLD.show_results_immediately, OLD.hide_sports_scores, OLD.share_where, OLD.share_now, OLD.share_ratings, OLD.share_reactions, OLD.share_gifs)
        IS DISTINCT FROM
        (NEW.show_results_immediately, NEW.hide_sports_scores, NEW.share_where, NEW.share_now, NEW.share_ratings, NEW.share_reactions, NEW.share_gifs))
  EXECUTE FUNCTION cards_user_settings();

-- A couch's own row (its name, who may enter results, its going): its games.
CREATE OR REPLACE FUNCTION cards_couch_row() RETURNS trigger AS $$
BEGIN
  PERFORM cards_bump_couch(NEW.id);
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS cards_bump ON couches;
CREATE TRIGGER cards_bump AFTER UPDATE ON couches FOR EACH ROW
  WHEN ((OLD.name, OLD.results_by_anyone, OLD.deleted_at) IS DISTINCT FROM (NEW.name, NEW.results_by_anyone, NEW.deleted_at))
  EXECUTE FUNCTION cards_couch_row();

-- A person's seats move their marks too (a mark never passes their own-pace games' on the season).
CREATE OR REPLACE FUNCTION cards_seat_user() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM cards_bump_user(OLD.user_id); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM cards_bump_user(NEW.user_id); END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS cards_bump_user ON league_memberships;
CREATE TRIGGER cards_bump_user AFTER INSERT OR DELETE ON league_memberships FOR EACH ROW EXECUTE FUNCTION cards_seat_user();
DROP TRIGGER IF EXISTS cards_bump_user_moved ON league_memberships;
CREATE TRIGGER cards_bump_user_moved AFTER UPDATE ON league_memberships FOR EACH ROW
  WHEN (cards_changed(to_jsonb(OLD), to_jsonb(NEW), ARRAY['explainer_seen_at'])) EXECUTE FUNCTION cards_seat_user();

-- The way back (docs/PLAN-settle-once.md step 3's Back out), with no migration and no release: cards_versions(false) disables every
-- trigger above, so a write costs what it did before 0480 (none fires: nothing compared, noted or moved), whoever writes it (the app,
-- the hourly job on GitHub, a hand in the console). cards_versions(true) enables them again and, when any was off, empties game_cards
-- and season_marks in the same transaction: no version moved while they were off, so no card or kept mark made before can be trusted,
-- and each is made again at its next look. It's the database's own state, not a session's setting, so it holds for every connection,
-- a pooled one (Neon's pooler keeps no session setting between transactions and passes no startup options) or a direct one.
-- Every table it changes is locked at once or not at all (NOWAIT: never queued behind a write, nor a write behind it; the caller tries
-- again), and only when the triggers don't already stand as asked. Run alone, never inside a transaction with writes of its own
-- (their noting would be pending at the commit). It needs the tables' owner (the role migrations run as). Says what it did: 'on' or
-- 'off', or 'already on' / 'already off'. The app sets it as its server starts, from CARDS_VERSIONS (src/lib/server/card-switch.ts).
CREATE OR REPLACE FUNCTION cards_versions(turn_on BOOLEAN) RETURNS TEXT AS $$
DECLARE
  t RECORD;
  tables TEXT;
BEGIN
  SELECT string_agg(DISTINCT format('%I.%I', n.nspname, c.relname), ', ') INTO tables
    FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace JOIN pg_proc p ON p.oid = g.tgfoid
   WHERE NOT g.tgisinternal AND g.tgname LIKE 'cards\_%' AND p.proname LIKE 'cards\_%' AND (g.tgenabled = 'D') = turn_on;
  IF tables IS NULL THEN RETURN CASE WHEN turn_on THEN 'already on' ELSE 'already off' END; END IF;
  EXECUTE 'LOCK TABLE ' || tables || ' IN SHARE ROW EXCLUSIVE MODE NOWAIT';
  FOR t IN
    SELECT n.nspname, c.relname, g.tgname
      FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace JOIN pg_proc p ON p.oid = g.tgfoid
     WHERE NOT g.tgisinternal AND g.tgname LIKE 'cards\_%' AND p.proname LIKE 'cards\_%' AND (g.tgenabled = 'D') = turn_on
     ORDER BY 1, 2, 3
  LOOP
    EXECUTE format('ALTER TABLE %I.%I %s TRIGGER %I', t.nspname, t.relname, CASE WHEN turn_on THEN 'ENABLE' ELSE 'DISABLE' END, t.tgname);
  END LOOP;
  IF turn_on THEN
    DELETE FROM game_cards;
    DELETE FROM season_marks;
  END IF;
  RETURN CASE WHEN turn_on THEN 'on' ELSE 'off' END;
END
$$ LANGUAGE plpgsql;

-- Whether the versions are on: every trigger above enabled. The app serves no card or kept mark otherwise (card-switch.ts).
CREATE OR REPLACE FUNCTION cards_versions_on() RETURNS BOOLEAN AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM pg_trigger g JOIN pg_proc p ON p.oid = g.tgfoid
     WHERE NOT g.tgisinternal AND g.tgname LIKE 'cards\_%' AND p.proname LIKE 'cards\_%' AND g.tgenabled = 'D'
  );
$$ LANGUAGE sql STABLE;
