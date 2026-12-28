-- Two shows here by one name, from two countries, and nothing on a page told them apart ("Traitors 3 should be Traitors Australia 3 right?", the owner, 2026-12-28). Whichever isn't American says its own
-- country after its name: "The Traitors Australia". This does it once for what's here; a show that's added is told apart as it's made (src/lib/game/listing.ts toldApart, whose rule this is).
--
-- By their names and the country in their listings, and by nothing else. Only `name` is changed, never the slug. A show somebody has renamed isn't its listing's name any more, and stays as they have it; so does
-- one whose name says a country already, and one from a country that isn't on this list. Safe to run twice: a name with its country after it isn't its listing's either.
WITH country (code, said) AS (
  VALUES ('GB', 'UK'), ('AU', 'Australia'), ('CA', 'Canada'), ('NZ', 'New Zealand'), ('IE', 'Ireland'), ('ZA', 'South Africa'), ('IN', 'India'), ('FR', 'France'), ('DE', 'Germany'), ('ES', 'Spain'), ('IT', 'Italy'),
         ('NL', 'Netherlands'), ('BE', 'Belgium'), ('SE', 'Sweden'), ('NO', 'Norway'), ('DK', 'Denmark'), ('FI', 'Finland'), ('PL', 'Poland'), ('PT', 'Portugal'), ('GR', 'Greece'), ('BR', 'Brazil'), ('MX', 'Mexico'),
         ('JP', 'Japan'), ('KR', 'South Korea'), ('PH', 'Philippines')
), named AS (
  -- As the app compares two names (listing.ts nameKey): no "The", nothing in brackets, letters and digits alone.
  SELECT id, name, listing->>'name' AS listed, COALESCE(listing->>'country', 'US') AS code,
         regexp_replace(regexp_replace(replace(regexp_replace(lower(name), '\([^)]*\)', ' ', 'g'), '&', ' and '), '^\s*the\s+', ''), '[^a-z0-9]+', '', 'g') AS key
    FROM shows WHERE kind <> 'sport' AND NOT archived
)
UPDATE shows s SET name = n.name || ' ' || c.said, updated_at = now()
  FROM named n JOIN country c ON c.code = n.code
 WHERE s.id = n.id AND n.name = n.listed AND n.key <> ''
   AND n.name !~* '(\(.*\m(us|usa|america|american|uk|britain|british|australia|australian|canada|nz)\M.*\)|\s(us|usa|america|american|uk|britain|british|australia|australian|canada|nz))\s*$'
   AND EXISTS (SELECT 1 FROM named o WHERE o.id <> n.id AND o.key = n.key AND o.code <> n.code);
