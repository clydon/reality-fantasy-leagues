-- Reddit threads someone pasted (the user, 2026-12-09: "Says there isn't a reddit thread. Definitely is. We should have a way to
-- manually enter in one. Or two if opposing teams for sports"). The finder (src/lib/server/reddit.ts) can miss a thread: Reddit's
-- search lags a new post, a title can be worded its own way. A pasted thread stands for its subreddit on that episode or game, for
-- everyone watching it; the finder still fills the other subreddits. `key`: an episode's `ep:<season>:<n>`, a game's
-- `game:<league>:<TEAM,TEAM>:<start, whole minutes>` (/api/reddit/pick). At most two a key (the route's rule). Who pasted is kept,
-- and kept 30 days.
CREATE TABLE IF NOT EXISTS reddit_picks (
  key text NOT NULL CHECK (length(key) <= 120),
  sub text NOT NULL CHECK (length(sub) <= 24),
  thread_id text NOT NULL CHECK (length(thread_id) <= 20),
  title text NOT NULL CHECK (length(title) <= 320),
  url text NOT NULL CHECK (length(url) <= 300),
  set_by text REFERENCES "user"(id) ON DELETE SET NULL,
  set_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (key, sub)
);
CREATE INDEX IF NOT EXISTS reddit_picks_set_at ON reddit_picks (set_at);
