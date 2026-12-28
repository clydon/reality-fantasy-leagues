-- The polls the app asks during a night of a show (docs/PLAN-show-nights.md step 1; src/lib/server/night-polls.ts), beside the ones a friend starts (couch_polls, 0129). Opinions only: no
-- points, nobody wrong, nothing anywhere counts them.
--
-- night_polls          an episode's three or four, the same for everybody on every couch: made from the show's rules the first time anybody has it on, and kept as they were, so whoever
--                      watches it later is asked the same at the same place, whatever's changed since. [{ key, form, ask, sides?, at, when }]
-- night_poll_answers   what each person said: their own and the couch's they were watching with (null: theirs alone), gone with their account. asked_ms and at_ms: where their own clock was as
--                      it came up and as they said it, so one said long after its moment reaches nobody who isn't there yet
--
-- It only adds, and the release before this one never reads it. Safe to run twice.
CREATE TABLE IF NOT EXISTS night_polls (
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL CHECK (episode > 0),
  polls JSONB NOT NULL CHECK (jsonb_typeof(polls) = 'array'),
  made_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, episode)
);

CREATE TABLE IF NOT EXISTS night_poll_answers (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL CHECK (episode > 0),
  poll TEXT NOT NULL CHECK (char_length(poll) BETWEEN 1 AND 40),
  couch_id UUID REFERENCES couches(id) ON DELETE SET NULL,
  answer TEXT NOT NULL CHECK (char_length(answer) BETWEEN 1 AND 60),
  asked_ms INTEGER NOT NULL CHECK (asked_ms BETWEEN 0 AND 21600000),
  at_ms INTEGER NOT NULL CHECK (at_ms BETWEEN 0 AND 21600000),
  said_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, season_id, episode, poll)
);
CREATE INDEX IF NOT EXISTS night_poll_answers_night ON night_poll_answers (season_id, episode, couch_id);

-- The couch hears of one as it does of a line or a call: its room moves (0479), and the phones already asking read again.
DROP TRIGGER IF EXISTS room_bump ON night_poll_answers;
CREATE TRIGGER room_bump AFTER INSERT OR UPDATE OR DELETE ON night_poll_answers FOR EACH ROW EXECUTE FUNCTION room_bump_row();
