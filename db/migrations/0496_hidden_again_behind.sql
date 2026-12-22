-- Going behind live on a game, on your own clock, hides it from you again (0493; lane 6 part 65): since lane 6 part 64 the server tells a
-- season's page, its row on Home and the Games sheet to your moment on the game (sports/places.ts momentsIn), so what a phone kept from
-- when you were live, or before you'd opened it at all, says more than you may now be told: on this phone, and on another that never heard
-- you go. Counted once each time a place turns to your own clock (a new one, one that was live, or one too old to stand: places.ts KEEP),
-- never as your clock runs on, and never when you reach live or the end.
-- Nothing to back up, nothing to undo: the code before it adds rows nobody minds. Safe to run twice.
CREATE OR REPLACE FUNCTION place_behind(place jsonb, clock jsonb) RETURNS boolean AS $$
  SELECT COALESCE(clock->>'mode' = 'synced', false) OR (COALESCE(place->>'mode' = 'synced', false) AND place->>'moment' IS NOT NULL)
$$ LANGUAGE sql IMMUTABLE;

DROP TRIGGER IF EXISTS hidden_again_new ON sports_places;
CREATE TRIGGER hidden_again_new AFTER INSERT ON sports_places FOR EACH ROW WHEN (place_behind(NEW.place, NEW.clock))
  EXECUTE FUNCTION hidden_again();
DROP TRIGGER IF EXISTS hidden_again ON sports_places;
CREATE TRIGGER hidden_again AFTER UPDATE ON sports_places FOR EACH ROW
  WHEN (place_behind(NEW.place, NEW.clock) AND (NOT place_behind(OLD.place, OLD.clock) OR OLD.updated_at < now() - interval '3 days'))
  EXECUTE FUNCTION hidden_again();
