-- Show calls (docs/PLAN-show-calls.md step 2; the design: docs/design-round/night-game-journey.md; the rules:
-- src/lib/game/show-calls.ts). A call is one question a couch (or one person alone) asks during a show's episode, answered in a tap
-- at each person's own point in it, for that episode only. Not a league (a couch makes a dozen in a night): two light tables, like
-- Call it's (episode_calls, 0129). Additive.
--
-- `ask` is what it asks, as the rules' CallAsk (the offer it was made from, its words, its answers, the segment, the moments or ways
-- out that answer it); `anchor` the occurrence it means (the next murder after the maker's point, its place in the episode for
-- research). `made_at_ms` is the maker's clock when they made it (ms into the episode) and `span_ms` how long it stays open on each
-- person's own clock. A call reaches nobody else until its 10-second Undo has passed (created_at). `ended_at`: its maker ended it.
-- `research`: research's word on the anchored occurrence (step 4). `carried_from`: carried from the episode before, once research
-- said it wasn't shown there; `let_go_at`: let go instead.
CREATE TABLE show_calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL CHECK (episode > 0),
  couch_id UUID REFERENCES couches(id) ON DELETE CASCADE,
  made_by TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  ask JSONB NOT NULL,
  anchor JSONB NOT NULL,
  made_at_ms INTEGER NOT NULL CHECK (made_at_ms >= 0 AND made_at_ms <= 21600000),
  span_ms INTEGER NOT NULL CHECK (span_ms >= 30000 AND span_ms <= 1800000),
  mode TEXT NOT NULL CHECK (mode IN ('stream', 'live')),
  bots INTEGER NOT NULL DEFAULT 0 CHECK (bots >= 0 AND bots <= 5),
  ended_at TIMESTAMPTZ,
  research JSONB,
  carried_from UUID REFERENCES show_calls(id) ON DELETE SET NULL,
  let_go_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX show_calls_episode ON show_calls (season_id, episode, couch_id);
CREATE INDEX show_calls_maker ON show_calls (made_by, created_at);

-- Each person's call on it (a computer player's: `who` 'bot:1', no user), where their clock was (`at_ms`; null: answered before
-- they started watching, outside the live view), and taken back (the same tap again, until it closes).
CREATE TABLE show_call_answers (
  call_id UUID NOT NULL REFERENCES show_calls(id) ON DELETE CASCADE,
  who TEXT NOT NULL CHECK (char_length(who) BETWEEN 1 AND 80),
  user_id TEXT REFERENCES "user"(id) ON DELETE CASCADE,
  answer TEXT NOT NULL CHECK (char_length(answer) BETWEEN 1 AND 80),
  at_ms INTEGER CHECK (at_ms IS NULL OR (at_ms >= 0 AND at_ms <= 21600000)),
  answered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  taken_back_at TIMESTAMPTZ,
  PRIMARY KEY (call_id, who),
  CHECK ((who LIKE 'bot:%') = (user_id IS NULL))
);
CREATE INDEX show_call_answers_user ON show_call_answers (user_id);

-- The couch's own question: what each of its people said happened (the most recently confirmed counts: community scoring's rule).
CREATE TABLE show_call_said (
  call_id UUID NOT NULL REFERENCES show_calls(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  answer TEXT NOT NULL CHECK (char_length(answer) BETWEEN 1 AND 80),
  at_ms INTEGER NOT NULL CHECK (at_ms >= 0 AND at_ms <= 21600000),
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (call_id, user_id)
);

-- A community result scored from a call's shortcut in Score it, or its card's "What happened?" (step 3): it settles that call only.
ALTER TABLE live_results ADD COLUMN IF NOT EXISTS call_id UUID REFERENCES show_calls(id) ON DELETE SET NULL;
