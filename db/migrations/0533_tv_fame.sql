-- How well known the week's TV is (src/lib/server/tv-fame.ts; src/lib/game/tv-picks.ts; the user, 2026-12-26: "too much junk in the tv guide. We should prioritize competition, reality tv, award
-- shows, and trending shows"), and what's trending, read from TMDB by the daily listings job. Made again whenever it's lost.
--
-- Additive: a table of its own.
--
--   tmdb_id     the show on TMDB; null: looked for, and it isn't there
--   popularity  how much it's looked up now; votes: how many have ever rated it; genres: TMDB's own numbers for what it is
--   trend       its place among the week's most watched; null: it isn't among them
--   about       its listing (name, type, network...), for one that's trending: it may have nothing new on this week
--   aired       when its latest episode came out
CREATE TABLE IF NOT EXISTS tv_fame (
  tvmaze_id INTEGER PRIMARY KEY,
  tmdb_id INTEGER,
  popularity REAL NOT NULL DEFAULT 0,
  votes INTEGER NOT NULL DEFAULT 0,
  genres INTEGER[] NOT NULL DEFAULT '{}',
  trend INTEGER,
  about JSONB,
  aired DATE,
  looked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tv_fame_tmdb ON tv_fame (tmdb_id);
CREATE INDEX IF NOT EXISTS tv_fame_trend ON tv_fame (trend) WHERE trend IS NOT NULL;
