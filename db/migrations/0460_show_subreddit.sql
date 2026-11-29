-- A show's subreddit (docs/PLAN-live-view.md slices 3-4, Reddit for shows): where its episode discussion threads are ("Survivor 51 | E10
-- | Eastern Time Discussion" in r/survivor), so the watch along's line can bring an episode's live thread a comment at a time at its
-- moment. Set on the desk's show page (About the show › Reddit); null: no Reddit for the show. The name alone, no "r/".
ALTER TABLE shows ADD COLUMN IF NOT EXISTS subreddit text CHECK (subreddit IS NULL OR subreddit ~ '^[A-Za-z0-9_]{2,21}$');
