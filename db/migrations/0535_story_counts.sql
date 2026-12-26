-- What people counted by eye on a scripted show (docs/PLAN-story-games.md, "What a story keeps of its people": counted by whoever watches; the user, 2026-12-26). How many times one person saw one
-- character do one thing in one episode: their own tally, theirs to change. Our AI never writes here. src/lib/server/story-counts.ts reads a couch's as the middle of its people's.
--
-- Additive: a table of its own.
--
--   what   the thing counted, by its id in the season's rulebook (watchFor, or one of its moments: formats/story-moments.js watchOf)
--   n      how many; a row at 0 is somebody who took theirs back, and counts as not having counted that
CREATE TABLE IF NOT EXISTS story_counts (
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode_number INTEGER NOT NULL CHECK (episode_number > 0),
  what TEXT NOT NULL CHECK (char_length(what) BETWEEN 1 AND 60),
  cast_id UUID NOT NULL REFERENCES season_cast(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  n INTEGER NOT NULL CHECK (n BETWEEN 0 AND 99),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, episode_number, what, cast_id, user_id)
);
