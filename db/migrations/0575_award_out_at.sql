-- When a nominee was taken off the list (docs/PLAN-award-shows.md, section 6): an award somebody leaves goes to its favorite as it stood when picks closed, so one a person takes out after
-- that mustn't hand it to the next.
ALTER TABLE award_nominees ADD COLUMN IF NOT EXISTS out_at TIMESTAMPTZ;
