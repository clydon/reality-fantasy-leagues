-- "Will we see it?" on every show (docs/PLAN-story-games.md, "On every show"; BACKLOG 1093; the user, 2026-12-26). Its questions grow out of the season's own record as far as the episode before
-- (src/lib/server/story-notes.ts), and most of them are answered by the results of the one they're about (story-record.ts).
--
-- Additive: three columns on story_questions, one on story_sets, and two more ways one was settled.
--
--   about        what it's about, where our own results can say: {"m": a moment's id in them, or "out"; "who": whose, by their name in the cast, or left out for anybody}. Null: it takes reading
--   grew_from    the line of our own record it grew from, as it's written there; null for one off a list. From an episode before this one's, so whoever may read the question has seen it
--   grew_in      the episode that line's from
--   recorded_at  when our bot was last asked an episode's open ones over our own write-up and results of it (once is enough: they say no more the second time)
--   settled_by   results: our results answered it, and it changes with them. record: read out of our own write-up and results
ALTER TABLE story_questions ADD COLUMN IF NOT EXISTS about JSONB;
ALTER TABLE story_questions ADD COLUMN IF NOT EXISTS grew_from TEXT CHECK (char_length(grew_from) <= 600);
ALTER TABLE story_questions ADD COLUMN IF NOT EXISTS grew_in INTEGER;
ALTER TABLE story_sets ADD COLUMN IF NOT EXISTS recorded_at TIMESTAMPTZ;
ALTER TABLE story_questions DROP CONSTRAINT IF EXISTS story_questions_settled_by_check;
ALTER TABLE story_questions ADD CONSTRAINT story_questions_settled_by_check CHECK (settled_by IN ('gpt', 'people', 'hand', 'results', 'record'));
