-- When something a person had been shown is hidden from them again (docs/PLAN-speed.md step 2): their phone keeps a show's pages to open
-- them at once, and what it kept may say more than they may now be told. A row each time; the phone keeps how many there were with the
-- pages, and a page kept under another count is never shown (src/new/kept-reads.tsx; read with the signed-in layout's own reads:
-- src/lib/server/own-face.ts). Triggers, so every way a mark goes back counts, on any device: where you are moved back, a game started or
-- joined at your own pace behind where you'd got to, results set to wait, sports scores held again, a sports game hidden again or being
-- recorded. A mark moving on never counts.
--
-- Rows added, never one number moved on: a transaction hiding things from several people holds nobody's row for another to wait on
-- (card-deadlocks.js: a counter deadlocked two games moving the same people in opposite orders). Counted, not the newest id: two
-- transactions' ids can commit out of order. No foreign key, so a person's going can take their rows with them in any order. Nothing to
-- back up: a restored database starts again at none, and every phone forgets once. A few rows a person a season.
-- Safe to run twice.
CREATE TABLE IF NOT EXISTS user_hidden_again (
  user_id text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_hidden_again_user ON user_hidden_again (user_id);

CREATE OR REPLACE FUNCTION hidden_again() RETURNS trigger AS $$
DECLARE
  r RECORD;
BEGIN
  IF TG_OP = 'DELETE' THEN r := OLD; ELSE r := NEW; END IF;
  IF r.user_id IS NOT NULL THEN
    INSERT INTO user_hidden_again (user_id) VALUES (r.user_id);
  END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;

-- Where you are, and this season's own When results show. (Early results seen are a mark too, cleared as the mark passes them.)
DROP TRIGGER IF EXISTS hidden_again ON show_follows;
CREATE TRIGGER hidden_again AFTER UPDATE ON show_follows FOR EACH ROW
  WHEN (GREATEST(NEW.seen_through, COALESCE(NEW.early_seen, 0)) < GREATEST(OLD.seen_through, COALESCE(OLD.early_seen, 0))
        OR (NEW.results IS DISTINCT FROM OLD.results AND NEW.results IS DISTINCT FROM 'now'))
  EXECUTE FUNCTION hidden_again();
DROP TRIGGER IF EXISTS hidden_again_gone ON show_follows;
CREATE TRIGGER hidden_again_gone AFTER DELETE ON show_follows FOR EACH ROW WHEN (OLD.seen_through > 0 OR OLD.results = 'now')
  EXECUTE FUNCTION hidden_again();

-- The account's When results show, and Sports scores.
DROP TRIGGER IF EXISTS hidden_again ON user_settings;
CREATE TRIGGER hidden_again AFTER UPDATE ON user_settings FOR EACH ROW
  WHEN ((OLD.show_results_immediately AND NOT NEW.show_results_immediately) OR (NEW.hide_sports_scores AND NOT OLD.hide_sports_scores))
  EXECUTE FUNCTION hidden_again();
DROP TRIGGER IF EXISTS hidden_again_gone ON user_settings;
CREATE TRIGGER hidden_again_gone AFTER DELETE ON user_settings FOR EACH ROW WHEN (OLD.show_results_immediately OR NOT OLD.hide_sports_scores)
  EXECUTE FUNCTION hidden_again();

-- A seat's own mark: moved back, or given where there was none (a game taken to your own pace holds its season back with it: guard.ts).
DROP TRIGGER IF EXISTS hidden_again ON league_memberships;
CREATE TRIGGER hidden_again AFTER UPDATE ON league_memberships FOR EACH ROW
  WHEN (NEW.results_seen_through < OLD.results_seen_through OR (OLD.results_seen_through IS NULL) <> (NEW.results_seen_through IS NULL)
        OR OLD.user_id IS DISTINCT FROM NEW.user_id)
  EXECUTE FUNCTION hidden_again();
DROP TRIGGER IF EXISTS hidden_again_new ON league_memberships;
CREATE TRIGGER hidden_again_new AFTER INSERT ON league_memberships FOR EACH ROW WHEN (NEW.results_seen_through IS NOT NULL)
  EXECUTE FUNCTION hidden_again();

-- A sports game: hidden again (its 60-day clearing out isn't), or being recorded.
DROP TRIGGER IF EXISTS hidden_again ON sports_shown;
CREATE TRIGGER hidden_again AFTER DELETE ON sports_shown FOR EACH ROW WHEN (OLD.shown_at > now() - interval '55 days')
  EXECUTE FUNCTION hidden_again();
DROP TRIGGER IF EXISTS hidden_again ON sports_recordings;
CREATE TRIGGER hidden_again AFTER INSERT ON sports_recordings FOR EACH ROW EXECUTE FUNCTION hidden_again();
