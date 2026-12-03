-- A group's colour from its name (the user, 2026-12-03: "the colors should automatically be set if the team name has a color
-- within its name"): a group made before src/lib/game/group-colour.js took the palette's next colour, so The Challenge's Blue Team
-- drew teal and its Gray Team purple. Here every game's groups whose name says a colour and whose colour is still one the palette
-- handed out (state-logic.js PALETTE: never one someone picked by hand, as far as can be told) take their name's colour. The words
-- and colours are group-colour.js's as of this migration (a copy: that file can change after). A whole word or its plural, the
-- first one in the name. Running it again changes nothing.
WITH words(word, hex) AS (
  VALUES
    ('red', '#d4483f'), ('crimson', '#c23a48'), ('scarlet', '#d4403a'), ('maroon', '#8a3040'), ('orange', '#e0803a'), ('yellow', '#e3c13b'),
    ('gold', '#d1a33a'), ('golden', '#d1a33a'), ('brown', '#8f6040'), ('green', '#4fa35a'), ('emerald', '#3a9e6e'), ('lime', '#9cc23f'), ('teal', '#3fa89c'),
    ('turquoise', '#3fc1c0'), ('aqua', '#3fc1c0'), ('cyan', '#3fc1d0'), ('blue', '#4a86d8'), ('navy', '#34508f'), ('indigo', '#5a5fc0'),
    ('purple', '#9064c4'), ('violet', '#9a6ad0'), ('magenta', '#c8509e'), ('pink', '#e070a8'), ('black', '#3a3a42'), ('white', '#ececf0'),
    ('gray', '#8b9099'), ('grey', '#8b9099'), ('silver', '#b9bec7')
),
fixed AS (
  SELECT l.id,
         jsonb_agg(
           CASE WHEN m.hex IS NOT NULL AND lower(t->>'color') = ANY (ARRAY['#45a89a','#d9704a','#a76bb0','#5089c4','#86a34c','#c99a3e','#b0563f','#6b8fc9'])
                THEN jsonb_set(t, '{color}', to_jsonb(m.hex)) ELSE t END
           ORDER BY e.ord) AS tribes,
         bool_or(m.hex IS NOT NULL AND lower(t->>'color') = ANY (ARRAY['#45a89a','#d9704a','#a76bb0','#5089c4','#86a34c','#c99a3e','#b0563f','#6b8fc9'])) AS changed
    FROM leagues l
   CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(l.state->'tribes') = 'array' THEN l.state->'tribes' ELSE '[]'::jsonb END) WITH ORDINALITY AS e(t, ord)
    LEFT JOIN LATERAL (
      SELECT w.hex FROM words w
       WHERE (t->>'name') ~* ('\m' || w.word || 's?\M')
       ORDER BY strpos(lower(t->>'name'), w.word)
       LIMIT 1
    ) m ON true
   WHERE jsonb_typeof(l.state->'tribes') = 'array'
   GROUP BY l.id
)
UPDATE leagues l
   SET state = jsonb_set(l.state, '{tribes}', f.tribes)
  FROM fixed f
 WHERE f.id = l.id AND f.changed;
