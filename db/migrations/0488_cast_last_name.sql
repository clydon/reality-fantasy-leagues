-- A sport's player's last name as their roster gives it (lane 6 part 53; the main session, 2026-12-21): the app read a surname as
-- everything after the first word, so a two-word first name leaked in ("J. Michael Sturdivant" showed "Michael Sturdivant", "Yanic
-- Konan Niederhauser" "Konan Niederhauser"). From the roster (sports/cast.ts: ESPN's `lastName`), refreshed with it, so a season read
-- before heals at its next roster read; null for a show's people, a team's defense and a provider with none. Read per request onto a
-- game's state (cast-props.ts `castLast`), never copied into it. Safe to run twice.
ALTER TABLE season_cast ADD COLUMN IF NOT EXISTS last_name text CHECK (last_name IS NULL OR length(last_name) <= 60);
