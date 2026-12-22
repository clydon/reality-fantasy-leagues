-- What a season's people go by, asked of our bot by itself (src/lib/server/goes-by.ts; season_cast.goes_by, 0489): twice in a season's
-- life, a row each, so it says which of the two has been done:
--   cast    once its cast is in. A cast that came with its own answer (cast-prompt.js asks it) is done by that, with nothing asked.
--   aired   once its second episode's results are in: by then the recaps show what the show really calls people. A season already past
--           that is asked this one alone, at once.
-- Each asking is two questions, and what either found is kept (`heard`: the first one's, while it waits for the second). done_at: never
-- again, whatever they found. `tries` counts the times it was started, so a bot that's away is tried a few times and then left.
--
-- A table of its own, not columns on show_seasons: any change to that row makes every card of the season's games again (0480's
-- cards_bump_moved), and an asking that finds nobody changes nothing they show. A season deleted takes its rows with it. Nothing to back
-- up: a restored season is asked again, and only blanks are ever filled.
--
-- season_cast_changes.why: the sentence that shows it ("Toka selects Kilby."), beside the change it's the reason for, so a person can
-- see why; null for every other change.
--
-- Safe to run twice; the release before it never reads either.
CREATE TABLE IF NOT EXISTS season_name_asks (
  season_id uuid NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  stage text NOT NULL CHECK (stage IN ('cast', 'aired')),
  tries smallint NOT NULL DEFAULT 0,
  tried_at timestamptz,
  heard jsonb,
  message text CHECK (length(message) <= 300),
  done_at timestamptz,
  filled smallint,
  PRIMARY KEY (season_id, stage)
);
ALTER TABLE season_cast_changes ADD COLUMN IF NOT EXISTS why text CHECK (length(why) <= 300);
