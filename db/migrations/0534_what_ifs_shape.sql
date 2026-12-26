-- A season played back is drawn by the release that's live, whichever release made it (docs/PLAN-play.md, "Kept for everyone"; src/lib/server/what-ifs.ts).
--
-- `shape`: the number of a game's shape as a run's weeks were kept in it (src/lib/kept-pages.ts PAGE_READS.game). A run in the shape the live release draws is shown till that
-- release's own is in; before this only its own were, so the card stood empty after every release till they'd all been made again (the user, 2026-12-26: "it suddenly stopped
-- loading images"). Null: made before this was kept.
--
-- The shape has been 3 since release 5.23 (live 2026-12-26, 7:43 AM ET), so what's been made since is said to be. Safe to run twice; the release before it reads none of it.
ALTER TABLE what_ifs ADD COLUMN IF NOT EXISTS shape int;
UPDATE what_ifs SET shape = 3 WHERE shape IS NULL AND made_at >= '2026-12-26T12:43:00Z' AND made_at < '2026-12-31T00:00:00Z';
