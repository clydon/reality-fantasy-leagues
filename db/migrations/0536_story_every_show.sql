-- "What happens next?" on every show (docs/PLAN-story-games.md, "On every show"; BACKLOG 1093; the user, 2026-12-26). An episode's questions aren't yes and no alone any more, nor about somebody we chose: each
-- has its own choices, everybody it could be among them, and its own worth. They come round by the show's rules and the episode's number, from the season's own record as far as the episode before
-- (src/lib/game/story-shapes.ts, src/lib/server/story-past.ts), and most are answered by the results of the one they're about (story-record.ts).
--
-- Additive: four columns on story_questions, and the checks on an answer let go of yes and no alone. One asked before this has no shape, and plays out as it was asked.
--
--   shape        team, sort (one of two kinds), who (of everybody still in), few (of those left hanging), many (how many leave, or get votes), any (yes or no)
--   options      what there is to pick from: [{"key", "label", "who": [names in the cast], "team", "cast": their row, "n": [from, to]}]; null: yes and no
--   about        what our own results settle it by: {"m": a moment's id in them, or "out"}. Null: for people or ChatGPT to say
--   points       what a right one's worth: the more there is to pick from, the more
--   answer       (as ever yes or no; and now) the keys of the choices that were right with a + between, or 0: nobody. story_says.says and story_asks.answer are kept the same way
--   settled_by   results: our results answered it, and it changes with them
ALTER TABLE story_questions ADD COLUMN IF NOT EXISTS shape TEXT CHECK (shape IN ('team', 'sort', 'who', 'few', 'many', 'any'));
ALTER TABLE story_questions ADD COLUMN IF NOT EXISTS options JSONB;
ALTER TABLE story_questions ADD COLUMN IF NOT EXISTS about JSONB;
ALTER TABLE story_questions ADD COLUMN IF NOT EXISTS points INTEGER NOT NULL DEFAULT 1 CHECK (points BETWEEN 1 AND 20);
ALTER TABLE story_questions DROP CONSTRAINT IF EXISTS story_questions_answer_check;
ALTER TABLE story_questions ADD CONSTRAINT story_questions_answer_check CHECK (char_length(answer) BETWEEN 1 AND 2000);
ALTER TABLE story_says DROP CONSTRAINT IF EXISTS story_says_says_check;
ALTER TABLE story_says ADD CONSTRAINT story_says_says_check CHECK (char_length(says) BETWEEN 1 AND 2000);
ALTER TABLE story_asks DROP CONSTRAINT IF EXISTS story_asks_answer_check;
ALTER TABLE story_asks ADD CONSTRAINT story_asks_answer_check CHECK (char_length(answer) BETWEEN 1 AND 2000);
ALTER TABLE story_questions DROP CONSTRAINT IF EXISTS story_questions_settled_by_check;
ALTER TABLE story_questions ADD CONSTRAINT story_questions_settled_by_check CHECK (settled_by IN ('gpt', 'people', 'hand', 'results'));
