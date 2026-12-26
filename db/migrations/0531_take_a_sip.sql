-- Take a sip (docs/PLAN-show-calls.md, "Take a sip"; the rules: src/lib/game/sip/deal.ts): a couch's table of cards on one night, an episode of a show or one real game, and the taps on it. No points
-- and nobody winning, so it's no league: it lives on the night, as a show call does (show_calls, 0467). Additive.
--
-- `cards` is the table as the rules have it (deal.ts Card): each card's words, about how often it comes, whose it is, and the ones that have been on it. `sat_out`: who isn't playing, so opening
-- the watch along doesn't deal them in again. `round` goes up with each deal, `v` with anything at all, so a phone knows which of two answers is the newer. `again`: whether the same cards come out
-- next time (null: nobody's said). One a couch a night; on no couch, one a person.
CREATE TABLE IF NOT EXISTS sip_games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER,
  league TEXT,
  event TEXT,
  couch_id UUID REFERENCES couches(id) ON DELETE CASCADE,
  made_by TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  cards JSONB NOT NULL,
  sat_out JSONB NOT NULL DEFAULT '[]'::jsonb,
  round INTEGER NOT NULL DEFAULT 1,
  v INTEGER NOT NULL DEFAULT 1,
  again BOOLEAN,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT sip_games_night CHECK (
    (season_id IS NOT NULL AND episode IS NOT NULL AND episode > 0 AND league IS NULL AND event IS NULL)
    OR (season_id IS NULL AND episode IS NULL AND league IS NOT NULL AND event IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS sip_games_show_couch ON sip_games (season_id, episode, couch_id) WHERE season_id IS NOT NULL AND couch_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS sip_games_show_alone ON sip_games (season_id, episode, made_by) WHERE season_id IS NOT NULL AND couch_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS sip_games_sport_couch ON sip_games (event, league, couch_id) WHERE event IS NOT NULL AND couch_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS sip_games_sport_alone ON sip_games (event, league, made_by) WHERE event IS NOT NULL AND couch_id IS NULL;

-- One thumb on one card. `at_ms`: where they were in it (ms into an episode; a real game's own time, ms since 1970), which is when it reaches anybody else; `wall`: when the thumb came down. `sip`: the
-- sip it's one of (two people who saw the same thing are one). `key`: the phone's own for it, the same however often it's sent. `gone_at`: taken back; a row can be made only to say so, for one
-- whose own tap never got here. It says who saw something on TV, never who had what.
CREATE TABLE IF NOT EXISTS sip_taps (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  key UUID NOT NULL,
  game_id UUID NOT NULL REFERENCES sip_games(id) ON DELETE CASCADE,
  card TEXT NOT NULL,
  at_ms BIGINT NOT NULL,
  wall TIMESTAMPTZ NOT NULL DEFAULT now(),
  sip UUID NOT NULL DEFAULT gen_random_uuid(),
  gone_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, key)
);
CREATE INDEX IF NOT EXISTS sip_taps_game ON sip_taps (game_id);

-- A phone on the episode reads the night again when its room moves (0479): every change here moves `v`, so the table's own trigger is all there is. (A real game's has no season, and moves nothing: its
-- talk is asked for every five seconds.)
DROP TRIGGER IF EXISTS room_bump ON sip_games;
CREATE TRIGGER room_bump AFTER INSERT OR UPDATE OR DELETE ON sip_games FOR EACH ROW EXECUTE FUNCTION room_bump_row();
