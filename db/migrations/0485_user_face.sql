-- Everyone gets a face (BACKLOG 600; the user, 2026-12-20: "start assigning users random avatars (and allow them to upload their own
-- or pick from the bunch as long as no one else on the couch has the same)"). The face someone chose, as src/lib/faces.ts keeps it:
-- null for the face their id makes (everyone's, by default: no backfill), 'initial' for their initial on their colour, or
-- 'openPeeps:<seed>' for one of the bunch. Only the choice is kept; the face is drawn in the browser.
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS face TEXT;
