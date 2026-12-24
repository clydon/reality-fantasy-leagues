-- What you watch is an episode (docs/design-round/every-show.md, 14). The Amazing Race's word for one was "Leg", out of rules that say what's raced, so
-- its pages said "Watch Leg 7" beside "Ep 7"; and a leg isn't an episode, since one can take two. Only a sport is watched by another word (a game, a
-- race). A leg is still a leg wherever its rules mean what's raced ("Each leg", "Final Leg").
--
-- Words only: no result, pick, point or place. A show set up since says Episode by itself (server/make-game.ts episodeWordOf).
--
-- Safe to run twice.
UPDATE shows SET episode_term = 'Episode', updated_at = now() WHERE kind IS DISTINCT FROM 'sport' AND episode_term = 'Leg';
