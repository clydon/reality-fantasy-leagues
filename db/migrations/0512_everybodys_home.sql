-- The new Home is everybody's (docs/PLAN-hub.md, "Everybody's Home"; the user, 2026-12-24: "The pages look much better, I approve"), and friends can
-- ask each other what they watch.
--
-- user_settings.hub: null, or no row, is the new Home now, as 'channels' is (src/lib/hub/whose.ts); 'today' is somebody who has put the older one back
-- in Settings. This only lets that word in: nobody's is changed. The release before it takes any word but 'channels' for the older Home, so there
-- everybody has the Home they had.
--
-- app_settings 'watch_ask': "What do you watch?", asked once (0502), on, unless somebody has turned it off by hand on the desk.
--
-- Safe to run twice.
ALTER TABLE user_settings DROP CONSTRAINT IF EXISTS user_settings_hub_check;
ALTER TABLE user_settings ADD CONSTRAINT user_settings_hub_check CHECK (hub IN ('channels', 'today'));

INSERT INTO app_settings (key, value, updated_at) VALUES ('watch_ask', 'true'::jsonb, now()) ON CONFLICT (key) DO NOTHING;
