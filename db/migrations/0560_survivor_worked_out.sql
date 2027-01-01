-- What everything's worth on Survivor, worked out by hand after research (the user, 2026-12-31: Season 51's numbers for every season; docs/BACKLOG.md 1183), one number each whether two of you can
-- have somebody or not. They go on each of the show's lists as data, marked so nothing that prices moments moves them again (rulebooks momentNotes.fixed), for the moments that season has; a season's
-- twist of its own is still priced by the app. A game keeps points somebody chose. The app does it (src/lib/server/follow-prices.ts), whether the lists are in points already or not. Nobody's notified.
--
-- The next show worked out by hand is one like this: its numbers in its own rulebook in the code if it has one there, and here, by moment id, in points. Safe to run twice.
INSERT INTO prices_to_follow (rulebook_id, held, sets)
SELECT r.id, false, '{
  "rewardChallengeWon": 2, "chosenForReward": 1,
  "immunityChallengeWon": 6, "immunityChallengeSecond": 2, "immunityChallengeThird": 1, "immunityChallengeGroupWon": 2, "satOut": -1,
  "tribalCouncilZeroVotes": 2, "tribalCouncilSurvivedVotes": 2, "tribalCouncilVotedWithMajority": 2, "tribalCouncilVotedAgainstMajority": -1, "lostVote": -1,
  "playedShotInTheDark": -1, "shotInTheDarkSafe": 2,
  "advantagesGot": 6, "advantagesPlayed": 0, "advantagesSavedFromVote": 10, "advantagesCancelledVotes": 4, "advantagesUsedAgainst": -2, "learnedOfAdvantage": 0, "gaveAwayAdvantage": -1,
  "journeysWent": 1, "mutinied": 0, "exileWent": 0, "searchedAnotherPlayersBag": 0,
  "votedOut": -4, "quit": -6, "medicallyEvacuated": 0, "fireMakingWon": 2, "lostFireMaking": -4,
  "finalist": 3, "soleSurvivor": 3, "finaleJuryVote": 1, "finaleNoJuryVotes": 0
}'::jsonb
  FROM rulebooks r JOIN show_seasons ss ON ss.id = r.season_id JOIN shows s ON s.id = ss.show_id
 WHERE r.owner_kind = 'season' AND r.blocks IS NOT NULL AND r.compiled_source = 'blocks' AND s.slug = 'survivor'
ON CONFLICT (rulebook_id) DO UPDATE SET held = false, sets = EXCLUDED.sets;

-- A game somebody typed before 0559 says what it pays in steps, for whoever changes it or comes back to it (src/lib/server/game-words.ts).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'game_word_asks' AND column_name = 'points_scale') THEN
    ALTER TABLE game_word_asks ADD COLUMN points_scale smallint NOT NULL DEFAULT 1;
    UPDATE game_word_asks SET points_scale = 2 WHERE created_at > (SELECT applied_at FROM schema_migrations WHERE version = '0559_points_twice_as_big.sql');
    ALTER TABLE game_word_asks ALTER COLUMN points_scale SET DEFAULT 2;
  END IF;
END $$;
