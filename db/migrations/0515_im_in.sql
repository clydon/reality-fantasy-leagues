-- I'm in, for a game tonight (docs/design-round/league-games-spec.md, 8; src/lib/server/sports/watching.ts). The mark 0451 keeps says somebody's watching a
-- game now. One made before the game starts says they'll be there, which is only that until they open it once it's on: so it's kept with when it starts.
--
-- Safe to run twice, and with the release before this one still up: that one names the columns it writes, and never reads this.
ALTER TABLE sports_watching ADD COLUMN IF NOT EXISTS starts_at timestamptz;
