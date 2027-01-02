-- How much of the show itself somebody can have seen at the most, beside each minute they've kept (0562's copy_ms and aired_ms, 0590's late_ms; src/lib/game/tv-clock.ts shownBy), in ms. Somebody who skips the
-- ads in a recording can be anywhere in the breaks, but they've never seen more of the show than they've been watching for. So to a friend with no ads, what they say comes at about its minute, whether
-- they've told us of each break or not. Null: not known, as for everything kept before today.
--
-- No minute anybody's kept is changed, and nothing that's scored reads it. The release before this one never does. Safe to run twice.
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS show_ms INTEGER;
ALTER TABLE live_result_taps ADD COLUMN IF NOT EXISTS show_ms INTEGER;
ALTER TABLE show_calls ADD COLUMN IF NOT EXISTS show_ms INTEGER;
ALTER TABLE show_call_said ADD COLUMN IF NOT EXISTS show_ms INTEGER;
ALTER TABLE night_poll_answers ADD COLUMN IF NOT EXISTS show_ms INTEGER;
ALTER TABLE watch_sessions ADD COLUMN IF NOT EXISTS show_ms INTEGER;
