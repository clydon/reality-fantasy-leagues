-- How many comments Reddit had on an episode's night, and one of them, for its watch along's tile (docs/PLAN-lobbies.md; src/lib/server/lobby-nights.ts).
--
-- comments     how many there were, for good: it isn't anybody's words. Null: we've looked, and know of none
-- line         one from its first two minutes that gives nothing away: { id, at (ms into the episode), text }. Kept as long as Reddit's comments are here and no longer: two days from line_at
-- looked_at    when it was last looked for: once in two days, and only once somebody's opened the episode's lobbies
CREATE TABLE IF NOT EXISTS lobby_nights (
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL,
  comments INTEGER CHECK (comments > 0),
  line JSONB,
  line_at TIMESTAMPTZ,
  looked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, episode)
);
