-- What keeps a public lobby from being spoiled (docs/PLAN-lobbies.md, "What somebody could do to spoil it"; src/lib/server/show-lobbies.ts), after somebody was asked to try. It only adds. Safe to run twice.
--
-- lobby_out       somebody a private lobby's host has taken out: they don't come back by any letters, and from the first of them on its letters are the host's alone to see (the other of the two who'd been
--                 at it read them out: 2026-12-28)
CREATE TABLE IF NOT EXISTS lobby_out (
  lobby_id UUID NOT NULL REFERENCES lobbies(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (lobby_id, user_id)
);

-- lobby_started   the picks somebody had as they started an episode, where they've left the lobby they made them in: they're theirs for that game on that episode wherever they come back in, and nobody watches
--                 it, leaves, and picks again. (While they're still in one, its seat says so.) picks null: they'd made none
CREATE TABLE IF NOT EXISTS lobby_started (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL,
  kind TEXT NOT NULL,
  picks JSONB,
  locked_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (user_id, season_id, episode, kind)
);

-- lobby_settled   what the people who watched have settled of an episode's questions (lobby_asks), once enough of them said the same: it's kept here, so it stands when one of them takes their account away.
--                 comes: the right choices' keys, [] for nobody
CREATE TABLE IF NOT EXISTS lobby_settled (
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL,
  question TEXT NOT NULL CHECK (length(question) <= 8),
  comes JSONB NOT NULL,
  settled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, episode, question)
);
