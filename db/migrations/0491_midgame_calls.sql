-- The calls the app asks by itself while a couch watches a game (docs/design-round/midgame-calls.md; src/lib/server/sports/midgame.ts):
-- one a break, made by the first answer to it, never a game of its own. Nobody's made to join or follow anything, and nothing here is
-- read by the couch's feed, the bell, a push, the games lists or couch points: the live view and the game's own screens alone read it.
--   play, at   the play the break came after and its time, so everyone at that break answers the one call (at within 4 minutes of
--              another's is the same break: ESPN writes a touchdown again, with its extra point, under another id)
--   make       what it asks (src/lib/sports/make-game.ts MakeAsk), with how likely each answer was
--   came       what was right once it's known (an answer, or 'off' when it counts for nobody), and the play that settled it (came_at)
-- An answer's `who` is an account's id or a computer player's ("bot:Ada"); `moment`: where in the game they were as they gave it.
-- Safe to run twice: everything is IF NOT EXISTS.
CREATE TABLE IF NOT EXISTS midgame_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couch_id uuid NOT NULL REFERENCES couches(id) ON DELETE CASCADE,
  league text NOT NULL,
  event_id text NOT NULL,
  play text NOT NULL,
  at timestamptz NOT NULL,
  make jsonb NOT NULL,
  came text,
  came_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS midgame_calls_play ON midgame_calls (couch_id, event_id, play);
CREATE INDEX IF NOT EXISTS midgame_calls_game ON midgame_calls (couch_id, league, event_id, at);
CREATE TABLE IF NOT EXISTS midgame_call_answers (
  call_id uuid NOT NULL REFERENCES midgame_calls(id) ON DELETE CASCADE,
  who text NOT NULL,
  user_id text REFERENCES "user"(id) ON DELETE CASCADE,
  answer text NOT NULL CHECK (length(answer) <= 40),
  moment timestamptz,
  answered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (call_id, who)
);
