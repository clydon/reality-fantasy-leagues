-- A sport's player's jersey number (the user, 2026-12-12, on round e3n's lineup sheet: "athletes it's more important to have their
-- last name than first and their jersey number"). From their roster (sports/cast.ts: ESPN's `jersey`), kept as the roster says it
-- ("0" and "00" are two numbers), refreshed with the roster; null for a show's people and a team's defense. Read per request onto a
-- game's state (cast-props.ts `castNumbers`), never copied into it.
ALTER TABLE season_cast ADD COLUMN IF NOT EXISTS jersey text CHECK (jersey IS NULL OR length(jersey) <= 4);
