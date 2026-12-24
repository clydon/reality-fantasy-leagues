-- Points somebody saved with a name, to use again (docs/design-round/scoring-spec.md, "Saved ones"; src/lib/server/point-sets.ts): "Mom rules".
--
-- A number for each thing the show had then (`points`), and what they started from (`base`), which is what something it adds later scores.
-- Its maker's to rename, change and delete; anybody on the couch they saved it on can use it, and its maker anywhere (no couch: a game of
-- their own). A game that uses one keeps the numbers itself, so nothing here ever moves a score.
--
-- Safe to run twice; the release before it reads none of it.
CREATE TABLE IF NOT EXISTS point_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  couch_id uuid REFERENCES couches(id) ON DELETE SET NULL,
  show_id uuid NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 2 AND 24),
  base text NOT NULL CHECK (base IN ('show', 'nominus', 'clear')),
  points jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- One of a name each, for a show.
CREATE UNIQUE INDEX IF NOT EXISTS point_sets_name ON point_sets (user_id, show_id, lower(name));
CREATE INDEX IF NOT EXISTS point_sets_couch ON point_sets (couch_id, show_id);
