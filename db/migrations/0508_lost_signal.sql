-- A tap made with no signal (the user, 2026-12-23: "we want their actions to be able to be submitted a little late so brief disconnections like
-- this don't ruin their experience"; docs/PLAN-lost-signal.md). Additive: the release before it reads neither.
--
-- sent_lines: what a phone's own key for a line made, so one sent again because its answer was lost is said once (src/lib/server/
--   said-once.ts). `line` is its id, in whichever table lines are kept. Rows go after two days: nothing waits on a phone longer than one.
-- late_at: an answer to a call that came after it had closed, and counted (src/lib/sports/late.ts): when it came. At most eight a night.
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
