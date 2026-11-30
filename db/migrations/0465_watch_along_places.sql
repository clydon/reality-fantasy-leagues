-- Watch along, late or after (BACKLOG 306, slice 2; docs/design-round/watch-along-late-journey.md):
-- 1. Where you left a game's watch along, with your account (src/lib/server/sports/places.ts): your place (when you left, your
--    moment then, its words, live or your own clock, running or not) and your clock on the game, so another phone or a tablet
--    knows "You're at the half" and asks Welcome back. One row a game; kept 3 days (a pruned table, a few rows a person).
-- 2. A couch line keeps the game moment it was said at (league-chat.ts postRoom): someone behind live says it at their moment, and
--    everyone's replay places it there rather than at the time it was sent. Nullable, filled only for lines said behind live.
CREATE TABLE IF NOT EXISTS sports_places (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  game_id text NOT NULL,
  league text NOT NULL,
  place jsonb NOT NULL,
  clock jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, game_id)
);
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS sports_moment bigint;
