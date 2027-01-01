-- An award show's films and shows are asked about by themselves, and who each person said deserved an award is kept (docs/PLAN-award-shows.md, sections 3 and 5). Additive.
--
--   award_reads      `lines` is asked too: a line on each film and show, sixteen at a time, each searched for.
--   award_words      `asked`, `said_at`: how often a thing's been asked about, and when last. One nobody could say a true line on ('' in `words`) is asked once more a week later, and never again.
--   award_deserved   who somebody said should have had an award, once it's been given: one tap after a winner, no points. Theirs wherever they play, so it's by person and not by game.
ALTER TABLE award_reads DROP CONSTRAINT award_reads_source_check;
ALTER TABLE award_reads ADD CONSTRAINT award_reads_source_check CHECK (source IN ('page', 'bot', 'paste', 'hand', 'chances', 'words', 'lines', 'starts'));

ALTER TABLE award_words ADD COLUMN asked SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE award_words ADD COLUMN said_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE TABLE award_deserved (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  season_id UUID NOT NULL,
  award_key TEXT NOT NULL,
  key TEXT NOT NULL,
  said_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, season_id, award_key),
  FOREIGN KEY (season_id, award_key, key) REFERENCES award_nominees(season_id, award_key, key) ON DELETE CASCADE
);
