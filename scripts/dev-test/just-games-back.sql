-- Whoever was left with just their games and is on that couch again without anybody asking them (docs/PLAN-ways-in.md, "If the release before 1a comes back").
-- None, while the release that's up is 1a or after. Read only: by role, never by name.
SELECT a.created_at AS left_at, m.joined_at AS back_at, m.via, m.role
  FROM admin_changes a JOIN couch_members m ON m.couch_id::text = a.entity_id AND m.user_id = a.after->>'userId'
 WHERE a.entity = 'couch' AND a.action = 'just-games' AND a.undone_at IS NULL
 ORDER BY a.created_at DESC;
