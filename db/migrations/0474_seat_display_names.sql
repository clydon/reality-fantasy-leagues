-- A seat by its person's display name (the user, 2026-12-08: "Yes let's do display name", and for the couch's own games, "Yes"):
-- since src/lib/server/person-name.ts a new game's or a join's seat takes the person's display name (user.name, set at sign-up,
-- defaulting to the username), where it took their username before. Here every game's seat that still carries its person's username
-- (linked through league_memberships.player_id) takes their display name, where they have one that differs. A seat someone renamed,
-- a seat with nobody linked, and a computer player keep their names. Running it again changes nothing.
WITH fixed AS (
  SELECT l.id,
         jsonb_agg(
           CASE WHEN who.username IS NOT NULL AND p->>'name' = who.username AND NULLIF(trim(who.name), '') IS NOT NULL AND trim(who.name) <> who.username
                THEN jsonb_set(p, '{name}', to_jsonb(trim(who.name))) ELSE p END
           ORDER BY e.ord) AS players,
         bool_or(who.username IS NOT NULL AND p->>'name' = who.username AND NULLIF(trim(who.name), '') IS NOT NULL AND trim(who.name) <> who.username) AS changed
    FROM leagues l
   CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(l.state->'players') = 'array' THEN l.state->'players' ELSE '[]'::jsonb END) WITH ORDINALITY AS e(p, ord)
    LEFT JOIN LATERAL (
      SELECT u.username, u.name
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
