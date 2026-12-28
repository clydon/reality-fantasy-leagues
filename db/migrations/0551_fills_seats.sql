-- "Let my picks fill seats in public games" (Settings; src/lib/server/fills-seats.ts; docs/PLAN-lobbies.md, "Later: seats with real picks in them"): on for everybody till they say otherwise. Off, and what
-- they pick is in no seat but their own, and a football room keeps nothing of how they played (rooms/src/night.ts).
--
-- Backed up with user_settings: it's the person's own choice, and a restore that lost it would use what they'd said not to.
--
-- It only adds, and the release before this one never reads it. Safe to run twice.
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS fills_seats BOOLEAN NOT NULL DEFAULT true;
