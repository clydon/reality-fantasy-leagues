-- A guess put in for somebody who left an episode's questions (game-spec extras.forgot, src/lib/server/guesses.ts): kept as their answer, marked, so the
-- page says it's a guess and nothing counts it as something they did. Theirs replaces it while the question's still open to them. Only in games started
-- with it: every answer there is stays false. Additive: the release before this one reads none of it.
ALTER TABLE game_answers ADD COLUMN IF NOT EXISTS guessed BOOLEAN NOT NULL DEFAULT false;
