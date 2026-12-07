-- Early access's two questions (the user, 2026-12-07: "how did you find us, what show are you interested in creating a game
-- out of, so I can gauge interest and prep the app for their arrival"). Asked of an account still waiting to get in, before
-- first run tells it it's on the list (src/new/welcome/first-run.tsx); read on the desk's Waiting list and its tally
-- (src/lib/server/early-access.ts). One row an account; a change replaces it.
CREATE TABLE IF NOT EXISTS early_access_answers (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  -- The shows (or sports) they'd make a game of: the catalog's names or their own words.
  shows text[] NOT NULL,
  -- Where they heard about us: a key from src/lib/early-access.ts HEARD.
  heard text NOT NULL,
  -- "Somewhere else", in their words.
  heard_other text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
