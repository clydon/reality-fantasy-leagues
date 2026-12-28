-- An account deleted for good, by whoever it is (src/lib/server/gone.ts; the user, 2026-12-27), and nobody else's night or table moved by it.
--
-- What somebody started for a couch was theirs by the database's own rule, and went with them: a call on the show with everybody's answers to it, a watch along others are in together, a round of
-- Take a sip with everybody's taps. It stays now, and nobody's named as having started it.
--   show_calls.made_by, sip_games.made_by, watch_sessions.started_by   null: somebody who's deleted their account
--
-- What somebody said happened can be what a game or a call was settled by. It stays without them: these three point at nobody any more, and a deleted account's are put under a name made up for that
-- deletion alone ("gone:<random>"), which says nothing of who it was and keeps two people's words two.
--   couch_answers.user_id, show_call_said.user_id, live_result_taps.user_id   (couch_words.said_by, 0472, never pointed at anybody)
--   couch_answers.ran, couch_words.ran   they ran the game as they went, so their word goes on settling it until whoever runs it now says otherwise
--
-- And where somebody was while they watched by themselves (Just me) isn't kept any more, not even as "a game" (server/visits.ts): the rows there are go.
--
-- The release before this one reads all of it as it did: it finds none of these empty till somebody's deleted. Safe to run twice.
ALTER TABLE show_calls ALTER COLUMN made_by DROP NOT NULL;
ALTER TABLE show_calls DROP CONSTRAINT IF EXISTS show_calls_made_by_fkey;
ALTER TABLE show_calls ADD CONSTRAINT show_calls_made_by_fkey FOREIGN KEY (made_by) REFERENCES "user"(id) ON DELETE SET NULL;
ALTER TABLE sip_games ALTER COLUMN made_by DROP NOT NULL;
ALTER TABLE sip_games DROP CONSTRAINT IF EXISTS sip_games_made_by_fkey;
ALTER TABLE sip_games ADD CONSTRAINT sip_games_made_by_fkey FOREIGN KEY (made_by) REFERENCES "user"(id) ON DELETE SET NULL;
ALTER TABLE watch_sessions ALTER COLUMN started_by DROP NOT NULL;
ALTER TABLE watch_sessions DROP CONSTRAINT IF EXISTS watch_sessions_started_by_fkey;
ALTER TABLE watch_sessions ADD CONSTRAINT watch_sessions_started_by_fkey FOREIGN KEY (started_by) REFERENCES "user"(id) ON DELETE SET NULL;

ALTER TABLE couch_answers DROP CONSTRAINT IF EXISTS couch_answers_user_id_fkey;
ALTER TABLE show_call_said DROP CONSTRAINT IF EXISTS show_call_said_user_id_fkey;
ALTER TABLE live_result_taps DROP CONSTRAINT IF EXISTS live_result_taps_user_id_fkey;
ALTER TABLE couch_answers ADD COLUMN IF NOT EXISTS ran BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE couch_words ADD COLUMN IF NOT EXISTS ran BOOLEAN NOT NULL DEFAULT false;

DELETE FROM user_steps WHERE step LIKE '/alone/%';
