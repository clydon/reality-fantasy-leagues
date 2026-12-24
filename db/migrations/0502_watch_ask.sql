-- "What do you watch?", asked once (docs/design-round/home-below.md; the user, 2026-12-23: "how do we discover what other people are watching?").
-- Somebody whose friends share nothing new to them asks; each friend's own Home puts the question to them one time, whatever they answer.
--
--   watch_ask_by, watch_ask_at   who asked first, and when (never asked again once there's a time)
--   watch_ask_done_at            when they answered it: picked their shows, or said not now
--
-- Behind one switch, off until the desk turns it on (app_settings 'watch_ask'). Who's been asked is nobody else's to know. Safe to run twice; the
-- release before it reads none of it.
ALTER TABLE user_settings
  ADD COLUMN IF NOT EXISTS watch_ask_by text REFERENCES "user"(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS watch_ask_at timestamptz,
  ADD COLUMN IF NOT EXISTS watch_ask_done_at timestamptz;
