-- Public lobbies (docs/PLAN-lobbies.md; src/lib/server/lobbies.ts): a game or a watch along of one episode that anybody can walk into, with no account.
--
-- They aren't leagues. A lobby's points are worked out from the season's own results as it's looked at (src/lib/server/lobby-board.ts), and nothing of the season is copied into it: so results that come in
-- or change reach every lobby with nothing written, none of what walks `leagues` (Home, the desk, the season's sync, pushes, what our bot looks into) can come across one, and one weighs a row or two.
--
-- lobbies       one for a season, an episode and a kind, and the next (n) as it fills. Made as the first person comes, never before. No row of `watch` fills: seats is null
-- bots          the bots' picks, made with the lobby and never after: [{ name, picks }]. One steps out for each person who's in it (lib/game/lobby-kinds.ts botsWith), with nothing written
-- shut_at       it was made before its episode aired: its picks close then, and nobody new's put in it. Null: the episode had aired, and everybody watches when they like
CREATE TABLE IF NOT EXISTS lobbies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL CHECK (episode > 0),
  kind TEXT NOT NULL CHECK (length(kind) <= 24),
  n INTEGER NOT NULL CHECK (n > 0),
  seats INTEGER CHECK (seats > 0),
  bots JSONB NOT NULL DEFAULT '[]'::jsonb,
  shut_at TIMESTAMPTZ,
  made_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (season_id, episode, kind, n)
);

-- lobby_seats   somebody in one. One seat a person for a season, an episode and a kind, however often they tap
-- name, colour, face   as everybody else there knows them: the name we deal ("Quick Rose"), its color, and a drawing's own code. Never what they typed, nor a photo
-- picks         { people: [season_cast ids] } or { answers: { question: choice } }; null, not yet
-- was           how far they were as they came (show_follows.seen_through), so whoever had seen the episode already is known, and nobody's told
-- here_at       a watch along's: when their phone last said it's open (POST /api/lobbies/<id> { do: "here" })
-- locked_at     they've started watching: their picks are as they are.  done_at: they've finished it, and how everybody did is theirs to see
CREATE TABLE IF NOT EXISTS lobby_seats (
  lobby_id UUID NOT NULL REFERENCES lobbies(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL CHECK (length(name) <= 40),
  colour TEXT NOT NULL CHECK (colour ~ '^#[0-9a-f]{6}$'),
  face TEXT NOT NULL CHECK (length(face) <= 80),
  picks JSONB,
  was INTEGER NOT NULL DEFAULT 0,
  came_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  here_at TIMESTAMPTZ,
  locked_at TIMESTAMPTZ,
  done_at TIMESTAMPTZ,
  PRIMARY KEY (lobby_id, user_id),
  UNIQUE (user_id, season_id, episode, kind)
);

-- lobby_asks    "What happens next?" as an episode's lobbies ask it: written as the first of them opens, so the record being put right since moves nobody's questions
CREATE TABLE IF NOT EXISTS lobby_asks (
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL,
  questions JSONB NOT NULL,
  made_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, episode)
);

-- An account made by walking into one ("lobby"), for the admins to be told of apart from everybody else's (0541). It only adds: the release before this one reads it as a way it doesn't know the words for.
ALTER TABLE new_accounts DROP CONSTRAINT IF EXISTS new_accounts_way_check;
ALTER TABLE new_accounts ADD CONSTRAINT new_accounts_way_check CHECK (way IN ('password', 'google', 'letters', 'party', 'lobby'));
