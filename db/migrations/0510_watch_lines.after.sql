-- What was typed in a watch along, brought into chat_messages (0510_lines_know_their_place.sql) with its own id, minute and time: a phone that has
-- it open asks for what's been written since it last looked, so a fresh time would hand it the whole night again. A GIF's text is "GIF", as in
-- Chat. The quick reactions, shown to nobody since the split, stay where they are, and so does this table, for two releases.
--
-- After the switch (deploy.sh; db/migrate.js): the release before reads chat_messages as Chat alone, and would list these there by their date. And
-- a line said while that release was still answering is in its table by then, so it comes too. Safe to run twice.
--
-- What somebody said watching privately, or on a show that isn't on theirs, was theirs alone ("what you say stays yours"), kept to them only as it
-- was read. Here it's on no couch, as it's written from now on (watch-along.ts sayAt), so letting the couch see the show later tells it nothing.

-- Up again after a rollback (scripts/server/talk-back.sh put these away, and into the old table, for the release before): back as they were, but for
-- any taken back meanwhile.
DELETE FROM chat_messages c WHERE c.type = 'system' AND c.said_in IN ('watch', 'note') AND NOT EXISTS (SELECT 1 FROM watch_reactions r WHERE r.id = c.id);
UPDATE chat_messages SET type = 'message' WHERE type = 'system' AND said_in IN ('watch', 'note');

INSERT INTO chat_messages (id, couch_id, season_id, user_id, author_name, type, text, gif, author_seen, episode, at_ms, said_in, created_at)
SELECT r.id, CASE WHEN EXISTS (SELECT 1 FROM show_follows f WHERE f.user_id = r.user_id AND f.season_id = r.season_id AND f.following AND NOT f.private) THEN r.couch_id END, r.season_id, r.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), NULLIF(trim(u.username), ''), 'Someone'), ' ', 1), 15),
       'message', COALESCE(r.text, 'GIF'), r.gif, r.episode, r.episode, r.runtime_ms, CASE r.kind WHEN 'note' THEN 'note' ELSE 'watch' END, r.created_at
  FROM watch_reactions r JOIN "user" u ON u.id = r.user_id
 WHERE r.kind IN ('text', 'note', 'gif')
ON CONFLICT (id) DO NOTHING;
