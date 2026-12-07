-- The spoiler shield (BACKLOG 427; docs/design-round/spoiler-shield-journey.md; the user, 2026-12-07): sports scores held by default,
-- for everyone, and each game you show remembered with your account.
--
-- 1. The games you've shown (src/lib/server/sports/held.ts): one row a game, so a reveal holds on every phone and never asks again.
--    Read back for the hold window's games only (a week, a day), so old rows are pruned after 60 days (held.ts pruneShown).
CREATE TABLE IF NOT EXISTS sports_shown (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  league text NOT NULL,
  event_id text NOT NULL,
  shown_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, league, event_id)
);
CREATE INDEX IF NOT EXISTS sports_shown_recent ON sports_shown (user_id, shown_at);

-- 2. Everyone who saw sports live until now keeps what they've seen: each sport season they follow (players have a follow row too:
--    follows.ts followLeagueProgress) is marked seen through its last episode whose game has begun. Without this, holding by default
--    would hide every past result in their games (a sport's season goes by your mark when you hold: guard.ts IMMEDIATE_SQL).
--    Forward only; an own-pace seat still goes by its own mark (guard.ts paceMark takes the lower).
UPDATE show_follows f
   SET seen_through = a.ep, updated_at = now()
  FROM (SELECT e.season_id, max(e.episode) AS ep
          FROM season_events e
          JOIN show_seasons x ON x.id = e.season_id
          JOIN shows sh ON sh.id = x.show_id AND sh.kind = 'sport'
         WHERE e.starts_at <= now()
         GROUP BY e.season_id) a
 WHERE f.season_id = a.season_id
   AND NOT COALESCE((SELECT us.hide_sports_scores FROM user_settings us WHERE us.user_id = f.user_id), false)
   AND COALESCE(f.seen_through, 0) < a.ep;

-- 3. Held for everyone, whatever Settings said before ("hidden for everyone"); Settings keeps a way back to live. The code reads a
--    missing row as held too (COALESCE(hide_sports_scores, true): profile.ts, guard.ts, push-events.ts).
-- New rows too: the column was NOT NULL DEFAULT false (0307), so a settings row made later would have read live.
ALTER TABLE user_settings ALTER COLUMN hide_sports_scores SET DEFAULT true;
UPDATE user_settings SET hide_sports_scores = true WHERE hide_sports_scores IS DISTINCT FROM true;
