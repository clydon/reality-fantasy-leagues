-- A day with no hour, kept as that (BACKLOG 1097). TVmaze gives most streaming shows a day and no air time, and stamps the episode 12:00 UTC, which only means "that day". We took the stamp for
-- the time, so Harry Potter's Episode 3 was out on January 3 at 7 in the morning, Eastern: thirteen hours before it was on, offered to watch, said to be out, and asked about.
--
--   season_episodes.no_hour      nobody has said what time it's out. air_at is then when we take it to be: that evening, 9 PM Eastern (src/lib/game/day-only.js says what else goes by it), or,
--                                for a whole season out at once and for an episode that was out before this, the listing's own noon UTC, as it always was
--   season_episodes.listed_day   the day its listing gave, where it gave no hour; kept once our bot's found one (src/lib/server/air-hour-ask.ts), so a day that moves is told from one that hasn't
--
--   season_hours                 what our bot was asked of a season, and what it found: the hour (Eastern), whether it's every episode's from then on, and the page that says so
--     at, day_shift              "20:00", and -1 where that's the evening before the day the listing gives
--     every, episode             every episode to come; or only the one it was asked about
--     on_season                  show_seasons.air_time is this one, put there by us (never over an hour somebody set, and taken back off if its days move)
--     tries, ask_at, message     as our bot's other small questions (0494, 0537): a few tries, when the next one is, and why the last didn't do
--     done_at                    found. Asked again only if its listing moves the days about, or for the next one where it wasn't every episode's
--
--   season_outs                  somebody's own word that one's out, before anybody could say so: from the start of its day, for them alone (src/lib/server/said-out.ts). A card says how a season stands
--                                for whoever it's for, so it's made again when one's said, as for any change to the season's episodes (0480)
--
-- The view says a day with no hour as every reader of it knows one: a millisecond past (day-only.js). Its columns are the same, and any other start reads as it did.
--
-- Additive for the release before: it reads air_at, which for these is the evening instead of the morning.
ALTER TABLE season_episodes ADD COLUMN IF NOT EXISTS no_hour BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE season_episodes ADD COLUMN IF NOT EXISTS listed_day DATE;

CREATE TABLE IF NOT EXISTS season_hours (
  season_id UUID PRIMARY KEY REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL CHECK (episode > 0),
  at TIME,
  day_shift SMALLINT NOT NULL DEFAULT 0 CHECK (day_shift IN (-1, 0)),
  every BOOLEAN NOT NULL DEFAULT false,
  on_season BOOLEAN NOT NULL DEFAULT false,
  page TEXT CHECK (char_length(page) <= 500),
  says TEXT CHECK (char_length(says) <= 300),
  tries SMALLINT NOT NULL DEFAULT 0,
  ask_at TIMESTAMPTZ,
  message TEXT CHECK (char_length(message) <= 300),
  done_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS season_outs (
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL CHECK (episode > 0),
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  said_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, episode, user_id)
);
DROP TRIGGER IF EXISTS cards_bump ON season_outs;
CREATE TRIGGER cards_bump AFTER INSERT OR UPDATE OR DELETE ON season_outs FOR EACH ROW EXECUTE FUNCTION cards_bump_row('season');

CREATE OR REPLACE VIEW season_air_dates AS
SELECT ss.id AS season_id,
       COALESCE((SELECT jsonb_object_agg(e->>'number', e->>'airDate')
                   FROM wiki_extractions we, jsonb_array_elements(we.payload->'episodes') e
                  WHERE we.show_id = ss.show_id AND we.season_number = ss.season_number AND we.kind = 'episodes'
                    AND e->>'airDate' IS NOT NULL), '{}'::jsonb)
       || COALESCE((SELECT jsonb_object_agg(se.number::text, to_char(se.air_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') || CASE WHEN se.no_hour THEN '.001Z' ELSE 'Z' END)
                      FROM season_episodes se
                     WHERE se.season_id = ss.id AND se.air_at IS NOT NULL
                       AND (ss.times_held_at IS NULL OR se.source <> 'listing')), '{}'::jsonb) AS air_dates,
       COALESCE((SELECT jsonb_object_agg(se.number::text, se.runtime_min)
                   FROM season_episodes se
                  WHERE se.season_id = ss.id AND se.runtime_min IS NOT NULL), '{}'::jsonb) AS runtimes
  FROM show_seasons ss;

-- What's here already, by the rule the app has read it by till now: a show's season with no hour of its own, whose every start from its listing is noon UTC. (A sport's games say their own hours,
-- a real noon among them.) Marked, all of them; moved to the evening, only those whose day hasn't begun. The morning's job does the same from then on (air-hours.ts keepHours).
UPDATE season_episodes se SET no_hour = true, listed_day = (se.air_at AT TIME ZONE 'UTC')::date
  FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
 WHERE se.season_id = ss.id AND s.kind IS DISTINCT FROM 'sport' AND ss.air_time IS NULL
   AND se.source = 'listing' AND NOT se.no_hour AND (se.air_at AT TIME ZONE 'UTC')::time = '12:00'
   AND NOT EXISTS (SELECT 1 FROM season_episodes o WHERE o.season_id = ss.id AND o.air_at IS NOT NULL AND NOT o.no_hour AND (o.air_at AT TIME ZONE 'UTC')::time <> '12:00');

UPDATE season_episodes se SET air_at = (se.listed_day + time '21:00') AT TIME ZONE 'America/New_York', updated_at = now()
  FROM show_seasons ss
 WHERE se.season_id = ss.id AND ss.release <> 'binge' AND se.no_hour AND (se.air_at AT TIME ZONE 'UTC')::time = '12:00'
   AND (se.listed_day::timestamp AT TIME ZONE 'America/New_York') > now();
