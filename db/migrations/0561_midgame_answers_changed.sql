-- What somebody had said to a game's call before they changed it (src/lib/server/sports/midgame.ts): an answer's theirs to change for its whole minute, a chip at a time (the user, 2026-12-31), and
-- the snap that shuts it is known half a minute after it's run, so the one that counts is the last from before it. A list of [answer, bet, moment in ms], the first first; null where it was never
-- changed. Safe to run twice.
ALTER TABLE midgame_call_answers ADD COLUMN IF NOT EXISTS was jsonb;
