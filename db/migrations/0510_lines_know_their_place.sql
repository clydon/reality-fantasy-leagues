-- Every line knows its place (docs/PLAN-talk.md slice 2): what's said in Chat and what's said in a show's watch along are kept in one table,
-- each with where it was typed, the episode it's on and, when there was a clock, the minute. Who may read it goes by that
-- (src/lib/game/said.ts mayRead). Additive, and safe to run twice: a restore of a backup from before it runs it again over the restored rows
-- (scripts/backup-common.js REFILLS), and the next slice's migration runs the copy at the end again for what was said while this one went live.
--
--   episode   the episode it's on; for a line typed to everybody, the last one out when it was typed, which it's held to and never shown
--             with. 0: it waits for nobody.
--   at_ms     the moment of that episode it was said at, on its writer's own clock (what watch_reactions called runtime_ms).
--   answers   the line it answers (slice 5).
--   to_user   the one person a line is to, though the couch reads it (slice 6).
--   said_in   where it was typed: in a watch along, as its "Note it", on an episode, in a show's or a league's Chat, or to the couch on no
--             show. NULL: before this, and those keep the lock they were written under as well (chat-fold.ts isFolded).
ALTER TABLE chat_messages
  ADD COLUMN IF NOT EXISTS episode int CHECK (episode >= 0),
  ADD COLUMN IF NOT EXISTS at_ms int CHECK (at_ms BETWEEN 0 AND 21600000),
  ADD COLUMN IF NOT EXISTS answers uuid REFERENCES chat_messages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS to_user text REFERENCES "user"(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS said_in text CHECK (said_in IN ('watch', 'note', 'episode', 'show', 'couch'));

-- Two lines the old check refused: one said watching alone (a season, no couch), and one to a couch that follows nothing (a couch, no season).
ALTER TABLE chat_messages DROP CONSTRAINT IF EXISTS chat_messages_scope_check;
ALTER TABLE chat_messages ADD CONSTRAINT chat_messages_scope_check CHECK (league_id IS NOT NULL OR couch_id IS NOT NULL OR season_id IS NOT NULL);
-- A minute is a minute of an episode; what's said in a watch along has one; and a line that knows where it was typed knows its episode (a
-- sport's goes by its game), or nobody but its writer could ever read it.
ALTER TABLE chat_messages DROP CONSTRAINT IF EXISTS chat_messages_place_check;
ALTER TABLE chat_messages ADD CONSTRAINT chat_messages_place_check
  CHECK ((at_ms IS NULL OR (episode IS NOT NULL AND episode >= 1))
     AND (said_in IS NULL OR said_in NOT IN ('watch', 'note') OR at_ms IS NOT NULL)
     AND (said_in IS NULL OR sports_league IS NOT NULL OR episode IS NOT NULL));

-- A couch's Chat, newest first; and an episode's night, by its minute (its season first: a person's own lines on it are counted by it too).
CREATE INDEX IF NOT EXISTS idx_chat_messages_talk ON chat_messages (couch_id, created_at DESC) WHERE sports_league IS NULL;
CREATE INDEX IF NOT EXISTS idx_chat_messages_night ON chat_messages (season_id, episode, couch_id, at_ms) WHERE episode > 0;

-- ---- The lines from before, each on its couch and season (a game's line only said its game). Its game stays: end-game.ts moves lines by it,
-- and code from before this reads by it.
UPDATE chat_messages c SET couch_id = l.couch_id, season_id = ss.id
  FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
 WHERE l.id = c.league_id AND l.couch_id IS NOT NULL AND c.couch_id IS NULL AND c.season_id IS NULL AND c.sports_league IS NULL;

-- When an episode airs, as src/lib/game/air-schedule.js episodeAirTime says (scripts/dev-test/check-line-places.js holds the two together): its
-- exact start, else its printed date at the season's hour, else a week (a night) on from the last one dated before it, else from the premiere.
CREATE OR REPLACE FUNCTION pg_temp.said_date(t text) RETURNS date AS $$
DECLARE
  m text[];
  months text[] := ARRAY['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
BEGIN
  m := regexp_match(trim(t), '^(\d{4})-(\d{2})-(\d{2})');
  IF m IS NOT NULL THEN RETURN make_date(m[1]::int, m[2]::int, m[3]::int); END IF;
  m := regexp_match(trim(t), '^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})');
  IF m IS NOT NULL THEN RETURN make_date(m[3]::int, array_position(months, lower(left(m[1], 3))), m[2]::int); END IF;
  m := regexp_match(trim(t), '^(\d{1,2})\s+([A-Za-z]+)\.?,?\s+(\d{4})');
  IF m IS NOT NULL THEN RETURN make_date(m[3]::int, array_position(months, lower(left(m[2], 3))), m[1]::int); END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION pg_temp.said_exact(t text) RETURNS timestamptz AS $$
BEGIN
  IF trim(t) ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$' THEN RETURN trim(t)::timestamptz; END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION pg_temp.said_airs(sid uuid, n int) RETURNS timestamptz AS $$
DECLARE
  s RECORD;
  dates jsonb;
  tz text;
  hour time;
  own text;
  day date;
  from_n int;
BEGIN
  SELECT premiere_date, air_time, air_tz, release, drop_at INTO s FROM show_seasons WHERE id = sid;
  SELECT air_dates INTO dates FROM season_air_dates WHERE season_id = sid;
  tz := COALESCE(NULLIF(s.air_tz, ''), 'America/New_York');
  hour := COALESCE(date_trunc('minute', s.air_time::interval)::time, '20:00'::time);
  own := dates ->> n::text;
  IF pg_temp.said_exact(own) IS NOT NULL THEN RETURN pg_temp.said_exact(own); END IF;
  IF pg_temp.said_date(own) IS NOT NULL THEN RETURN (pg_temp.said_date(own) + hour) AT TIME ZONE tz; END IF;
  IF s.release = 'binge' THEN RETURN s.drop_at; END IF;
  SELECT d.k, d.day INTO from_n, day FROM (
    SELECT key::int AS k, COALESCE((pg_temp.said_exact(value) AT TIME ZONE tz)::date, pg_temp.said_date(value)) AS day
      FROM jsonb_each_text(COALESCE(dates, '{}'::jsonb)) WHERE key ~ '^\d{1,4}$') d
   WHERE d.k < n AND d.day IS NOT NULL AND (s.premiere_date IS NULL OR d.k >= 1) ORDER BY d.k DESC LIMIT 1;
  IF day IS NULL THEN
    from_n := 1;
    day := s.premiere_date;
  END IF;
  RETURN (day + (CASE WHEN s.release = 'nightly' THEN 1 ELSE 7 END) * (n - from_n) + hour) AT TIME ZONE tz;
END
$$ LANGUAGE plpgsql;

-- Chat's old lines, each on the last episode that had aired when it was typed; or, where it kept how far its writer had seen, on that one if
-- it's less, which is what it has always gone by. It's held by its old lock too, so this can only close one, and never opens it.
WITH about AS (
  SELECT DISTINCT season_id FROM chat_messages WHERE type = 'message' AND said_in IS NULL AND episode IS NULL AND season_id IS NOT NULL AND sports_league IS NULL
), last AS (
  SELECT ss.id, LEAST(100, COALESCE(ss.episode_count, CASE WHEN ss.status IS DISTINCT FROM 'completed' AND ss.release <> 'binge' THEN 100 ELSE GREATEST(
           (SELECT max(k::int) FROM season_air_dates d, jsonb_object_keys(d.air_dates || d.runtimes) k WHERE d.season_id = ss.id AND k ~ '^\d{1,4}$'),
           (SELECT max(e.number) FROM season_episodes e WHERE e.season_id = ss.id)) END, 0)) AS n
    FROM show_seasons ss JOIN about a ON a.season_id = ss.id
), airs AS (
  SELECT l.id AS season_id, g.ep, pg_temp.said_airs(l.id, g.ep) AS at FROM last l, generate_series(1, l.n) AS g(ep)
)
UPDATE chat_messages c SET episode = LEAST(c.author_seen, COALESCE((SELECT max(a.ep) FROM airs a WHERE a.season_id = c.season_id AND a.at <= c.created_at), 0))
 WHERE c.type = 'message' AND c.said_in IS NULL AND c.episode IS NULL AND c.season_id IS NOT NULL AND c.sports_league IS NULL;

-- ---- What was typed in a watch along, brought in with its own id, minute and time: a phone that has it open asks for what's been written since
-- it last looked, so a fresh time would hand it the whole night again. A GIF's text is "GIF", as in Chat. The quick reactions, shown to nobody
-- since the split, stay where they are, and so does this table, for two releases.
INSERT INTO chat_messages (id, couch_id, season_id, user_id, author_name, type, text, gif, author_seen, episode, at_ms, said_in, created_at)
SELECT r.id, r.couch_id, r.season_id, r.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), NULLIF(trim(u.username), ''), 'Someone'), ' ', 1), 15),
       'message', COALESCE(r.text, 'GIF'), r.gif, r.episode, r.episode, r.runtime_ms, CASE r.kind WHEN 'note' THEN 'note' ELSE 'watch' END, r.created_at
  FROM watch_reactions r JOIN "user" u ON u.id = r.user_id
 WHERE r.kind IN ('text', 'note', 'gif')
ON CONFLICT (id) DO NOTHING;
