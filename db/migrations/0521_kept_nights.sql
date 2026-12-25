-- A party's night, kept (docs/PLAN-guests.md, "A night kept"; src/lib/server/nights.ts): one row a person a room, seen by them alone and counted by nothing.
--
--   letters, started   which room: its four letters are given out again another week, so with when its game was started, by the room's own clock
--   night              what their phone said of it (src/lib/party.ts Night), gone through as it came: the two teams, the score, who won, everybody's points
--   over               the game was over, or they'd left before it was: that one's written again if they come back and it ends
--   writes             how many times it's been written: a late answer can change the table for a few minutes
--   out_at             taken out by them: the night itself goes, and what's left says not to write it again
--
-- It only adds: the release before this one never reads it. Safe to run twice.
CREATE TABLE IF NOT EXISTS kept_nights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  letters TEXT NOT NULL CHECK (letters ~ '^[A-Z]{4}$'),
  started TIMESTAMPTZ NOT NULL,
  night JSONB CHECK (night IS NULL OR length(night::text) <= 32000),
  over BOOLEAN NOT NULL,
  writes INT NOT NULL DEFAULT 1,
  kept_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  out_at TIMESTAMPTZ,
  UNIQUE (user_id, letters, started)
);
CREATE INDEX IF NOT EXISTS kept_nights_yours ON kept_nights (user_id, started DESC);
