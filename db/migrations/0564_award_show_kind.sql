-- An award show is a kind of show of its own (docs/PLAN-award-shows.md, section 3), and getting one ready has a step of its own: who's nominated. Both checks only let one more word in; nothing that's
-- here changes. (A rulebook's kind stays what it was: an award show's is a talk show's, one night that nobody leaves. Shows that were added as talk shows move over by themselves, the first time the
-- daily listings job runs: src/lib/server/awards.ts moveOver.)
ALTER TABLE shows DROP CONSTRAINT IF EXISTS shows_kind_check;
ALTER TABLE shows ADD CONSTRAINT shows_kind_check CHECK (kind IN ('competition', 'series', 'talk', 'sport', 'awards'));

ALTER TABLE season_fills DROP CONSTRAINT IF EXISTS season_fills_step_check;
ALTER TABLE season_fills ADD CONSTRAINT season_fills_step_check CHECK (step IN ('rules', 'scores', 'cast', 'nominees', 'episodes'));
