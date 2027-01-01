-- Somebody's face on a line of a watch along's talk that came from outside (docs/design-round/watch-along-one-spec.md, "Reddit"; src/lib/server/talk-faces.ts): "I saw that too". A tap puts
-- it there and a tap takes it off; the couch they're watching with sees it on the same line, once that line has come on their own clock. It isn't a vote, and nothing anywhere counts it.
--
-- what        the line: "reddit:<the comment's id>" today; whatever else people outside say has its own word before the colon
-- season_id   and episode for a show's, or league and event for a game's: which talk it's in, never both
--
-- It only adds, and the release before this one never reads it. Gone with the person, the couch or the season. Safe to run twice.
CREATE TABLE IF NOT EXISTS talk_faces (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  couch_id UUID NOT NULL REFERENCES couches(id) ON DELETE CASCADE,
  what TEXT NOT NULL CHECK (what ~ '^[a-z]{2,12}:[A-Za-z0-9_-]{1,40}$'),
  season_id UUID REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER CHECK (episode > 0),
  league TEXT,
  event TEXT,
  put_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, couch_id, what),
  CHECK ((season_id IS NOT NULL AND episode IS NOT NULL AND league IS NULL AND event IS NULL) OR (season_id IS NULL AND episode IS NULL AND league IS NOT NULL AND event IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS talk_faces_show ON talk_faces (couch_id, season_id, episode) WHERE season_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS talk_faces_game ON talk_faces (couch_id, league, event) WHERE league IS NOT NULL;
