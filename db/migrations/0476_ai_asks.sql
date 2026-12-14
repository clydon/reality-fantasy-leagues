-- An ask someone carries to ChatGPT themselves (docs/PLAN-diy.md round 1, steps 1 and 2; the user, 2026-12-14: "a parallel
-- short link 3 button press option in case i dont want to use our bot ... even for admins"). The question gives every person
-- and every answer a short code, new each time (src/lib/game/formats/answer-codes.js), and ChatGPT replies with one link whose
-- address holds the whole answer. This row is the ask: its `run` (the word in the address that says whose answer it is), the
-- `book` that turns the codes back into people and answers, who asked and about what, and what came back. The address alone
-- brings the answer home (/r), once; nothing is ever read from a paste.
--   kind      what asked: 'results-check' (Check the results, its AI look: src/lib/server/results-check.ts)
--   keys      the checklist questions it asked (the ones no source of the show's own answers; all of them with none)
--   answer    what came back, read with the book: { people, episode, repeats }
--   refused   why the last address that came back couldn't be used ('part', 'mixed-up'), or 'not-found' (ChatGPT found nothing)
CREATE TABLE IF NOT EXISTS ai_asks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run text NOT NULL UNIQUE CHECK (length(run) BETWEEN 4 AND 16),
  kind text NOT NULL CHECK (length(kind) <= 40),
  season_id uuid NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode_number integer NOT NULL,
  user_id text REFERENCES "user"(id) ON DELETE CASCADE,
  book jsonb NOT NULL,
  keys jsonb NOT NULL DEFAULT '[]'::jsonb,
  brief_code text NOT NULL CHECK (length(brief_code) <= 32),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  answered_at timestamptz,
  answer jsonb,
  refused text CHECK (refused IS NULL OR length(refused) <= 40)
);
CREATE INDEX IF NOT EXISTS ai_asks_expires_at ON ai_asks (expires_at);
