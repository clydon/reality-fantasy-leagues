-- What a scripted show's season has to count by eye, once it's settled (docs/PLAN-story-games.md, "What a story keeps of its people"; the user, 2026-12-26: "We need to make sure our prompt get
-- us fun stat ideas"). A row a season, written by src/lib/server/fun-counts.ts: its three, from then on, whatever a later check of its rules says, since people are counting them. Never in the
-- rules themselves: a game's rules, their version and its points have nothing to do with it.
--
--   counts    [{ id, label, kind }], what story_counts.what names (0535). With done_at null they're the season's from before anybody asked for fun ones, held as they are since somebody's
--             counted one, and the bot is still to be asked
--   spares    [{ label, kind }], the rest of the answer that would do as well
--   was       [{ id, label }], what was counted here before and isn't now: what people had counted stays on Characters under its own name
--   tries     how many times our bot's been asked, so one that's away is tried a few times and then left; message: why the last one didn't do
--   done_at   settled: never asked again
--
-- Additive: a table of its own, not columns on show_seasons, for the reason 0494 gives (any change to that row makes every card of the season's games again). The release before never reads it.
CREATE TABLE IF NOT EXISTS story_watch (
  season_id UUID PRIMARY KEY REFERENCES show_seasons(id) ON DELETE CASCADE,
  counts JSONB CHECK (jsonb_typeof(counts) = 'array'),
  spares JSONB NOT NULL DEFAULT '[]'::jsonb,
  was JSONB NOT NULL DEFAULT '[]'::jsonb,
  tries SMALLINT NOT NULL DEFAULT 0,
  tried_at TIMESTAMPTZ,
  message TEXT CHECK (char_length(message) <= 300),
  done_at TIMESTAMPTZ
);
