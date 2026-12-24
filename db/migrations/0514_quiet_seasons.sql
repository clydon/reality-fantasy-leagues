-- What puts a season's kept cards out, less two things that change nothing they say (BACKLOG 742; 0480 and 0482 made the triggers). The library's import on
-- December 24, 2026 named two seasons and added three, and every game on those shows was made again by whoever looked next.
--
-- 1. A show's pictures, and a season's name, pictures and research clock. A card's making reads neither: a screen that shows them reads them itself, beside
--    the card (hub-standing.ts gameStanding, show-space.ts seasonHeaders). So they join updated_at (0480) and the cut-outs (0499) as columns that move nothing.
-- 2. A season added to a show or taken from it. 0482 moved every other season of the show, for the one rule that counts them (db/rulebooks.js
--    defaultNewMoments: a moment added mid-season counts from the start on a show's first season, else from the next episode). That only changes as a show
--    goes from one season to more, or back to one, so only that moves the others now.
--
-- Only triggers: the release before it runs on this just as well. Safe to run twice.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'cards_changed') THEN RETURN; END IF;

  DROP TRIGGER IF EXISTS cards_bump ON shows;
  CREATE TRIGGER cards_bump AFTER UPDATE ON shows FOR EACH ROW
    WHEN (cards_changed(to_jsonb(OLD), to_jsonb(NEW), ARRAY['updated_at', 'cut', 'art_url', 'art_style', 'art_link', 'art_off', 'art_by_hand', 'art_checked_at',
                                                            'backdrop_url', 'backdrop_style', 'backdrop_by_hand', 'logo_url', 'tmdb_id', 'subreddit', 'reviewed_at', 'reviewed_by']))
    EXECUTE FUNCTION cards_season_row();

  DROP TRIGGER IF EXISTS cards_bump_moved ON show_seasons;
  CREATE TRIGGER cards_bump_moved AFTER UPDATE ON show_seasons FOR EACH ROW
    WHEN (cards_changed(to_jsonb(OLD), to_jsonb(NEW), ARRAY['updated_at', 'called', 'art_url', 'art_by_hand', 'tmdb_season', 'photos_checked_at', 'listing_fetched_at',
                                                            'bot_research_on', 'bot_research_schedule', 'bot_research_since']))
    EXECUTE FUNCTION cards_season_row();
END
$$;

-- A statement's own rows (a transition table), since one can add several: the show had one season before it, and has more now.
CREATE OR REPLACE FUNCTION cards_seasons_added() RETURNS trigger AS $$
BEGIN
  PERFORM cards_bump_show_season(x.show_id, NULL)
     FROM (SELECT a.show_id, count(*) AS n FROM cards_added a GROUP BY a.show_id) x
    WHERE (SELECT count(*) FROM show_seasons ss WHERE ss.show_id = x.show_id) - x.n = 1;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION cards_seasons_taken() RETURNS trigger AS $$
BEGIN
  PERFORM cards_bump_show_season(x.show_id, NULL)
     FROM (SELECT DISTINCT a.show_id FROM cards_taken a) x
    WHERE (SELECT count(*) FROM show_seasons ss WHERE ss.show_id = x.show_id) = 1;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'cards_bump_show_season') THEN RETURN; END IF;
  DROP TRIGGER IF EXISTS cards_bump_siblings ON show_seasons;
  DROP TRIGGER IF EXISTS cards_bump_siblings_added ON show_seasons;
  CREATE TRIGGER cards_bump_siblings_added AFTER INSERT ON show_seasons REFERENCING NEW TABLE AS cards_added FOR EACH STATEMENT EXECUTE FUNCTION cards_seasons_added();
  DROP TRIGGER IF EXISTS cards_bump_siblings_taken ON show_seasons;
  CREATE TRIGGER cards_bump_siblings_taken AFTER DELETE ON show_seasons REFERENCING OLD TABLE AS cards_taken FOR EACH STATEMENT EXECUTE FUNCTION cards_seasons_taken();
END
$$;
