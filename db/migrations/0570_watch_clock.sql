-- The watch along's clock, as the television's runs (docs/design-round/watch-along-one-spec.md, "The clock"; the rules: src/lib/game/tv-clock.ts). Somebody whose ads can't be skipped has a number on their
-- screen that stops for them, so their clock here runs a little slow; and somebody who skips theirs is further on than they've said.
--
-- watch_sessions.pace    how fast a clock runs: a second of the night is this much of theirs (1: as it always was, and what a planned night's always is)
-- late_ms                beside each minute somebody's kept (0562's copy_ms and aired_ms): how much further on than that they could have been, in ms. It comes out for anybody else that much later.
--                        Null: none, as for everything kept before today
--
-- No minute anybody's kept is changed, and nothing that's scored reads these. The release before this one never does. Safe to run twice.
ALTER TABLE watch_sessions ADD COLUMN IF NOT EXISTS pace REAL NOT NULL DEFAULT 1;
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS late_ms INTEGER;
ALTER TABLE live_result_taps ADD COLUMN IF NOT EXISTS late_ms INTEGER;
ALTER TABLE show_calls ADD COLUMN IF NOT EXISTS late_ms INTEGER;
ALTER TABLE show_call_said ADD COLUMN IF NOT EXISTS late_ms INTEGER;
ALTER TABLE night_poll_answers ADD COLUMN IF NOT EXISTS late_ms INTEGER;
ALTER TABLE sip_taps ADD COLUMN IF NOT EXISTS late_ms INTEGER;
