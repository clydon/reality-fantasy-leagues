-- The letters on a couch's own watch along (docs/design-round/one-room-shape.md, step 3; src/lib/server/letters.ts): four of them let somebody who isn't
-- on the couch into its watch along of one game, while it's on, and into nothing else of the couch's.
--
-- watch_letters   which letters are a game's, on a couch. One set at a time (ended_at null), and new ones once somebody's been taken out. open: the switch.
--                 Old ones are kept, so an old message says it's over and never leads to somebody else's. game: its words and its two sides, for the door.
-- watch_guests    who came by them. id: what their phone says in place of the couch, which it's never told. came_at: what they may read starts there.
--                 lines: what somebody taken out had said, for the Undo; gone within the day.
--
-- It only adds: the release before this one never reads it. Safe to run twice.
CREATE TABLE IF NOT EXISTS watch_letters (
  letters TEXT NOT NULL CHECK (letters ~ '^[A-Z]{4}$'),
  couch_id UUID NOT NULL REFERENCES couches(id) ON DELETE CASCADE,
  league TEXT NOT NULL,
  event_id TEXT NOT NULL,
  game JSONB NOT NULL,
  made_by TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  made_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  open BOOLEAN NOT NULL DEFAULT true,
  ended_at TIMESTAMPTZ,
  PRIMARY KEY (letters, made_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS watch_letters_one ON watch_letters (letters) WHERE ended_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS watch_letters_night ON watch_letters (couch_id, event_id) WHERE ended_at IS NULL;

CREATE TABLE IF NOT EXISTS watch_guests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couch_id UUID NOT NULL REFERENCES couches(id) ON DELETE CASCADE,
  league TEXT NOT NULL,
  event_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  letters TEXT NOT NULL,
  sent_by TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  pick TEXT,
  came_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  out_at TIMESTAMPTZ,
  out_why TEXT CHECK (out_why IN ('left', 'taken', 'gone')),
  lines JSONB,
  UNIQUE (couch_id, event_id, user_id)
);
CREATE INDEX IF NOT EXISTS watch_guests_user ON watch_guests (user_id, came_at DESC);
