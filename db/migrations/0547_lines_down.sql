-- A line somebody's taken down in a watch along (docs/PLAN-lobbies.md, "What's said in one"; src/lib/server/lines-down.ts): gone from their phone as they tap, and off everybody's feed for good.
--
-- source       reddit: a comment, by Reddit's id for it. (A line typed here on the night has one of ours, when there are any a stranger can read.)
-- said         what it said, for the desk: Reddit's copy goes after two days. Null: we hadn't kept it
-- everybody    off everybody's feed. False: past what one person may take off an episode, or it's been put back once, so it's only hidden from whoever tapped
-- back_at      a site admin's put it back. It stands from there on, whoever takes it down next
--
-- It only adds. Safe to run twice.
CREATE TABLE IF NOT EXISTS lines_down (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL CHECK (source IN ('reddit', 'said')),
  line TEXT NOT NULL CHECK (length(line) <= 40),
  season_id UUID REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER,
  said TEXT CHECK (length(said) <= 600),
  by_user TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  everybody BOOLEAN NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  back_at TIMESTAMPTZ,
  back_by TEXT REFERENCES "user"(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS lines_down_once ON lines_down (by_user, source, line);
CREATE INDEX IF NOT EXISTS lines_down_standing ON lines_down (source, line) WHERE everybody AND back_at IS NULL;
