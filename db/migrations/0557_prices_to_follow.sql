-- What a built moment is worth stands on its kind now (src/lib/game/formats/moment-worth.js, 2026-12-30), and a vote against one of your own side is a moment. Every season's rulebook
-- that's already priced is priced again, and its games counted again, by the app itself, which this table asks: SQL can't count a game. Nobody's notified. Safe to run twice.
--
--   drops   moments of the list that say a fact another of them already says: switched off (rulebooks momentNotes), their results kept.
--   was     the list's own prices before, kept from the first try for telling a game's own points from the show's.
--   held    left alone until somebody says so. A list standing on an older app's own rules (rulebooks.base) has games from before it was a rulebook, with points their people chose
--           then, so it isn't repriced under them. To include them: UPDATE prices_to_follow SET held = false; the next bot-research call does the rest.
CREATE TABLE IF NOT EXISTS prices_to_follow (
  rulebook_id uuid PRIMARY KEY REFERENCES rulebooks(id) ON DELETE CASCADE,
  held boolean NOT NULL DEFAULT false,
  drops text[] NOT NULL DEFAULT '{}',
  was jsonb,
  asked_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO prices_to_follow (rulebook_id, held)
SELECT r.id, r.base IS NOT NULL
  FROM rulebooks r JOIN show_seasons ss ON ss.rulebook_id = r.id
 WHERE r.owner_kind = 'season' AND r.status <> 'archived' AND r.blocks IS NOT NULL AND r.compiled_source = 'blocks' AND r.kind <> 'sport'
ON CONFLICT (rulebook_id) DO NOTHING;

-- The same fact twice. The Traitors Australia, season 3: everybody "Received multiple accusations" was "Accused at the Round Table" the same night, and both cost a half.
-- The Challenge, season 6: the Life Saver is what winning the day's challenge wins, the same people every time.
UPDATE prices_to_follow p SET drops = ARRAY[x.moment]
  FROM (VALUES ('The Traitors', 'AU', 3, 'receivedAccusations', 'accusedAtRoundTable'), ('The Challenge', NULL, 6, 'wonLifeSaver', 'dailyChallengeWon')) AS x(show, country, season, moment, other),
       shows s, show_seasons ss, rulebooks r
 WHERE r.id = p.rulebook_id AND ss.rulebook_id = r.id AND s.id = ss.show_id AND ss.season_number = x.season
   AND COALESCE(s.listing->>'name', s.name) = x.show AND s.listing->>'country' IS NOT DISTINCT FROM x.country
   AND r.blocks->'customMoments' @> jsonb_build_array(jsonb_build_object('id', x.moment));
