-- What a built moment is worth, again (src/lib/game/formats/moment-worth.js, 2026-12-30): a show with a secret role pays its two sides about the same played equally well, and a vote
-- for somebody with the role who stayed is a moment. Every season's rulebook that's priced is priced again and its games counted again, by the app itself, as 0557 asked: from what each
-- was before 0557's pass, so it ends the same whether that pass ever got to it. Nobody's notified. Safe to run twice.
--
-- A row still here is one that pass never finished: it keeps what it switches off. Held is as 0557 has it, a list let go since included.
INSERT INTO prices_to_follow (rulebook_id, held)
SELECT r.id, r.base IS NOT NULL AND NOT EXISTS (
         SELECT 1 FROM admin_changes c WHERE c.entity = 'rulebook' AND c.entity_id = r.id::text AND c.user_id IS NULL AND c.text LIKE 'What scores:%' AND c.undo->>'type' = 'rulebookBase')
  FROM rulebooks r JOIN show_seasons ss ON ss.rulebook_id = r.id
 WHERE r.owner_kind = 'season' AND r.status <> 'archived' AND r.blocks IS NOT NULL AND r.compiled_source = 'blocks' AND r.kind <> 'sport'
ON CONFLICT (rulebook_id) DO NOTHING;
