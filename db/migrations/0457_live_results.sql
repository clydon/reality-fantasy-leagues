-- Community scoring: a couch's live draft results while it watches (docs/PLAN-community-scoring.md, casual backend 3.7). Additive,
-- and nothing here is ever a final result: research's results (season_decisions) stay the final say and replace these. A draft
-- result is never filed as a submission (episode_research) nor a source (fact_sources).
--
-- A result is what someone scored at a moment of an episode (src/lib/game/live-results.ts): a moment (`moment`, the season's
-- event id) for `people`, or who went home (`kind` 'elimination', how: `method`), made with one of Score it's entries (`entry`,
-- formats/rulebook-entry.js) during a segment (`segment`). Whoever adds the same one agrees with it (no doubling): each is a tap,
-- and its moment is the latest of theirs (B1). A result in a `slot` is one answer (the winner, who went home): two in one slot
-- are a split, and the most recently confirmed counts (B1b). Said to the couch it was scored on (`couch_id`; none: on your own,
-- then only yours), and reaching the rest of it as watch along's reactions do (watch_reactions, migration 0131).
CREATE TABLE live_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL CHECK (episode > 0),
  couch_id UUID REFERENCES couches(id) ON DELETE CASCADE,
  entry TEXT NOT NULL CHECK (char_length(entry) BETWEEN 1 AND 80),
  kind TEXT NOT NULL CHECK (kind IN ('event', 'elimination')),
  moment TEXT NOT NULL CHECK (char_length(moment) <= 80),
  method TEXT CHECK (method IS NULL OR char_length(method) BETWEEN 1 AND 80),
  people TEXT[] NOT NULL DEFAULT '{}',
  segment TEXT CHECK (segment IS NULL OR char_length(segment) <= 80),
  slot TEXT CHECK (slot IS NULL OR char_length(slot) <= 160),
  units INTEGER CHECK (units IS NULL OR units > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((kind = 'elimination') = (method IS NOT NULL)),
  CHECK (kind = 'elimination' OR char_length(moment) >= 1)
);
-- A couch's results on an episode (watch along's poll reads them with its reactions).
CREATE INDEX live_results_episode ON live_results (season_id, episode, couch_id);

-- Who added or confirmed a result, where their clock was (`runtime_ms`, ms into the episode), and when (`confirmed_at`, the
-- latest confirmation counts in a split); `taken_back_at` when they took it back. A result nobody stands behind is gone.
CREATE TABLE live_result_taps (
  result_id UUID NOT NULL REFERENCES live_results(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  runtime_ms INTEGER NOT NULL CHECK (runtime_ms >= 0 AND runtime_ms <= 21600000),
  mode TEXT NOT NULL CHECK (mode IN ('stream', 'live')),
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  taken_back_at TIMESTAMPTZ,
  PRIMARY KEY (result_id, user_id)
);
CREATE INDEX live_result_taps_user ON live_result_taps (user_id);

-- One person's view of one result: opened (`revealed_at`: it reaches them covered until then) and hidden for them alone
-- (`hidden_at`: Hide it for me, approach B).
CREATE TABLE live_result_marks (
  result_id UUID NOT NULL REFERENCES live_results(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  revealed_at TIMESTAMPTZ,
  hidden_at TIMESTAMPTZ,
  PRIMARY KEY (result_id, user_id)
);
