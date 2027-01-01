-- "Not this one" on a nominee's picture (docs/PLAN-award-shows.md, section 3; src/lib/server/award-facts.ts). Additive.
--
--   award_facts   `not_these`: pictures of theirs somebody at the desk said no to, by file name. It's on the card and not the nominee, so it holds for everybody and for every award show they're ever in, and a card asked
--                 again keeps it.
--   award_words   who sings a song from a film: 'song', by the song's name, plain.
ALTER TABLE award_facts ADD COLUMN not_these TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE award_words DROP CONSTRAINT award_words_what_check;
ALTER TABLE award_words ADD CONSTRAINT award_words_what_check CHECK (what IN ('award', 'work', 'person', 'song'));
