-- A note left for a friend at an episode they haven't reached (docs/PLAN-hub.md, slice 5; src/lib/server/episode-notes.ts): `text` is theirs to
-- read once their mark on that season is at `episode`, and nobody else's ever, but its writer's.
--
-- A table of its own, not two columns on chat_messages: about 25 queries read that one (the chat and its earlier pages, the unread counts, the feed,
-- pushes, the couch's points, a game's end), and each of them, or the next one written, could have handed a note on. None of them reads this. Only
-- episode-notes.ts may (tests/episode-notes.test.js looks for any other reader).
--
-- `opened_at`: when it was first shown to whoever it's for. A note goes with its couch, its season, and either person's account.
--
-- Safe to run twice; the release before it reads none of it.
CREATE TABLE IF NOT EXISTS episode_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couch_id uuid NOT NULL REFERENCES couches(id) ON DELETE CASCADE,
  season_id uuid NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  from_user text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  to_user text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  episode int NOT NULL CHECK (episode >= 1),
  text text NOT NULL CHECK (length(text) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  opened_at timestamptz,
  CHECK (from_user <> to_user)
);
-- One waiting at an episode: another left there takes its place.
CREATE UNIQUE INDEX IF NOT EXISTS episode_notes_waiting ON episode_notes (couch_id, season_id, from_user, to_user, episode) WHERE opened_at IS NULL;
CREATE INDEX IF NOT EXISTS episode_notes_to ON episode_notes (to_user, couch_id);
CREATE INDEX IF NOT EXISTS episode_notes_from ON episode_notes (from_user, couch_id);
