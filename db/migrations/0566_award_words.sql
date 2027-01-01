-- An award show's smaller questions, asked by our bot once the nominees are in (docs/PLAN-award-shows.md, section 3; src/lib/server/award-asks.ts): how likely each nominee is, the few short words a card says, and in the last
-- days what time it starts. Everything works without them. Additive.
--
--   award_reads   `chances`, `words` and `starts` are asked too; `tries`: how often, so none's asked for ever. `starts_at`: when the show starts, as whoever was asked said. A ballot locks then, so where that
--                 and the listing differ it's the earlier that goes on the night (air-hours.ts).
--   award_words   the words for one thing at one ceremony. `what`: an award (`key` is its own), a work (a film, a show, a song) or a person (`key` is their name, plain). `words`: an award's name in two
--                 or three words, a plain line on a work, what most people know a person from. `called`: an award's name as somebody would say it, whole. `about`: what it's for. `known`: how widely an award's known, 1 to 4.
--
--   game_answers  a ballot's one answer holds every award's pick, and the Golden Globes' 28 come to more than the 2,000 characters an answer could be: it wouldn't have been saved.
ALTER TABLE game_answers DROP CONSTRAINT game_answers_answer_check;
ALTER TABLE game_answers ADD CONSTRAINT game_answers_answer_check CHECK (octet_length(answer::text) <= 8000);

ALTER TABLE award_reads DROP CONSTRAINT award_reads_source_check;
ALTER TABLE award_reads ADD CONSTRAINT award_reads_source_check CHECK (source IN ('page', 'bot', 'paste', 'hand', 'chances', 'words', 'starts'));
ALTER TABLE award_reads ADD COLUMN tries INTEGER NOT NULL DEFAULT 0;
ALTER TABLE award_reads ADD COLUMN starts_at TIMESTAMPTZ;

CREATE TABLE award_words (
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  what TEXT NOT NULL CHECK (what IN ('award', 'work', 'person')),
  key TEXT NOT NULL,
  words TEXT NOT NULL DEFAULT '',
  called TEXT NOT NULL DEFAULT '',
  about TEXT NOT NULL DEFAULT '',
  known SMALLINT CHECK (known BETWEEN 1 AND 4),
  PRIMARY KEY (season_id, what, key)
);
