-- A seat by its person's first name (the user, 2026-12-08: "Yes let's do display name", for the couch's own games "Yes", and "No last
-- names", "15 for display name"):
-- since src/lib/server/person-name.ts a new game's or a join's seat takes the person's first name (user.name's first word, at most 15
-- characters), where it took their username before. Here every game's seat that still carries its person's username (linked through
-- league_memberships.player_id) takes that first name, where it differs. A seat someone renamed,
-- a seat with nobody linked, and a computer player keep their names. Running it again changes nothing.
WITH fixed AS (
  SELECT l.id,
         jsonb_agg(
           CASE WHEN who.username IS NOT NULL AND p->>'name' = who.username AND who.first <> '' AND who.first <> who.username
                THEN jsonb_set(p, '{name}', to_jsonb(who.first)) ELSE p END
           ORDER BY e.ord) AS players,
         bool_or(who.username IS NOT NULL AND p->>'name' = who.username AND who.first <> '' AND who.first <> who.username) AS changed
    FROM leagues l
   CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(l.state->'players') = 'array' THEN l.state->'players' ELSE '[]'::jsonb END) WITH ORDINALITY AS e(p, ord)
    LEFT JOIN LATERAL (
      SELECT u.username, left(split_part(trim(COALESCE(u.name, '')), ' ', 1), 15) AS first
        FROM league_memberships m
        JOIN "user" u ON u.id = m.user_id
       WHERE m.league_id = l.id AND m.player_id = p->>'id'
       LIMIT 1
    ) who ON true
   WHERE jsonb_typeof(l.state->'players') = 'array'
   GROUP BY l.id
)
UPDATE leagues l
   SET state = jsonb_set(l.state, '{players}', f.players)
  FROM fixed f
 WHERE f.id = l.id AND f.changed;
