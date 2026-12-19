-- Score it, typed (docs/design-round/watch-show-intent.md section 5; the round of 2026-12-11, .session-loop/inputs/score-it/): a couch
-- note, a moment no game tracks ("Jelly cried") said in the watch along at its moment. It never scores and is no result: it reaches the
-- couch as a comment does (at their own moment, 30 s after it), as a line of its own in the chat and a pin on the bar. Its words are its
-- text, so a note keeps a text as a comment does.
ALTER TABLE watch_reactions DROP CONSTRAINT IF EXISTS watch_reactions_kind_check;
ALTER TABLE watch_reactions ADD CONSTRAINT watch_reactions_kind_check CHECK (kind IN ('text', 'gif', 'note', 'fire', 'laugh', 'eye', 'crown'));
ALTER TABLE watch_reactions DROP CONSTRAINT IF EXISTS watch_reactions_check;
ALTER TABLE watch_reactions ADD CONSTRAINT watch_reactions_check CHECK ((kind IN ('text', 'note')) = (text IS NOT NULL));
