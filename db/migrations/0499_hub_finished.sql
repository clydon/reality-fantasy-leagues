-- Channels finished: two things made once and kept (docs/PLAN-hub.md, slices 6 and 7).
--
-- 1. The person in front of a show's name on Channels: cut out of the show's header picture on our own machine
-- (scripts/show-cuts.js), never by the server.
--
-- show_cuts: the two pictures, each as big as the header's and clear where it has nothing: `near`, the person alone; `far`, what's behind them
-- filled in, so the two can move apart with no double. Not in shows: every read of a show's row would carry them.
--
-- shows.cut: what the page needs to place them. { of: the header picture they were cut from (another since: they're not used), v: their version,
-- x and top: where the head is, as shares of the picture, crowd: a crowd has no one to stand forward, cover: how much of the name they'd hide,
-- off: the desk's switch, the name in front again }.
--
-- 2. season_numbers: a season's clear leaders as anyone at a mark may know them, for the number that surprises under the first view
-- (src/lib/server/season-number.ts). A row a season and a mark somebody's at, made after a look finds none or the season has moved since (`v`:
-- its season_versions'), so nobody waits for one. Made again from the season's results: a backup goes without it.
--
-- Safe to run twice; the release before it reads neither.
ALTER TABLE shows ADD COLUMN IF NOT EXISTS cut jsonb;
CREATE TABLE IF NOT EXISTS show_cuts (
  show_id uuid PRIMARY KEY REFERENCES shows(id) ON DELETE CASCADE,
  v text NOT NULL,
  near bytea NOT NULL,
  far bytea NOT NULL,
  made_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS season_numbers (
  season_id uuid NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  mark int NOT NULL,
  v bigint NOT NULL,
  numbers jsonb NOT NULL,
  made_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, mark)
);

-- Nothing a game's card shows: a cut-out made, or its switch, makes no card again (0480).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'cards_changed') THEN
    DROP TRIGGER IF EXISTS cards_bump ON shows;
    CREATE TRIGGER cards_bump AFTER UPDATE ON shows FOR EACH ROW
      WHEN (cards_changed(to_jsonb(OLD), to_jsonb(NEW), ARRAY['updated_at', 'cut'])) EXECUTE FUNCTION cards_season_row();
  END IF;
END
$$;
