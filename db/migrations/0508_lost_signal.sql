-- The live site has never had this one: there it simply runs. A database that had it before December 24, 2026, 10 AM (a branch's own, from
-- `lost-signal`) needs this file run once more by hand: it has grown since (game_answers.late_at, far_ms, far_at). Running it twice does no harm.
--
-- A tap made with no signal (the user, 2026-12-23: "we want their actions to be able to be submitted a little late so brief disconnections like
-- this don't ruin their experience"; docs/PLAN-lost-signal.md). Additive: the release before it reads neither.
--
-- sent_lines: what a phone's own key for a line made, so one sent again because its answer was lost is said once (src/lib/server/
--   said-once.ts). `line` is its id, in whichever table lines are kept. Rows go after two days: nothing waits on a phone longer than one.
--   One taken back before it ever got here has a line of all zeros: it's never said, should it still come.
-- late_at: an answer to a call that came after it had closed, and counted (src/lib/sports/late.ts): when it came. At most eight a night.
-- far_ms, far_at: the furthest somebody's clock had got on an episode when a phone of theirs was last heard from, and when that was. Set back, a
--   call that had closed to them stays closed (src/lib/server/watch-sessions.ts).
CREATE TABLE IF NOT EXISTS sent_lines (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  key UUID NOT NULL,
  line UUID NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);
CREATE INDEX IF NOT EXISTS sent_lines_at ON sent_lines (at);

ALTER TABLE midgame_call_answers ADD COLUMN IF NOT EXISTS late_at TIMESTAMPTZ;
ALTER TABLE show_call_answers ADD COLUMN IF NOT EXISTS late_at TIMESTAMPTZ;
ALTER TABLE game_answers ADD COLUMN IF NOT EXISTS late_at TIMESTAMPTZ;

ALTER TABLE watch_session_people ADD COLUMN IF NOT EXISTS far_ms INTEGER;
ALTER TABLE watch_session_people ADD COLUMN IF NOT EXISTS far_at TIMESTAMPTZ;
UPDATE watch_session_people p SET far_ms = s.clock_ms, far_at = s.updated_at FROM watch_sessions s WHERE s.id = p.session_id AND p.far_ms IS NULL;
