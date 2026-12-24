-- The show library (docs/PLAN-show-library.md): seasons made whole on our side and imported in one go (src/lib/server/library/import.ts).
--
--   episode_research.source   an imported episode's answers are sources like anyone's, one voice for each reader who looked it up on its own:
--                             library-a and library-b, and library-c, who was asked only where those two disagreed.
--   library_imports           each import: which file (its hash), what it added (`added`, what taking it back removes), where the file and the site
--                             disagree (`differs`: counts and places, never what happened), and when somebody on the desk has looked at that.
--
-- Safe to run twice; the release before it never reads the table, and settles the new sources as the bot's (its key is 'bot:' and the source).
ALTER TABLE episode_research DROP CONSTRAINT IF EXISTS episode_research_source_check;
ALTER TABLE episode_research ADD CONSTRAINT episode_research_source_check
  CHECK (source IN ('combined', 'paste', 'quick', 'hand', 'bot', 'autopilot', 'tiebreak', 'catchup', 'library-a', 'library-b', 'library-c'));

CREATE TABLE IF NOT EXISTS library_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  show_id uuid REFERENCES shows(id) ON DELETE SET NULL,
  season_id uuid REFERENCES show_seasons(id) ON DELETE SET NULL,
  -- "The Great British Bake Off 17", kept for once it's taken back.
  label text NOT NULL,
  -- TVmaze's show and season number: what the file is about, whatever is here.
  tvmaze_id integer NOT NULL,
  season_number integer NOT NULL,
  hash text NOT NULL,
  made date NOT NULL,
  added jsonb NOT NULL DEFAULT '{}'::jsonb,
  differs jsonb NOT NULL DEFAULT '[]'::jsonb,
  looked_at timestamptz,
  undone_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS library_imports_season ON library_imports (season_id) WHERE undone_at IS NULL;

-- What a season's own network calls it, where that isn't TVmaze's number: "5" for the sixth, or a name, "New Blood" (src/lib/game/season-name.js).
-- Null: its number. The number stays what a season is known by everywhere (a game's settings, the listings).
ALTER TABLE show_seasons ADD COLUMN IF NOT EXISTS called text CHECK (called IS NULL OR (length(called) BETWEEN 1 AND 40 AND called = btrim(called)));

-- "Just watching": somebody follows a season and doesn't mean to play it, so its page stops asking them to (src/new/show/tonight/coming.tsx).
ALTER TABLE show_follows ADD COLUMN IF NOT EXISTS watch_only boolean NOT NULL DEFAULT false;
