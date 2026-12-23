-- Where somebody has been on the site (docs/RELEASE-ARRIVALS.md; the user, 2026-12-23: "see there timeline of what they've been doing"):
-- one row as they go somewhere different, read by site admins alone (src/lib/server/desk-visits.ts) and written by src/lib/server/visits.ts, a
-- few at a time and after the answers.
--
--   at, until   when they came to it, and when they were last known to be on it
--   device      "Android phone · Chrome", from the browser's own words (phones.ts deviceName)
--   step        the place, by its kind and ids alone ("/show/<season>/cast": src/lib/visits.ts placeOf), never an address as it was: a
--               search, an invite's code and a password link aren't in it. Or "move:<game>": a pick, a lineup or a draft pick saved in that
--               game (the game keeps no time for those itself), never which kind or what it was.
--
-- Kept 30 days (the daily listings job clears it). Never backed up. Safe to run twice; the release before it reads none of it.
CREATE TABLE IF NOT EXISTS user_steps (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  at timestamptz NOT NULL,
  until timestamptz NOT NULL,
  device text CHECK (length(device) <= 60),
  step text NOT NULL CHECK (length(step) <= 160),
  PRIMARY KEY (user_id, at)
);
