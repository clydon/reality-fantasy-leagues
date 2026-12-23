-- A moment a couch adds is one our AI looks up (the user, 2026-12-23: "We add it and ai researches it"; src/lib/server/own-looks.ts).
-- Additive: the release before it reads neither.
--
-- couch_moment_checks: the short check behind a moment as it's added, whether recaps usually say such a thing, and the question our AI
--   asks for it. One a moment of a couch's copy of a season's rules (its id there). `better`: a wording recaps would report, { label,
--   question }, or null. `label` is the words it was checked by: words changed since are checked again.
CREATE TABLE IF NOT EXISTS couch_moment_checks (
  couch_id UUID NOT NULL REFERENCES couches(id) ON DELETE CASCADE,
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  moment_id TEXT NOT NULL,
  label TEXT NOT NULL,
  question TEXT,
  reliable TEXT CHECK (reliable IN ('high', 'medium', 'low')),
  about TEXT CHECK (about IN ('person', 'episode')),
  better JSONB,
  tries INT NOT NULL DEFAULT 1,
  asked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  checked_at TIMESTAMPTZ,
  PRIMARY KEY (couch_id, season_id, moment_id)
);

-- couch_moment_looks: what our AI found about one of them in one episode. `happened` is null while it's asked (or it didn't answer),
--   'unknown' where it couldn't tell: the couch is asked then. `picks`: who, [{ name, times? }], as couch_answers'. A person's answer
--   (couch_answers) stands over it. Nothing here is shared with another couch or the season's stats.
CREATE TABLE IF NOT EXISTS couch_moment_looks (
  couch_id UUID NOT NULL REFERENCES couches(id) ON DELETE CASCADE,
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode_number INT NOT NULL CHECK (episode_number >= 1),
  moment_id TEXT NOT NULL,
  happened TEXT CHECK (happened IN ('yes', 'no', 'unknown')),
  picks JSONB NOT NULL DEFAULT '[]'::jsonb,
  source TEXT,
  tries INT NOT NULL DEFAULT 1,
  asked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  answered_at TIMESTAMPTZ,
  PRIMARY KEY (couch_id, season_id, episode_number, moment_id)
);
