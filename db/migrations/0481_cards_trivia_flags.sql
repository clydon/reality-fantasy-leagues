-- docs/PLAN-settle-once.md step 3, the hub's standings: what a card's making reads that 0480 doesn't listen to, found by the hub's audit
-- (Appendix A's table, "the hub's rows"). A game of questions asks the season's trivia (answer-points.ts serverFacts, trivia-key.ts
-- triviaKeyFor), whose key leaves out a question an admin pulled: a flag on it by someone who's an admin (ADMIN_PULLED). A flag, and
-- whether its flagger is an admin, move the question's season. Home's cards read the same key while a game is settled first (a computer
-- player's answers wait on it: bots.ts botsDue), so this is theirs too. 0480 is on production and stays as it is: this only adds.
-- Every trigger here is named cards_* with a cards_* function, so 0480's way back (cards_versions) turns them off and on with its own.
-- They move seasons through cards_bump_seasons, so their moves are made at the commit in 0480's one order (games, seasons, people).

-- A flag on a trivia question: the question's season. Its time rewritten moves nothing; moved to another question or person, both.
-- (A question deleted takes its flags with it, and moves its season itself: 0480's trivia_questions trigger.)
CREATE OR REPLACE FUNCTION cards_trivia_flag() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM cards_bump_seasons(ARRAY(SELECT q.season_id FROM trivia_questions q WHERE q.id = OLD.question_id));
  END IF;
  IF TG_OP <> 'DELETE' THEN
    PERFORM cards_bump_seasons(ARRAY(SELECT q.season_id FROM trivia_questions q WHERE q.id = NEW.question_id));
  END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS cards_bump ON trivia_flags;
CREATE TRIGGER cards_bump AFTER INSERT OR DELETE ON trivia_flags FOR EACH ROW EXECUTE FUNCTION cards_trivia_flag();
DROP TRIGGER IF EXISTS cards_bump_moved ON trivia_flags;
CREATE TRIGGER cards_bump_moved AFTER UPDATE ON trivia_flags FOR EACH ROW
  WHEN ((OLD.question_id, OLD.user_id) IS DISTINCT FROM (NEW.question_id, NEW.user_id)) EXECUTE FUNCTION cards_trivia_flag();

-- Someone made an admin, or no longer one: the seasons of the questions they've flagged (their flags pull a question, or stop pulling it).
-- This puts "user" in 0480's way back (cards_versions takes every table with a cards_* trigger at once, NOWAIT). The app writes an
-- account's row only on an admin's act or an approval (desk-person-actions.ts, couch-joins.ts; sign-ins write sessions), so a write
-- seldom holds it, and card-switch.ts switchVersions tries again for about half a minute when one does (the sports review's finding 7).
CREATE OR REPLACE FUNCTION cards_flagger_role() RETURNS trigger AS $$
BEGIN
  PERFORM cards_bump_seasons(ARRAY(SELECT DISTINCT q.season_id FROM trivia_flags f JOIN trivia_questions q ON q.id = f.question_id WHERE f.user_id = NEW.id));
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS cards_bump_role ON "user";
CREATE TRIGGER cards_bump_role AFTER UPDATE OF role ON "user" FOR EACH ROW
  WHEN (OLD.role IS DISTINCT FROM NEW.role) EXECUTE FUNCTION cards_flagger_role();
