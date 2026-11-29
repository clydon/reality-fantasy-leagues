-- A kept thread read only as far as someone's got (docs/PLAN-live-view.md slice 3's stored copy; the user, 2026-11-29: read on demand,
-- pause when nobody's watching). Reddit reads a thread in order only, in pieces, so a later watch reads it from its oldest one piece at
-- a time, just ahead of whoever's furthest in, and stops when nobody asks. `more_ids`: the top-level comments still to read, in order
-- (Reddit's "more" stub, 100 a request); `read_to`: the newest comment the in-order read has reached. Both null before the first
-- read; backfilled_at is set once there's nothing more to read.
ALTER TABLE reddit_threads ADD COLUMN IF NOT EXISTS more_ids text[];
ALTER TABLE reddit_threads ADD COLUMN IF NOT EXISTS read_to timestamptz;
