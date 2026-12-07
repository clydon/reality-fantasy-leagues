-- A season's suggested moments (docs/PLAN-create-a-game.md decision 28, the plan's E5; BACKLOG 432; the user, 2026-12-07): the desk's
-- Setup runs our feasibility ask (the bot, no paid keys) over a list of moments by the show's kind (src/lib/game/suggested-moments.js:
-- someone cries, a blindside...) and keeps the ones research answers reliably here, with the question research will be asked, so
-- Start a game offers them and a tap adds one at once (added-moments.ts addSuggested), where a typed one waits for our AI. One row a
-- season, as season_game_ideas (0437) are; a fresh rating replaces it.
--
--   moments  [{ label, question, why }]: each kept, as the bot rated it
--   error    the last run's failure, said on the desk (null once one works)
--
-- Additive: a table of its own.
CREATE TABLE IF NOT EXISTS season_moment_suggestions (
  season_id UUID PRIMARY KEY REFERENCES show_seasons(id) ON DELETE CASCADE,
  moments JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(moments) = 'array' AND octet_length(moments::text) <= 20000),
  made_by TEXT,
  made_at TIMESTAMPTZ,
  error TEXT CHECK (error IS NULL OR char_length(error) <= 500)
);
