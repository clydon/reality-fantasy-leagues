-- An award show at a party (docs/PLAN-award-shows.md, section 6b). Additive.
--
--   award_voices   who won, said by somebody who's in a game and not on its couch (a guest, in by the game's own link), counts for their own screen and settles nothing (src/lib/server/award-night.ts):
--                  'self', one row a person an award, read for nobody but `by_user`.
--   new_accounts   somebody who came in by a game's link with only a name (src/lib/server/game-guest.ts): way 'game'.
ALTER TABLE award_voices DROP CONSTRAINT award_voices_source_check;
ALTER TABLE award_voices ADD CONSTRAINT award_voices_source_check CHECK (source IN ('page', 'site', 'bot', 'paste', 'couch', 'desk', 'self'));
DROP INDEX award_voices_one;
CREATE UNIQUE INDEX award_voices_one ON award_voices (season_id, award_key, source) WHERE couch_id IS NULL AND source <> 'self';
CREATE UNIQUE INDEX award_voices_self ON award_voices (season_id, award_key, by_user) WHERE source = 'self';

ALTER TABLE new_accounts DROP CONSTRAINT IF EXISTS new_accounts_way_check;
ALTER TABLE new_accounts ADD CONSTRAINT new_accounts_way_check CHECK (way IN ('password', 'google', 'letters', 'party', 'lobby', 'game'));
