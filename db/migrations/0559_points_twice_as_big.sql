-- A show's points are twice as big (src/lib/game/formats/scale.js, 2026-12-30: "higher number means more engagement"), and an advantage that cancels votes pays for what it did
-- (moment-worth.js CANCELS). Nobody's place moves for the first: everything a show's game pays is as many times bigger. What's kept says which it's in, so nothing's ever made bigger twice:
--
--   points_scale   how many points a step is where these are written: 1 is from before, and becomes points once (src/lib/server/follow-prices.ts); 2 is points. A sport's never change, so they're done.
--
-- Every show's rulebook is priced again and its games counted again by the app itself, as 0557 and 0558 asked, whether or not their pass ever got to it: from what it was before that, so both end
-- the same. The held one's let go: its people have said yes. Nobody's notified. Safe to run twice.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['rulebooks', 'leagues', 'show_formats', 'point_sets', 'rulebook_answers', 'saved_games', 'season_game_ideas'] LOOP
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = t AND column_name = 'points_scale') THEN
      -- (What's there now is from before; what's made from here on is in points.)
      EXECUTE format('ALTER TABLE %I ADD COLUMN points_scale smallint NOT NULL DEFAULT 1', t);
      EXECUTE format('ALTER TABLE %I ALTER COLUMN points_scale SET DEFAULT 2', t);
    END IF;
  END LOOP;
END $$;

UPDATE rulebooks SET points_scale = 2 WHERE points_scale = 1 AND kind = 'sport';
-- (A sport's season has one of its own whatever it was made from; its games are scored by stats.)
UPDATE rulebooks r SET points_scale = 2 FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE r.points_scale = 1 AND ss.id = r.season_id AND s.kind = 'sport';
UPDATE leagues l SET points_scale = 2 FROM shows s WHERE l.points_scale = 1 AND s.slug = l.settings->>'showId' AND s.kind = 'sport';
UPDATE point_sets p SET points_scale = 2 FROM shows s WHERE p.points_scale = 1 AND s.id = p.show_id AND s.kind = 'sport';
UPDATE saved_games g SET points_scale = 2 FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE g.points_scale = 1 AND ss.id = g.season_id AND s.kind = 'sport';

-- Points somebody saved with a name are only numbers.
UPDATE point_sets SET points_scale = 2, points = COALESCE((SELECT jsonb_object_agg(k, CASE WHEN jsonb_typeof(v) = 'number' THEN to_jsonb(v::text::numeric * 2) ELSE v END) FROM jsonb_each(points) AS e(k, v)), '{}'::jsonb)
 WHERE points_scale = 1;

--   outright   its games scored by moments take the list's numbers whole, a table of their own let go. Said of one season: its people were shown what their game comes to on them, and said yes.
ALTER TABLE prices_to_follow ADD COLUMN IF NOT EXISTS outright boolean NOT NULL DEFAULT false;
--   sets       points a person chose for some of its moments, for good (rulebooks momentNotes.fixed): in points, whatever anything else would price them at.
ALTER TABLE prices_to_follow ADD COLUMN IF NOT EXISTS sets jsonb;

-- Every list still in steps: a season's, a couch's own copy, the library's. (One that mirrors a built-in's code follows the code.)
INSERT INTO prices_to_follow (rulebook_id, held)
SELECT id, false FROM rulebooks WHERE points_scale = 1 AND blocks IS NOT NULL AND compiled_source = 'blocks'
ON CONFLICT (rulebook_id) DO UPDATE SET held = false;

-- What finishing pays on Survivor, and on no other show (the user, 2026-12-31): 3 for reaching the final, 3 more for winning, a point a jury vote whoever gets it, and none for none. Its default,
-- which the next season starts from, says the same (formats/survivor.js and its blocks).
UPDATE prices_to_follow p SET sets = '{"finalist": 3, "soleSurvivor": 3, "finaleJuryVote": 1, "finaleNoJuryVotes": 0}'
  FROM rulebooks r JOIN show_seasons ss ON ss.id = r.season_id JOIN shows s ON s.id = ss.show_id
 WHERE r.id = p.rulebook_id AND r.owner_kind = 'season' AND r.points_scale = 1 AND s.slug = 'survivor';

UPDATE prices_to_follow p SET outright = true
  FROM rulebooks r JOIN show_seasons ss ON ss.id = r.season_id JOIN shows s ON s.id = ss.show_id
 WHERE r.id = p.rulebook_id AND r.owner_kind = 'season' AND r.points_scale = 1 AND s.slug = 'survivor' AND ss.season_number = 51;
