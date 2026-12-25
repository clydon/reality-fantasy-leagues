-- A lineup or a pick that came after it had closed, tapped in time with no signal, and counted (src/lib/server/late-pick.ts; an answer's is
-- game_answers.late_at, 0508): one row each, so they're counted, eight a night at most. Additive: the release before it reads none of it. Only the
-- last twelve hours are ever read; nothing here is anybody's pick.
CREATE TABLE IF NOT EXISTS late_moves (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  league_id UUID NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS late_moves_user_at ON late_moves (user_id, at);

-- How far each phone's own clock is from the server's (off_ms: the server's less the phone's), since when, and when it was last seen so
-- (src/lib/server/phone-clock.ts): what a late pick's own word for when it was tapped is held to. `phone`: a made-up id the browser keeps.
CREATE TABLE IF NOT EXISTS phone_clocks (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  off_ms BIGINT NOT NULL,
  since TIMESTAMPTZ NOT NULL,
  seen_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (user_id, phone)
);
