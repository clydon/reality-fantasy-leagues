-- The couch's word on a season game's own question (docs/PLAN-create-a-game.md B0, decision 4: "who settles it: research, the box
-- score, or the couch"; src/lib/game/couch-word.js): what the couch says happened is this game's own (research never asks it, no
-- other couch sees it). The same rule as the couch's own moments (couch_answers, 0114; the user, 2026-12-07: one rule): whoever
-- runs the game settles it alone; otherwise the answer two or more of them give stands; one answer waits for a second.
--
-- One row a person for each thing said (their latest word: saying it again replaces it), per game, question and episode (0 for a
-- question asked once), as game_answers'. Kept out of the league's state, as bot_calls are (0206): every route returns the state
-- wholesale, and the server reads these rows into the grade's facts (couch-words.ts couchWordsFor) as far as each viewer has seen.
--
--   question  the question's id in the game's spec (settle { by: 'couch' })
--   said_by   the account that said it (as couch_answers' user_id)
--   answer    as the question takes it: 'yes' / 'no', an option, a castaway id, or a number (an over/under's count)
--
-- Additive: a table of its own, read a game at a time (the primary key's league_id leads).
CREATE TABLE IF NOT EXISTS couch_words (
  league_id UUID NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  question TEXT NOT NULL CHECK (question ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$'),
  episode INTEGER NOT NULL CHECK (episode >= 0),
  said_by TEXT NOT NULL CHECK (char_length(said_by) BETWEEN 1 AND 100),
  answer JSONB NOT NULL CHECK (octet_length(answer::text) <= 500),
  said_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, question, episode, said_by)
);
