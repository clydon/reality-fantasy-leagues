-- What people on a couch ask each other while they watch a game (docs/design-round/football-questions-spec.md, section 4; src/lib/server/sports/midgame.ts): one a row, waiting its turn till a break's
-- question is made of it, and then that question's (call_id). Who's next and whose a question was are worked out from these (src/lib/sports/ask-couch.ts), never kept, and nobody's told of one from
-- further on in the game than they are. Nothing else reads it: not the couch's feed, the bell, a push or couch points.
--   kind, man  what's asked, as the sport has it ("football-line"), and whoever it's about by ESPN's number
--   moment     where in the game they were as they asked: it's in for the breaks after that, for whoever's there
--   gone_at    taken back, or changed for another
-- One waiting a person a game. Safe to run twice: everything is IF NOT EXISTS.
CREATE TABLE IF NOT EXISTS midgame_asks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couch_id uuid NOT NULL REFERENCES couches(id) ON DELETE CASCADE,
  league text NOT NULL,
  event_id text NOT NULL,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (length(kind) <= 40),
  man text CHECK (length(man) <= 12),
  moment timestamptz NOT NULL,
  asked_at timestamptz NOT NULL DEFAULT now(),
  call_id uuid REFERENCES midgame_calls(id) ON DELETE CASCADE,
  gone_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS midgame_asks_one ON midgame_asks (couch_id, event_id, user_id) WHERE call_id IS NULL AND gone_at IS NULL;
CREATE INDEX IF NOT EXISTS midgame_asks_game ON midgame_asks (couch_id, league, event_id);
