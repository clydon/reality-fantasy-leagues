-- Names hidden in Reddit's comments (the user, 2026-12-20: "a setting to blur player names and tap to reveal"): true covers every
-- mention of a cast member or a game's player in the watch along's Reddit comments, a tap showing each; false (the default) as written.
-- Set from Settings › Watch along.
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS reddit_names_hidden boolean NOT NULL DEFAULT false;
