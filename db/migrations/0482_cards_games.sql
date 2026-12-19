-- docs/PLAN-settle-once.md step 3, the Games tab and the archive: what a card's making reads that 0480 and 0481 don't move the right
-- cards for, found by their audit (Appendix A's table, "the Games tab's rows"). 0480 and 0481 stay as they are: this only adds.
-- Every trigger here is named cards_* with a cards_* function, so 0480's way back (cards_versions) turns them off and on with its own,
-- and each moves games or seasons through cards_bump_leagues and cards_bump_seasons, so their moves are made at the commit in 0480's one
-- order (games, seasons, people).

-- A trivia round played (the trivia sheet): a game's sheet asks nothing of a round its seat's account has played (answers.ts playedOf).
-- Every game the player holds a seat in, as 0480's cards_user_settings moves them for what someone shares. When it was played moves
-- nothing; moved to another person, both people's games.
CREATE OR REPLACE FUNCTION cards_trivia_play() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM cards_bump_leagues(ARRAY(SELECT m.league_id FROM league_memberships m WHERE m.user_id = OLD.user_id AND m.player_id IS NOT NULL));
  END IF;
  IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.user_id IS DISTINCT FROM NEW.user_id) THEN
    PERFORM cards_bump_leagues(ARRAY(SELECT m.league_id FROM league_memberships m WHERE m.user_id = NEW.user_id AND m.player_id IS NOT NULL));
  END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS cards_bump ON trivia_plays;
CREATE TRIGGER cards_bump AFTER INSERT OR DELETE ON trivia_plays FOR EACH ROW EXECUTE FUNCTION cards_trivia_play();
DROP TRIGGER IF EXISTS cards_bump_moved ON trivia_plays;
CREATE TRIGGER cards_bump_moved AFTER UPDATE ON trivia_plays FOR EACH ROW
  WHEN (cards_changed(to_jsonb(OLD), to_jsonb(NEW), ARRAY['played_at'])) EXECUTE FUNCTION cards_trivia_play();

-- A show's format (show_formats: a season with no rulebook of its own reads its format's blocks, phase-starts.ts leaguePhases): the
-- seasons of every show on it, before and after a change of id. Its bookkeeping (updated_at) moves nothing.
CREATE OR REPLACE FUNCTION cards_show_format() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM cards_bump_seasons(ARRAY(SELECT ss.id FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE s.format = OLD.id));
  END IF;
  IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.id IS DISTINCT FROM NEW.id) THEN
    PERFORM cards_bump_seasons(ARRAY(SELECT ss.id FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE s.format = NEW.id));
  END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS cards_bump ON show_formats;
CREATE TRIGGER cards_bump AFTER INSERT OR DELETE ON show_formats FOR EACH ROW EXECUTE FUNCTION cards_show_format();
DROP TRIGGER IF EXISTS cards_bump_moved ON show_formats;
CREATE TRIGGER cards_bump_moved AFTER UPDATE ON show_formats FOR EACH ROW
  WHEN (cards_changed(to_jsonb(OLD), to_jsonb(NEW), ARRAY['updated_at'])) EXECUTE FUNCTION cards_show_format();

-- A couch's shared rulebook ("Make it ours", ours.ts: one row owned by the first game, every couch game on the season pointing at it by
-- leagues.rulebook_id): 0480 moves its own row's game and season, and this every game pointing at it (their moments, phases, a move's
-- lead and the rules' words: Home's and the hub's cards score moments by it too). Its bookkeeping (updated_at) moves nothing.
CREATE OR REPLACE FUNCTION cards_rulebook_shared() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM cards_bump_leagues(ARRAY(SELECT l.id FROM leagues l WHERE l.rulebook_id = OLD.id));
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.id IS DISTINCT FROM NEW.id THEN
    PERFORM cards_bump_leagues(ARRAY(SELECT l.id FROM leagues l WHERE l.rulebook_id = NEW.id));
  END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS cards_bump_shared ON rulebooks;
CREATE TRIGGER cards_bump_shared AFTER DELETE ON rulebooks FOR EACH ROW EXECUTE FUNCTION cards_rulebook_shared();
DROP TRIGGER IF EXISTS cards_bump_shared_moved ON rulebooks;
CREATE TRIGGER cards_bump_shared_moved AFTER UPDATE ON rulebooks FOR EACH ROW
  WHEN (cards_changed(to_jsonb(OLD), to_jsonb(NEW), ARRAY['updated_at'])) EXECUTE FUNCTION cards_rulebook_shared();

-- A season added to a show or taken from it: the show's other seasons (a moment the show adds mid-season counts from the start on a
-- show's first season: db/rulebooks.js defaultNewMoments counts its seasons). 0480 moves the season itself and the games naming it.
CREATE OR REPLACE FUNCTION cards_show_seasons() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM cards_bump_show_season(OLD.show_id, NULL); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM cards_bump_show_season(NEW.show_id, NULL); END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS cards_bump_siblings ON show_seasons;
CREATE TRIGGER cards_bump_siblings AFTER INSERT OR DELETE ON show_seasons FOR EACH ROW EXECUTE FUNCTION cards_show_seasons();
DROP TRIGGER IF EXISTS cards_bump_siblings_moved ON show_seasons;
CREATE TRIGGER cards_bump_siblings_moved AFTER UPDATE ON show_seasons FOR EACH ROW
  WHEN (OLD.show_id IS DISTINCT FROM NEW.show_id) EXECUTE FUNCTION cards_show_seasons();
