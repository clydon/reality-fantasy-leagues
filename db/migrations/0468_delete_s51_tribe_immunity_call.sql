-- Survivor 51's Episode 11 call "Who wins Immunity challenge?" was offered with the old tribes (Dina, Savu, Toka) as its answers,
-- though the season had merged at Episode 7: research's moves to the merged tribe were rejected, so everyone kept their old tribe
-- (fixed in f9ceae82: from a phase that ends the groups nobody has one). Closed before its maker could delete it from the card
-- (the user, 2026-12-02: "make sure the production live call is deleted"), so it goes here: that call only, its answers with it
-- (ON DELETE CASCADE); a result scored from it stays a result (live_results.call_id SET NULL). Nothing to do on another database.
DELETE FROM show_calls
 WHERE season_id = 'e3a42b04-cff2-42be-9554-0d67cabe1718'
   AND episode = 11
   AND ask->>'id' = 'wins:immunityChallenge'
   AND ask->>'answers' = 'groups';
