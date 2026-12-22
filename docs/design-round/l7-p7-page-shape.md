## The finished lineup game's page: the shape brief (lane 7, part 7 (2))

`impeccable shape`, from l7-p7-page-intent.md and l7-p7-page-pfd.md. No one to answer in the loop: the assumptions are marked.
Mode: Operate (a look back, nothing due). Visual authority: Prime Time (DESIGN.md), refinement inside it; nothing new in the
world, every piece from existing parts (the ladder's rows, BenchSeason, MovesList, StatTable's filter, the cast sheet).

- **Job and outcome.** A player opens a finished lineup game to learn how their season went and why. Success: one scroll under the
  ladder they see who scored for them, who they wasted and what the bench cost, in the show's words; a tap opens any castaway's
  episodes (For, No points, Against). A watcher sees the couch's view and no empty "Your team".
- **Your team (Final, end and archived).** A section in the ladder's grammar, not a new card style: `type-label` "Your team" with the
  aside "points while you started them" (13px muted, right), then the rows in one `bg-card` block with hairline dividers, like Left on
  the bench under it. A row (min 56px, a 44px+ target): the castaway's photo 36px square (their face, never a person tile), out ones at
  55% with "Out Ep 9" in the small line; the whole first name in `type-row`; the small line "Started 9 of 13 · Immunity ×3" and, only
  where it's unusual, "· only you" or "· also Jordan's"; the number `type-num text-num` right, points for you (0 muted); a chevron.
  Order: points for you, then starts, then name. Benched-all-season rows last ("On your bench all season · 4 points there"). At most
  the roster's size (5 to 8 rows); no "show more".
- **Left on the bench at the end.** The mid-season section, kept at the end and archived, under Your team (it's the same question asked
  of the couch). Its head stays "Left on the bench"; nothing else changes.
- **Castaways once over** opens on Everyone; the holder plates stay. **Waivers once over:** the head "Over · no more moves" with
  "Lineup League ended Ep 13" muted under it; the season's moves under "This season's moves", oldest first, each row the run's grammar
  with its episode ("after Ep 4"); none says "Nobody moved this season." No This week plate, no track, no order, no free pool. How
  waivers work here stays.
- **Head to head** gets Your team and the bench the same way; the record's column head says "Won · lost · tied · a tie is half a win".
- **Constraints and anti-goals.** No new yellow (nothing's due); no bars or sparklines in Your team (the sheet has them); no hand-typed
  text-[Npx] (named steps only); names whole, never cut. Assumed (the user can overturn): Your team sits under the ladder, not as its
  own tab; ownership in words, never a face per holder; the reason is the castaway's most-scoring event over the season, by the game's
  own scoring (the table's `why`), counted ("Immunity ×3").
