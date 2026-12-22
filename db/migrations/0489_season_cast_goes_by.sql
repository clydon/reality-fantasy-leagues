-- What a show's cast member goes by (docs/PLAN-tonight-a2.md, fix 5): "Kilby" for Danny Kilby, whom the show and every write-up call by
-- his surname, where every short name on a screen said "Danny". Set on the desk's cast page or found by the cast research; null (the
-- default) is their first name, as before. A show's people only, one name for a person on every screen from Episode 1. Not
-- season_cast.last_name (0488): that's an athlete's surname from their roster, written at every roster read, and a sport's rule reads it.
ALTER TABLE season_cast ADD COLUMN IF NOT EXISTS goes_by text CHECK (goes_by IS NULL OR length(goes_by) BETWEEN 1 AND 30);
