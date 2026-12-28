-- Private lobbies (docs/PLAN-lobbies.md; src/lib/server/show-lobbies.ts, "a private one"): the same game as a public one's, with no bots, up to 25, and only by its letters (gameyourshow.com/KSRM).
--
-- private   nobody's shown one who hasn't its letters, and it's in none of the public ones' counts
-- host      who made it, who can take somebody out. Null: their account's gone, and it plays on
-- letters   four, with an S or a V in them, which a party's and a couch's never have (src/lib/letters.ts). They change as somebody's taken out, and stop working in time (null)
--
-- Somebody can be in a public Pick 3 and their friends' of the same episode, so a seat's one a person a kind only among the public ones, and so is which of its kind a lobby is.
-- It adds, and lets go of two rules the release before this one keeps to anyway. Safe to run twice.
ALTER TABLE lobbies ADD COLUMN IF NOT EXISTS private BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE lobbies ADD COLUMN IF NOT EXISTS host TEXT REFERENCES "user"(id) ON DELETE SET NULL;
ALTER TABLE lobbies ADD COLUMN IF NOT EXISTS letters TEXT CHECK (letters ~ '^[A-Z]{4}$');
ALTER TABLE lobby_seats ADD COLUMN IF NOT EXISTS private BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS lobbies_letters ON lobbies (letters);
CREATE UNIQUE INDEX IF NOT EXISTS lobbies_nth ON lobbies (season_id, episode, kind, n) WHERE NOT private;
CREATE UNIQUE INDEX IF NOT EXISTS lobby_seats_one ON lobby_seats (user_id, season_id, episode, kind) WHERE NOT private;
CREATE INDEX IF NOT EXISTS lobbies_episode ON lobbies (season_id, episode);
CREATE INDEX IF NOT EXISTS lobby_seats_episode ON lobby_seats (season_id, episode);
CREATE INDEX IF NOT EXISTS lobby_seats_user ON lobby_seats (user_id, season_id, episode);
ALTER TABLE lobbies DROP CONSTRAINT IF EXISTS lobbies_season_id_episode_kind_n_key;
ALTER TABLE lobby_seats DROP CONSTRAINT IF EXISTS lobby_seats_user_id_season_id_episode_kind_key;
