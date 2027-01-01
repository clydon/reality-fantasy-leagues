-- An award show's one night is "the show", never "Episode 1" (lib/game/show-words.ts ONE_NIGHT). One made before this said Episode.
UPDATE shows SET episode_term = 'Show', updated_at = now() WHERE kind = 'awards' AND episode_term = 'Episode';
-- And it's on once, so a game on it the app named isn't a weekly one ("Weekly Bingo · <the show>").
UPDATE leagues l SET name = regexp_replace(l.name, '^Weekly (Bingo|Calls) · ', '\1 · ') FROM shows s WHERE s.kind = 'awards' AND s.slug = l.settings->>'showId' AND l.name ~ '^Weekly (Bingo|Calls) · ';
