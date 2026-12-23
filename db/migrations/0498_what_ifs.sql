-- What if you'd played it (docs/PLAN-play.md, "Kept for everyone"; src/lib/server/what-ifs.ts).
--
-- A season played back by the engine as one kind of game, for a couch of this many: one run each, the furthest anyone has seen. It names
-- nobody (its people are seats, filled in as it's read) and is cut at the reader's own mark. Made again whenever it's behind, or when the
-- release's engine isn't the one that made it, so losing the table loses nothing. `happens`: the episode by which something has happened in
-- it (somebody's out, or the points aren't level at nothing); null: nothing has. `why`: this kind doesn't play on this season.
--
-- Safe to run twice; the release before it reads none of it.
CREATE TABLE IF NOT EXISTS what_ifs (
  season_id uuid NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  base text NOT NULL,
  seats int NOT NULL CHECK (seats BETWEEN 1 AND 6),
  through int NOT NULL,
  picture text,
  happens int,
  why text,
  engine text NOT NULL,
  run bytea,
  made_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, base, seats)
);
