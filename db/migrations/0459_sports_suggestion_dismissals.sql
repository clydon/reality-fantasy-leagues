-- Suggested on a league's This week (docs/PLAN-sport-show.md slice 5; docs/PLAN-casual-backend.md 3.6; casual-r1-spec.md "Suggested"):
-- at most two, each dismissible, so it never nags. A row a person and suggestion they've dismissed ("rivalry:<event>",
-- "call:<event>:<caller>", "season:<league>:<team>:<year>"): a dismissed one never shows again, on any device. A few a person a
-- week; the read takes the last 400 days', and nothing sweeps them.
CREATE TABLE IF NOT EXISTS sports_suggestion_dismissals (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  key text NOT NULL CHECK (length(key) <= 160),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);
