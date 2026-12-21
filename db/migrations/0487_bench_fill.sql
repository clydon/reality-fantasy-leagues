-- A show's lineup is always full (the user, 2026-12-20: "we always just make sure the user has a full lineup", and "yes, apply
-- always-full to the live Traitors games too"): in every show game with lineups, an empty starting slot plays the first on the bench
-- (state-logic.js ActiveRosterLogic.benchFill; Settings Round 3b's switch is gone). settings.benchFill is the first episode it does
-- that in. A game made since Round 3b has it from its start (start-game.ts applyPace); this gives every other one its next episode
-- still to play, so no week already played moves (docs/RELEASE-1.md; proven on a production backup by
-- scripts/dev-test/check-bench-fill.js, which checks this rule against the engine's, league by league).
--
-- The next episode still to play: one past the latest that has results (EpisodeLogic.hasResults) or is closed for play (closedForPlay:
-- locked by hand, or past its lock: a part's start, else its lock or air time, unless it's held open past air), else 1. A game at
-- your own pace takes the same: a seat still catching up keeps the old rule for the episodes it has yet to watch, as nobody's
-- result moves.
--
-- Which games: a game whose spec drafts a team and starts some of it each week (game-spec flagsOf's hasActiveRoster: get.by draft,
-- count.start; a league without a stored spec, an active-roster game that isn't best ball). Never a sport's (its show's kind is
-- sport, or it scores by a sport's stats): its lineups lock at kickoff for everyone (rule 2). A game that already has benchFill keeps
-- it. Written once, only where it's missing, so it's safe however it meets a league; nothing in the app moves it after.

-- An ISO time, or null for anything Date.parse wouldn't read as one (a time that can't be read never locks an episode).
CREATE OR REPLACE FUNCTION pg_temp.rfl_0487_at(t text) RETURNS timestamptz LANGUAGE plpgsql AS $$
BEGIN
  IF t IS NULL OR t = '' THEN RETURN NULL; END IF;
  RETURN t::timestamptz;
EXCEPTION WHEN others THEN
  RETURN NULL;
END
$$;

WITH picked AS (
  SELECT l.id, l.state
    FROM leagues l
   WHERE jsonb_typeof(l.state->'settings') = 'object'
     AND NOT (l.state->'settings' ? 'benchFill')
     AND NOT (l.state->'settings' ? 'statScoring')
     AND NOT EXISTS (SELECT 1 FROM shows sh WHERE sh.slug = l.state->'settings'->>'showId' AND sh.kind = 'sport')
     AND CASE WHEN jsonb_typeof(l.state->'settings'->'game') = 'object'
           THEN COALESCE(l.state->'settings'->'game'->'get'->>'by', '') = 'draft'
                AND jsonb_typeof(l.state->'settings'->'game'->'count') = 'object'
                AND l.state->'settings'->'game'->'count' ? 'start'
                AND COALESCE(l.state->'settings'->'game'->'score'->>'by', '') <> 'stats'
           ELSE COALESCE(l.state->'settings'->>'leagueTypeId', '') = 'active-roster'
                AND COALESCE(l.state->'settings'->'bestBall', 'false'::jsonb) <> 'true'::jsonb
         END
),
played AS (
  SELECT p.id,
         COALESCE(MAX(floor((e->>'number')::numeric)) FILTER (WHERE jsonb_typeof(e->'number') = 'number' AND (
           -- EpisodeLogic.hasResults
           COALESCE(e->'noExit', 'false'::jsonb) NOT IN ('false'::jsonb, 'null'::jsonb, '0'::jsonb, '""'::jsonb)
           OR (jsonb_typeof(e->'events') = 'array' AND jsonb_array_length(e->'events') > 0)
           OR (jsonb_typeof(e->'scoringEvents') = 'array' AND jsonb_array_length(e->'scoringEvents') > 0)
           OR (jsonb_typeof(e->'exiled') = 'array' AND jsonb_array_length(e->'exiled') > 0)
           OR (jsonb_typeof(e->'roles') = 'array' AND jsonb_array_length(e->'roles') > 0)
           OR (jsonb_typeof(e->'groups') = 'array' AND jsonb_array_length(e->'groups') > 0)
           OR (jsonb_typeof(e->'props') = 'array' AND jsonb_array_length(e->'props') > 0)
           OR (jsonb_typeof(e->'statLines') = 'object' AND COALESCE(e->'statEarly', 'false'::jsonb) <> 'true'::jsonb)
           OR COALESCE(e->'gameFinal', 'false'::jsonb) = 'true'::jsonb
           -- closedForPlay: locked by hand, or past its lock and not held open
           OR COALESCE(e->'lineupsLocked', 'false'::jsonb) NOT IN ('false'::jsonb, 'null'::jsonb, '0'::jsonb, '""'::jsonb)
           OR (COALESCE(e->'openPastAir', 'false'::jsonb) IN ('false'::jsonb, 'null'::jsonb, '0'::jsonb, '""'::jsonb)
               AND COALESCE(CASE WHEN e ? 'partLock' THEN pg_temp.rfl_0487_at(e->>'partLock')
                                 ELSE pg_temp.rfl_0487_at(COALESCE(NULLIF(e->>'locksAt', ''), e->>'airsAt')) END, 'infinity'::timestamptz) <= now())
         )), 0) AS latest
    FROM picked p
    LEFT JOIN LATERAL jsonb_array_elements(CASE jsonb_typeof(p.state->'episodes') WHEN 'array' THEN p.state->'episodes' ELSE '[]'::jsonb END) e ON true
   GROUP BY p.id
)
UPDATE leagues l
   SET state = jsonb_set(l.state, '{settings,benchFill}', to_jsonb((played.latest + 1)::int))
  FROM played
 WHERE l.id = played.id;

DROP FUNCTION pg_temp.rfl_0487_at(text);
