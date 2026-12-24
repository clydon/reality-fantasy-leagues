-- "If you like", put away (docs/PLAN-games-due.md; BACKLOG 869): this week's trivia or an episode's calls somebody tapped the × on, for that
-- round or that episode alone, on every phone of theirs. (An optional swap's is in waiver_runs_seen, by its game.) Additive, safe to run
-- twice; the release before it reads none of it. Not backed up: a seen mark.
--
--   what   "trivia:2026-12-21" (a week's round), "trivia:<season>:<episode>" (a batch's), "calls:6"
CREATE TABLE IF NOT EXISTS put_away (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  what TEXT NOT NULL CHECK (length(what) <= 90),
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, season_id, what)
);
