-- A picture from each episode, where its listing has one (src/lib/server/show-art.ts fillStills: TMDB's, in a size a phone wants; else the TV listing's own small one, add-show.ts).
-- Tonight's season strip shows a story's episode by it, with its title. Never shown before you've seen the episode (season-episodes.ts).
ALTER TABLE season_episodes ADD COLUMN IF NOT EXISTS still_url TEXT;
-- When a season's were last looked for.
ALTER TABLE show_seasons ADD COLUMN IF NOT EXISTS stills_checked_at TIMESTAMPTZ;
