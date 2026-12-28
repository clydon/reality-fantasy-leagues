-- How far people get, with nobody in it (docs/PLAN-lobbies.md; src/lib/steps.ts has the steps, src/lib/server/steps.ts writes and clears these; the desk's Where people stop reads them).
--
-- step_visits: a row the first time a visit gets to a step.
--   visit    a number made up on the phone for that visit and kept in its tab alone. It's nobody's: no account, no cookie, no address on the net is beside it, here or anywhere
--   step     one of the fixed list; a lobby and an account are two paths of it
--   show     which season (its id) or league ("football/nfl") it was about; '' where it was about none. A visit that opens two shows has a row for each, so each show's own path holds together
--   hour     the hour, and never the minute
--   phone    a phone or a tablet, not a computer
--   member   signed in at the time: yes or no, never as whom
-- step_days: what's left once a visit's thirty days old (the daily listings job): how many visits got to each step, by the day the visit began (Eastern). show '*' is everybody, each visit once.
--
-- Never backed up. It only adds, and the release before this one never reads it. Safe to run twice.
CREATE TABLE IF NOT EXISTS step_visits (
  visit text NOT NULL CHECK (visit ~ '^[0-9a-f]{24}$'),
  step text NOT NULL CHECK (length(step) <= 40),
  show text NOT NULL DEFAULT '' CHECK (length(show) <= 60),
  hour timestamptz NOT NULL,
  phone boolean NOT NULL,
  member boolean NOT NULL,
  PRIMARY KEY (visit, step, show)
);
CREATE INDEX IF NOT EXISTS step_visits_hour ON step_visits (hour);
CREATE TABLE IF NOT EXISTS step_days (
  day date NOT NULL,
  step text NOT NULL CHECK (length(step) <= 40),
  show text NOT NULL DEFAULT '',
  n integer NOT NULL,
  PRIMARY KEY (day, step, show)
);
