-- Channels, the new hub (docs/PLAN-hub.md, slice 1).
--
-- show_follows.seen_at: when someone's mark last moved on. updated_at can't say it: following a show, hiding it, answering a question and
-- every other change of the row move that too, so "Riley just watched" would follow someone hiding a show. Set by a trigger, so every way a
-- mark moves on counts (a reveal, a watch along, I've seen it, a sport's own pace). It says someone watched, so it stays empty where that
-- isn't what happened:
--   a mark that keeps up by itself (keep_up 'auto': it moves the minute an episode starts, watched or not);
--   a show being put on someone's list, in its first ten minutes (Add asks how far they are: that's where they'd got to, not tonight);
--   a mark moved back (it was wrong: nothing was watched).
-- Filled in from updated_at for the marks there are, the nearest thing kept.
--
-- user_settings.hub: which hub this person sees. 'channels', or null for today's Home; nobody's is set here.
--
-- Safe to run twice; the release before it reads neither.
ALTER TABLE show_follows ADD COLUMN IF NOT EXISTS seen_at timestamptz;
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS hub text;
ALTER TABLE user_settings DROP CONSTRAINT IF EXISTS user_settings_hub_check;
ALTER TABLE user_settings ADD CONSTRAINT user_settings_hub_check CHECK (hub IN ('channels'));

-- A mark's own version (0480) moves with the mark; when it moved is nothing a card shows. Before the fill below, so it makes no card again.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'cards_bump_row') THEN
    DROP TRIGGER IF EXISTS cards_bump ON show_follows;
    CREATE TRIGGER cards_bump AFTER INSERT OR UPDATE OR DELETE ON show_follows FOR EACH ROW
      EXECUTE FUNCTION cards_bump_row('follow', 'updated_at', 'nudge_off_at', 'seen_at');
  END IF;
END
$$;

UPDATE show_follows SET seen_at = updated_at WHERE seen_at IS NULL AND seen_through > 0 AND keep_up <> 'auto';

CREATE OR REPLACE FUNCTION mark_moved() RETURNS trigger AS $$
BEGIN
  NEW.seen_at := CASE WHEN NEW.seen_through > OLD.seen_through AND NEW.keep_up <> 'auto' AND NEW.created_at < now() - interval '10 minutes' THEN now() END;
  RETURN NEW;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS mark_moved ON show_follows;
CREATE TRIGGER mark_moved BEFORE UPDATE OF seen_through ON show_follows FOR EACH ROW
  WHEN (NEW.seen_through IS DISTINCT FROM OLD.seen_through)
  EXECUTE FUNCTION mark_moved();
