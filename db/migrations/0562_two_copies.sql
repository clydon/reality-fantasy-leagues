-- How long the copy is of whoever said something at a minute of an episode (note 1208; the rule: src/lib/game/two-copies.ts; what a phone says: src/lib/server/whose-copy.ts). A stream with no ads
-- at 40:00 is a recording's 54:00, so what's kept at a minute of one person's clock can't be opened by that minute of another's. Beside each such minute:
--
-- copy_ms    how long theirs is, in ms: the airing's own length where they've said it has the ads
-- aired_ms   watching the airing itself: how long it had been on, in ms. Their own clock isn't that (it stands still in the ad breaks)
--
-- Neither: not known. It's so for everything kept before today, which opens exactly as it does now, and for whoever hasn't said. No minute anybody's kept is changed, nothing that's scored reads
-- these, and the release before this one never does. Safe to run twice.
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS copy_ms INTEGER, ADD COLUMN IF NOT EXISTS aired_ms INTEGER;
ALTER TABLE live_result_taps ADD COLUMN IF NOT EXISTS copy_ms INTEGER, ADD COLUMN IF NOT EXISTS aired_ms INTEGER;
ALTER TABLE show_calls ADD COLUMN IF NOT EXISTS copy_ms INTEGER, ADD COLUMN IF NOT EXISTS aired_ms INTEGER;
ALTER TABLE show_call_said ADD COLUMN IF NOT EXISTS copy_ms INTEGER, ADD COLUMN IF NOT EXISTS aired_ms INTEGER;
ALTER TABLE night_poll_answers ADD COLUMN IF NOT EXISTS copy_ms INTEGER, ADD COLUMN IF NOT EXISTS aired_ms INTEGER;
ALTER TABLE sip_taps ADD COLUMN IF NOT EXISTS copy_ms INTEGER, ADD COLUMN IF NOT EXISTS aired_ms INTEGER;
ALTER TABLE watch_sessions ADD COLUMN IF NOT EXISTS copy_ms INTEGER, ADD COLUMN IF NOT EXISTS aired_ms INTEGER;
