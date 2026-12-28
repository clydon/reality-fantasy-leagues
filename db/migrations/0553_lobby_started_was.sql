-- How far somebody was on the show as they came into a lobby they've started and left since (0552 lobby_started), as their seat had it (0546 lobby_seats.was). Once somebody's started an episode its other games
-- are closed to them, and it's by this that whoever had seen it before they ever came in is told from them: they can play any of them, and count toward nobody's share. It only adds. Safe to run twice.
ALTER TABLE lobby_started ADD COLUMN IF NOT EXISTS was INTEGER NOT NULL DEFAULT 0;
