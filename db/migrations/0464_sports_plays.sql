-- A team game's plays as a part of the game reads them (docs/PLAN-make-a-game.md step 1: src/lib/sports/final.ts keptPlays, window.ts):
-- each play that adds to someone's line or moves the score, and the first of each unit and period, compact. Kept beside the game's
-- final (sports_events) only for a game a part of the game reads (a league whose spec has a `part` and whose season links it), so
-- a league without one never reads them: 20 to 70 KB a game. Written with the final and its corrections (sports/finals.ts).
CREATE TABLE IF NOT EXISTS sports_plays (
  provider TEXT NOT NULL,
  league TEXT NOT NULL,
  event_id TEXT NOT NULL,
  plays JSONB NOT NULL,
  kept_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, league, event_id)
);
