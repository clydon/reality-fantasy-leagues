-- A game's own link (docs/PLAN-ways-in.md, slice 1b; src/lib/server/game-invites.ts): six letters that lead to one game, and to nothing else of its
-- couch's. In a table of their own, so whatever reads a couch's codes (couch_invites, leagues.join_code) finds no such code there, and never a way onto
-- the couch.
--
-- game_invites.created_by: whose link it is, one a person a game. It works while they're on the game's couch: somebody only in the game brings nobody in.
-- game_invites.expires_at: when it was stopped; null while it works.
-- league_memberships.invited_by: whose link somebody came into the game by. It says who to tell, and later who to ask about them; nothing's decided by it.
-- game_join_requests.code: the link they asked by, who aren't on the couch: where a yes sends them.
--
-- It only adds: the release before it names the columns it writes, and never reads these. Safe to run twice.
CREATE TABLE IF NOT EXISTS game_invites (
  code TEXT PRIMARY KEY,
  league_id UUID NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  created_by TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_game_invites_league ON game_invites (league_id, created_by);
ALTER TABLE league_memberships ADD COLUMN IF NOT EXISTS invited_by TEXT REFERENCES "user"(id) ON DELETE SET NULL;
ALTER TABLE game_join_requests ADD COLUMN IF NOT EXISTS code TEXT;
