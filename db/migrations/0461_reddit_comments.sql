-- Reddit's threads kept for whoever watches later (docs/PLAN-live-view.md slice 3's stored copy): a thread's newest 100 comments are
-- all the API gives at once, so a game or an episode watched after its thread grew past that had nothing at its moment. Each read of
-- a thread someone's watching live is kept here (a busy game thread is ~10 comments in 20 s, so the copy is whole), and a thread
-- first read behind live is read once, whole (500 top-level comments, then the rest 100 at a time). Trimmed: a comment's id, time,
-- score, its text (600 characters at most) and its link; no usernames. Kept 3 days (nobody watches much past 48 hours: the reader
-- takes older rows away now and then), about 0.3 MB a thread.
CREATE TABLE IF NOT EXISTS reddit_threads (
  id text PRIMARY KEY CHECK (length(id) <= 20),
  sub text NOT NULL CHECK (length(sub) <= 24),
  title text NOT NULL CHECK (length(title) <= 320),
  backfilled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS reddit_comments (
  thread_id text NOT NULL REFERENCES reddit_threads(id) ON DELETE CASCADE,
  id text NOT NULL CHECK (length(id) <= 20),
  at timestamptz NOT NULL,
  score int NOT NULL DEFAULT 0,
  body text NOT NULL CHECK (length(body) <= 600),
  url text NOT NULL CHECK (length(url) <= 300),
  kept_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (thread_id, id)
);
CREATE INDEX IF NOT EXISTS reddit_comments_at ON reddit_comments (thread_id, at);
