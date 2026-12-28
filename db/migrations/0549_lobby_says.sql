-- What somebody in a lobby says they saw (docs/PLAN-lobbies.md, "What happens next?" on every show; src/lib/server/show-lobbies.ts): an answer to one of an episode's questions (lobby_asks) that our results
-- don't have, as they finish it. Three people the same and it's settled for every lobby on the episode.
--
-- says      a choice's key, "0" for nobody, or "unsure"
-- counts    toward the three: the first from a connection on an episode. The connection itself isn't written down
CREATE TABLE IF NOT EXISTS lobby_says (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL,
  question TEXT NOT NULL CHECK (length(question) <= 8),
  says TEXT NOT NULL CHECK (length(says) <= 60),
  counts BOOLEAN NOT NULL DEFAULT true,
  said_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, season_id, episode, question)
);
CREATE INDEX IF NOT EXISTS lobby_says_episode ON lobby_says (season_id, episode);
