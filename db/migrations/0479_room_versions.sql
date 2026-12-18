-- Live nights (docs/PLAN-settle-once.md step 4a): one cheap ask for the night in place of the watch along's polls. A room is a couch
-- on a season; its version moves whenever something a watch along shows is written there: what's said (watch_reactions), called
-- (show_calls and their answers), scored (live_results and their taps and marks), said in the show's chat (the badge), and who's on
-- (a watch along starting, pausing, moving, joining or leaving; never a heartbeat, which only moves seen_at). A phone asks for the
-- version every few seconds (one indexed row) and reads the night again only when it moves, or when its clock reaches the next
-- moment the reads said something already said is due (their `next`).
--
-- The season's own row (couch_id all zeros) moves for what reaches every couch on it: research's results (season_decisions), and,
-- once research is in for an episode, any couch's scoring (marks from outside your couch time research's results: W6).
-- A solo watcher's rows (no couch) move nothing: nobody else reads them, and their own phone knows what it wrote.
CREATE TABLE IF NOT EXISTS room_versions (
  season_id UUID NOT NULL,
  couch_id UUID NOT NULL,
  v BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (season_id, couch_id)
);

CREATE OR REPLACE FUNCTION room_bump(s UUID, c UUID) RETURNS void AS $$
BEGIN
  IF s IS NULL OR c IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO room_versions (season_id, couch_id, v) VALUES (s, c, 1)
  ON CONFLICT (season_id, couch_id) DO UPDATE SET v = room_versions.v + 1;
END
$$ LANGUAGE plpgsql;

-- The season's own row: research's results, and scoring once research is in.
CREATE OR REPLACE FUNCTION room_bump_season(s UUID) RETURNS void AS $$
BEGIN
  PERFORM room_bump(s, '00000000-0000-0000-0000-000000000000'::uuid);
END
$$ LANGUAGE plpgsql;

-- Rows that carry their season and couch.
CREATE OR REPLACE FUNCTION room_bump_row() RETURNS trigger AS $$
DECLARE
  r RECORD;
BEGIN
  IF TG_OP = 'DELETE' THEN r := OLD; ELSE r := NEW; END IF;
  -- The show's chat only (a league's chat has no season): a show chat's row carries both.
  IF TG_TABLE_NAME = 'chat_messages' AND (r.season_id IS NULL OR r.couch_id IS NULL) THEN
    RETURN NULL;
  END IF;
  PERFORM room_bump(r.season_id, r.couch_id);
  IF TG_OP = 'UPDATE' AND (OLD.season_id IS DISTINCT FROM NEW.season_id OR OLD.couch_id IS DISTINCT FROM NEW.couch_id) THEN
    PERFORM room_bump(OLD.season_id, OLD.couch_id);
  END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS room_bump ON watch_reactions;
CREATE TRIGGER room_bump AFTER INSERT OR UPDATE OR DELETE ON watch_reactions FOR EACH ROW EXECUTE FUNCTION room_bump_row();
DROP TRIGGER IF EXISTS room_bump ON show_calls;
CREATE TRIGGER room_bump AFTER INSERT OR UPDATE OR DELETE ON show_calls FOR EACH ROW EXECUTE FUNCTION room_bump_row();
DROP TRIGGER IF EXISTS room_bump ON chat_messages;
CREATE TRIGGER room_bump AFTER INSERT OR UPDATE OR DELETE ON chat_messages FOR EACH ROW EXECUTE FUNCTION room_bump_row();

-- A watch along's session: its clock moving (start, pause, an ad break, a jump, together's version), never only its updated_at.
DROP TRIGGER IF EXISTS room_bump ON watch_sessions;
CREATE TRIGGER room_bump AFTER INSERT OR DELETE ON watch_sessions FOR EACH ROW EXECUTE FUNCTION room_bump_row();
DROP TRIGGER IF EXISTS room_bump_moved ON watch_sessions;
CREATE TRIGGER room_bump_moved AFTER UPDATE ON watch_sessions FOR EACH ROW
  WHEN (OLD.clock_ms IS DISTINCT FROM NEW.clock_ms OR OLD.running_since IS DISTINCT FROM NEW.running_since OR OLD.ad IS DISTINCT FROM NEW.ad
        OR OLD.mode IS DISTINCT FROM NEW.mode OR OLD.version IS DISTINCT FROM NEW.version OR OLD.episode IS DISTINCT FROM NEW.episode
        OR OLD.season_id IS DISTINCT FROM NEW.season_id OR OLD.couch_id IS DISTINCT FROM NEW.couch_id)
  EXECUTE FUNCTION room_bump_row();

-- Who's in a session: joining and leaving, never the heartbeat (seen_at).
CREATE OR REPLACE FUNCTION room_bump_person() RETURNS trigger AS $$
DECLARE
  sid UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN sid := OLD.session_id; ELSE sid := NEW.session_id; END IF;
  PERFORM room_bump(s.season_id, s.couch_id) FROM watch_sessions s WHERE s.id = sid;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS room_bump ON watch_session_people;
CREATE TRIGGER room_bump AFTER INSERT OR DELETE ON watch_session_people FOR EACH ROW EXECUTE FUNCTION room_bump_person();
DROP TRIGGER IF EXISTS room_bump_moved ON watch_session_people;
CREATE TRIGGER room_bump_moved AFTER UPDATE ON watch_session_people FOR EACH ROW
  WHEN (OLD.left_at IS DISTINCT FROM NEW.left_at OR OLD.session_id IS DISTINCT FROM NEW.session_id)
  EXECUTE FUNCTION room_bump_person();

-- A call's answers and what was said of it: the call's room.
CREATE OR REPLACE FUNCTION room_bump_call() RETURNS trigger AS $$
DECLARE
  cid UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN cid := OLD.call_id; ELSE cid := NEW.call_id; END IF;
  PERFORM room_bump(c.season_id, c.couch_id) FROM show_calls c WHERE c.id = cid;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS room_bump ON show_call_answers;
CREATE TRIGGER room_bump AFTER INSERT OR UPDATE OR DELETE ON show_call_answers FOR EACH ROW EXECUTE FUNCTION room_bump_call();
DROP TRIGGER IF EXISTS room_bump ON show_call_said;
CREATE TRIGGER room_bump AFTER INSERT OR UPDATE OR DELETE ON show_call_said FOR EACH ROW EXECUTE FUNCTION room_bump_call();

-- Scoring: the couch's room, and the season's once research is in for the episode (others' marks then time research's results).
CREATE OR REPLACE FUNCTION room_bump_result(rid UUID) RETURNS void AS $$
DECLARE
  r RECORD;
BEGIN
  SELECT season_id, couch_id, episode INTO r FROM live_results WHERE id = rid;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  PERFORM room_bump(r.season_id, r.couch_id);
  IF EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = r.season_id AND d.episode_number = r.episode AND d.status = 'accepted'
             AND d.kind IN ('event', 'elimination', 'noexit')) THEN
    PERFORM room_bump_season(r.season_id);
  END IF;
END
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION room_bump_results() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM room_bump(OLD.season_id, OLD.couch_id);
    PERFORM room_bump_season(OLD.season_id);
  ELSE
    PERFORM room_bump_result(NEW.id);
  END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS room_bump ON live_results;
CREATE TRIGGER room_bump AFTER INSERT OR UPDATE OR DELETE ON live_results FOR EACH ROW EXECUTE FUNCTION room_bump_results();

CREATE OR REPLACE FUNCTION room_bump_tap() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM room_bump_result(OLD.result_id);
  ELSE
    PERFORM room_bump_result(NEW.result_id);
  END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS room_bump ON live_result_taps;
CREATE TRIGGER room_bump AFTER INSERT OR UPDATE OR DELETE ON live_result_taps FOR EACH ROW EXECUTE FUNCTION room_bump_tap();
DROP TRIGGER IF EXISTS room_bump ON live_result_marks;
CREATE TRIGGER room_bump AFTER INSERT OR UPDATE OR DELETE ON live_result_marks FOR EACH ROW EXECUTE FUNCTION room_bump_tap();

-- Research's results reach every couch on the season.
CREATE OR REPLACE FUNCTION room_bump_decision() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM room_bump_season(OLD.season_id);
  ELSE
    PERFORM room_bump_season(NEW.season_id);
    IF TG_OP = 'UPDATE' AND OLD.season_id IS DISTINCT FROM NEW.season_id THEN
      PERFORM room_bump_season(OLD.season_id);
    END IF;
  END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS room_bump ON season_decisions;
CREATE TRIGGER room_bump AFTER INSERT OR UPDATE OR DELETE ON season_decisions FOR EACH ROW EXECUTE FUNCTION room_bump_decision();
