-- Take a sip is one plain list (docs/design-round/take-a-sip-list-spec.md; src/lib/game/sip/list.ts): a couch's seven lines for a night, the last of them the one that hardly ever comes. Additive.
--
-- `list`: [{ words, rare? }]. Null on a night dealt before this: its next read makes one of its cards (lib/server/sip.ts). `was`: the one before New list, for Undo. `cards` stays as it was for
-- the release before this one, which reads a night made since as having none dealt. `sip_taps` isn't written or read any more, and goes in a later migration.
ALTER TABLE sip_games ADD COLUMN IF NOT EXISTS list JSONB;
ALTER TABLE sip_games ADD COLUMN IF NOT EXISTS was JSONB;
