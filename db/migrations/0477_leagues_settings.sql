-- A league's settings as a column of their own, kept by Postgres from the state (BACKLOG 475: the hub's speed pass, 2026-12-13).
-- Every hot read joined a league to its season, or read its type, archive, span, pace or call, with `l.state->'settings'->>'...'`:
-- each extraction detoasts and decompresses the whole state (hundreds of KB to a MB a league on production), a dozen times a row,
-- and leagueStates hashed every state as text on every read. On Neon's quarter-core minimum that was most of a hub's seconds
-- (`games`=0.5-1.2 s, `states`=0.8-0.9 s for twelve leagues). `settings` is a few KB: the same queries read it instead
-- (league-season.ts LEAGUE_SEASON_JOIN and the rest: `l.settings->>'showId'`), and a write computes it once.
ALTER TABLE leagues ADD COLUMN IF NOT EXISTS settings JSONB GENERATED ALWAYS AS (state->'settings') STORED;

-- updated_at moves with every write of the state, whoever writes it (two writers set the state alone), so leagueStates can take it
-- as the row's version instead of md5(state::text).
CREATE OR REPLACE FUNCTION leagues_touch_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS leagues_touch_updated_at ON leagues;
CREATE TRIGGER leagues_touch_updated_at BEFORE UPDATE OF state ON leagues FOR EACH ROW EXECUTE FUNCTION leagues_touch_updated_at();
