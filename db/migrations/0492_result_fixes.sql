-- A fix to an episode's results, sent from a show's Episodes tab (docs/PLAN-episodes-tab.md part 2; the user, 2026-12-21: "The most
-- important thing is ease of viewing data and corrections"). Anyone on the couch may send one; the bot checks it, never a vote; whoever
-- runs the season can settle or overrule it by hand. What it says and where it stands, never a score: what it changes is written to the
-- season's own results (season_decisions) and every game follows by the season sync (src/lib/server/result-fixes.ts).
--
--   verb       person (someone else did it), moment (it was something else), another (someone else too), remove (it didn't happen),
--              add (it's missing), check (look at it again: nothing proposed)
--   about      the moment it was opened on: { type, names }
--   takes      what comes out: [{ id, name, type }] (id: its season_decisions row)
--   puts       what goes in: [{ name, type }]. A type is an event's id, "out:<way>" for a way out, "group:<name>" for a new tribe
--   state      checking, fixed, kept (no change), back (taken back, or undone after it was fixed)
--   settled_by the person who settled it by hand; null for the bot (settled_how 'bot') and for ChatGPT carried by a person ('link')
--   why, pages what the check said, in a sentence, and the pages it read
--   done       what was written of it: { takes, puts } (the check may agree with a part)
--   moved      what each game's players gained or lost: { <league>: { points: { <player>: n }, places: { <player>: [from, to] } } }
--   change_id  its line in the desk's History (admin_changes), whose Undo takes it back
--   asked_at, asking_until, tries   the bot's go at it: when it last began, how long it may take, how many times
CREATE TABLE IF NOT EXISTS result_fixes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id uuid NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode_number integer NOT NULL,
  verb text NOT NULL CHECK (verb IN ('person', 'moment', 'another', 'remove', 'add', 'check')),
  about jsonb NOT NULL,
  takes jsonb NOT NULL DEFAULT '[]'::jsonb,
  puts jsonb NOT NULL DEFAULT '[]'::jsonb,
  note text CHECK (length(note) <= 500),
  link text CHECK (length(link) <= 500),
  state text NOT NULL DEFAULT 'checking' CHECK (state IN ('checking', 'fixed', 'kept', 'back')),
  settled_how text CHECK (settled_how IN ('bot', 'link', 'hand')),
  settled_by text REFERENCES "user"(id) ON DELETE SET NULL,
  settled_at timestamptz,
  why text CHECK (length(why) <= 400),
  pages jsonb NOT NULL DEFAULT '[]'::jsonb,
  sure boolean,
  done jsonb,
  moved jsonb,
  change_id uuid REFERENCES admin_changes(id) ON DELETE SET NULL,
  asked_at timestamptz,
  asking_until timestamptz,
  tries integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS result_fixes_season ON result_fixes (season_id, episode_number, created_at);
CREATE INDEX IF NOT EXISTS result_fixes_open ON result_fixes (created_at) WHERE state = 'checking';

-- Everyone who sent it: whoever was first, then anyone who said the same while it was being checked. by_hand: someone who runs their
-- couch's games says it's so (their own games have it already); a second couch's settles it for everyone.
CREATE TABLE IF NOT EXISTS result_fix_people (
  fix_id uuid NOT NULL REFERENCES result_fixes(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  couch_id uuid REFERENCES couches(id) ON DELETE SET NULL,
  by_hand boolean NOT NULL DEFAULT false,
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (fix_id, user_id)
);

-- A second opinion asked of someone on the couch: "Did Kristin play an idol?" Only their answer; it changes nothing by itself.
CREATE TABLE IF NOT EXISTS result_opinions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id uuid NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode_number integer NOT NULL,
  type text NOT NULL CHECK (length(type) <= 120),
  name text NOT NULL CHECK (length(name) <= 120),
  couch_id uuid NOT NULL REFERENCES couches(id) ON DELETE CASCADE,
  asked_by text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  asked_of text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  answer text CHECK (answer IN ('yes', 'no', 'unsure')),
  words text CHECK (length(words) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz,
  UNIQUE (season_id, episode_number, type, name, couch_id, asked_of)
);
