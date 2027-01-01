-- An emoji tapped in the watch along of a public lobby (docs/PLAN-lobbies.md, "What's said in one"; src/lib/server/lobby-cheers.ts): nobody types in one of an episode that's aired, and a
-- tap says it. It's kept at its moment of the airing, and whoever watches after gets it there: how many, and never whose.
--
-- at_ms   how far into the airing it was tapped, ads and all
-- emoji   one of the lobby's own (src/lib/game/lobby-cheers.ts), and nothing else gets in
--
-- It only adds, and the release before this one never reads it. Gone with the person or the season. Safe to run twice.
CREATE TABLE IF NOT EXISTS lobby_cheers (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL CHECK (episode > 0),
  at_ms INTEGER NOT NULL CHECK (at_ms BETWEEN 0 AND 21600000),
  emoji TEXT NOT NULL CHECK (length(emoji) <= 8),
  said_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, season_id, episode, at_ms)
);
CREATE INDEX IF NOT EXISTS lobby_cheers_episode ON lobby_cheers (season_id, episode, at_ms);
