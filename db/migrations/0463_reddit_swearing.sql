-- Swearing in Reddit's comments (docs/PLAN-live-view.md; BACKLOG 277: masked, on by default): false (the default) masks it ("f•••") in
-- the live view's line and room; true shows the comments as written. Set from the room's Reddit layer ("Swearing hidden · Show it").
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS reddit_swearing boolean NOT NULL DEFAULT false;
