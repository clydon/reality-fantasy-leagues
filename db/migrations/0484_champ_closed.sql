-- Home's champion plate (docs/design-round/l1-views-shape.md §4; the user, 2026-12-19: "The champion plate stays until the next
-- game on that show starts, and can be dismissed"): the seasons whose plate this account closed, kept on the account so it's closed
-- on every device. A season's id each; the read keeps the last 50.
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS champ_closed TEXT[] NOT NULL DEFAULT '{}';
