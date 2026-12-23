-- The person in front of a show's name on Channels (docs/PLAN-hub.md, slice 6): cut out of the show's header picture on our own machine
-- (scripts/show-cuts.js), never by the server.
--
-- show_cuts: the two pictures, each as big as the header's and clear where it has nothing: `near`, the person alone; `far`, what's behind them
-- filled in, so the two can move apart with no double. Not in shows: every read of a show's row would carry them.
--
-- shows.cut: what the page needs to place them. { of: the header picture they were cut from (another since: they're not used), v: their version,
-- x and top: where the head is, as shares of the picture, crowd: a crowd has no one to stand forward, cover: how much of the name they'd hide,
-- off: the desk's switch, the name in front again }.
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
