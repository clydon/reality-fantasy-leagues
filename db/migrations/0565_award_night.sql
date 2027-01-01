-- An award show on the night (docs/PLAN-award-shows.md, sections 4 and 5; src/lib/server/award-night.ts). Who won is never written down as a fact: it's worked out each time from who says so, so one put
-- right puts the points right. Additive.
--
--   award_voices   who says who won, one row a source an award: 'page' (the ceremony's own, read each minute), 'site' (the show's own), 'bot' and 'paste' (our question's answer), 'couch' (somebody on that
--                  couch tapped it; `couch_id`, and only ever shown to them), 'desk'. `since` is when it began to say this, `last` the last time it did. `keys` are in order: two are a tie.
--   award_told     an award somebody's been told who won, before they've seen the whole show: they tapped it open, said it themselves, or their clock went past it.
CREATE TABLE award_voices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL,
  award_key TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('page', 'site', 'bot', 'paste', 'couch', 'desk')),
  couch_id UUID REFERENCES couches(id) ON DELETE CASCADE,
  by_user TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  keys TEXT[] NOT NULL CHECK (cardinality(keys) BETWEEN 1 AND 2),
  since TIMESTAMPTZ NOT NULL,
  last TIMESTAMPTZ NOT NULL,
  CHECK ((source = 'couch') = (couch_id IS NOT NULL)),
  FOREIGN KEY (season_id, award_key) REFERENCES season_awards(season_id, key) ON DELETE CASCADE
);
CREATE UNIQUE INDEX award_voices_one ON award_voices (season_id, award_key, source) WHERE couch_id IS NULL;
CREATE UNIQUE INDEX award_voices_couch ON award_voices (season_id, award_key, couch_id) WHERE couch_id IS NOT NULL;

CREATE TABLE award_told (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  season_id UUID NOT NULL,
  award_key TEXT NOT NULL,
  told_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, season_id, award_key),
  FOREIGN KEY (season_id, award_key) REFERENCES season_awards(season_id, key) ON DELETE CASCADE
);
