-- What a season's calls ask of each episode, written down as it's asked (BACKLOG 1094; docs/PLAN-story-games.md, "What the other guesses go by", A; src/lib/server/asked-calls.ts).
--
-- The show's calls ("Anyone this episode? Played an idol") were drawn from everything in its rules, whenever anybody looked. A season's rules are written by whoever's read the whole of it, so a call could ask
-- about something nobody had met yet. Now an episode's is one of what's come up on the season before it, or is part of every episode; and that depends on results, which can be put right. So it's
-- asked once and kept: the same for everybody, for good.
--
--   moments    what it asks besides who goes home, in order: [{ id, label }], the moment's id as the season's results have it and its words. [] where there was nothing fair to ask
--   episode 0  the season's been gone over: every episode that had been asked about before this was here is written down as it was asked then, so a game that's been played keeps what it has
--
-- Additive for the release before: it never reads this.
CREATE TABLE IF NOT EXISTS season_calls (
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL CHECK (episode >= 0),
  moments JSONB NOT NULL DEFAULT '[]'::jsonb,
  asked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, episode)
);
