-- Points on the mid-game calls (docs/design-round/calls-points.md; src/lib/sports/call-points.ts): what someone put on their answer.
--   bet   points, out of 200 a game: 0 answers for the count alone, null where there were no points (turned off, or before there were any)
-- Nobody's bank is kept: it's 200 and every settled bet since, worked out from these. The code before it never reads or writes it.
-- Safe to run twice.
ALTER TABLE midgame_call_answers ADD COLUMN IF NOT EXISTS bet integer CHECK (bet >= 0);
