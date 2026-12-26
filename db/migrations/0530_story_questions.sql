-- "Will we see it?" (docs/PLAN-story-games.md; the user, 2026-12-26): a few yes or no's about each episode of a show that's a story,
-- answered before it's watched. src/lib/server/story.ts writes and settles them; story-key.ts hands them to a game's grade.
--
-- Additive: four tables of their own.
--
-- What comes home through somebody's own ChatGPT is a link's word, and a link can be made up by whoever carries it: so it counts in their own game alone (a set of questions with its
-- league_id, an answer on story_asks), and an answer is everybody's only once two people's agree. Our own bot's are everybody's at once.

-- An episode's questions: one set a season and episode, the same for every game on it, so everybody's answers about one add up; or one game's own (league_id), which it uses in place of it.
--   question    as it's asked before ("Does Dr. Cox call J.D. a girl's name?"); after, "Did ...", worked out from it (story.ts pastOf)
--   who         whose picture it wears: their name in the season's cast, or null for the show's own
--   small       something nobody writes up (what somebody eats): likelier to come back open. Never said on a screen
--   book        written with the book the show's from in mind: another set of the same episode's, for the games that take it, which say so wherever they're shown
--   source      who wrote it: our bot, somebody's own ChatGPT (its link), the list that fits any story, or a person
--   dropped_at  swapped for another before anybody had answered it
--   answer      what happened, for everybody: ChatGPT's (ours or somebody's own), everybody's who saw it (five or more, two thirds of
--               them), or a hand's. Null: still open. Only a game's own word (story_asks) goes before it
--   why         a few words of why, never on a season with later episodes out (it can give one away)
--   asking_until  our bot is being asked for this one alone, till then
CREATE TABLE IF NOT EXISTS story_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode_number INTEGER NOT NULL CHECK (episode_number > 0),
  league_id UUID REFERENCES leagues(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  question TEXT NOT NULL CHECK (char_length(question) BETWEEN 6 AND 140),
  who TEXT,
  small BOOLEAN NOT NULL DEFAULT false,
  book BOOLEAN NOT NULL DEFAULT false,
  source TEXT NOT NULL CHECK (source IN ('bot', 'link', 'list', 'hand')),
  made_by TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  dropped_at TIMESTAMPTZ,
  answer TEXT CHECK (answer IN ('yes', 'no')),
  why TEXT CHECK (char_length(why) <= 160),
  settled_by TEXT CHECK (settled_by IN ('gpt', 'people', 'hand')),
  settled_at TIMESTAMPTZ,
  asking_until TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS story_questions_episode ON story_questions (season_id, episode_number) WHERE dropped_at IS NULL;

-- Our bot's work on an episode's shared set: being written, or being answered, till then; and when each was last done. One at a time, whoever asked.
CREATE TABLE IF NOT EXISTS story_sets (
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode_number INTEGER NOT NULL CHECK (episode_number > 0),
  book BOOLEAN NOT NULL DEFAULT false,
  writing_until TIMESTAMPTZ,
  written_at TIMESTAMPTZ,
  getting_until TIMESTAMPTZ,
  got_at TIMESTAMPTZ,
  PRIMARY KEY (season_id, episode_number, book)
);

-- Whether the show's from a book, as its listing says (TMDB's keywords: show-art.ts fillBook); null: nobody's looked. Only then can a game ask out of it.
ALTER TABLE shows ADD COLUMN IF NOT EXISTS from_book BOOLEAN;

-- What somebody who's seen the episode says they saw: their latest, one each. Not theirs alone to settle: story-rules.ts settleOne.
CREATE TABLE IF NOT EXISTS story_says (
  question_id UUID NOT NULL REFERENCES story_questions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  says TEXT NOT NULL CHECK (says IN ('yes', 'no', 'unsure')),
  said_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (question_id, user_id)
);
CREATE INDEX IF NOT EXISTS story_says_user ON story_says (user_id);

-- A game's own word on one: its people asked ("Ask the couch"), and what they made of it: yes, no, or 'none' (a tie nobody broke, or nobody sure: it counts for nobody); or what somebody's
-- own ChatGPT said (how: 'gpt', with its why). Null while they're still being asked. The latest stands, and goes before the answer everybody shares, in that game.
CREATE TABLE IF NOT EXISTS story_asks (
  league_id UUID NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES story_questions(id) ON DELETE CASCADE,
  asked_by TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  asked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  answer TEXT CHECK (answer IN ('yes', 'no', 'none')),
  how TEXT CHECK (how IN ('couch', 'everyone', 'gpt')),
  why TEXT CHECK (char_length(why) <= 160),
  settled_at TIMESTAMPTZ,
  PRIMARY KEY (league_id, question_id)
);
CREATE INDEX IF NOT EXISTS story_asks_question ON story_asks (question_id);

-- A card says what these say (0480): a question or its answer moves the season's cards, a game's own word that game's. That ChatGPT's
-- being asked moves nothing. (A database with no cards is left as it is.)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'cards_bump_row') THEN RETURN; END IF;
  DROP TRIGGER IF EXISTS cards_bump ON story_questions;
  CREATE TRIGGER cards_bump AFTER INSERT OR UPDATE OR DELETE ON story_questions FOR EACH ROW EXECUTE FUNCTION cards_bump_row('season', 'asking_until');
  DROP TRIGGER IF EXISTS cards_bump ON story_asks;
  CREATE TRIGGER cards_bump AFTER INSERT OR UPDATE OR DELETE ON story_asks FOR EACH ROW EXECUTE FUNCTION cards_bump_row('league');
END
$$;
