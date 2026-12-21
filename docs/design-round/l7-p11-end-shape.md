## The playoffs' ladder, the final's night and the end (lane 7, part 11): Impeccable, shape

Operate mode; Prime Time stands (DESIGN.md); refinement, no new world. Phone first at 390. From l7-p11-end-intent.md and
l7-p11-end-pfd.md. Assumptions a person would confirm are marked (assumed).

**A1. Over means its last night's results are in.** The watch along asks the game as you've seen it (through the episode before tonight),
never tonight's draft. A game whose last episode is tonight plays tonight: its lineups, pairs, bench and "Early" all stay.

**A2. The final, playing.** The row leads with the round, then the score: "Final · up 3 on Jordan" (Alex), and for everyone out "The
final: Alex 3, Jordan 1.5" beside the chip "Out"; before a moment, "The final: Alex and Jordan". "Finale ·" isn't put before either.

**A3. How far each seat went, one reader.** src/lib/game/playoff-runs.ts: `playoffRun(playoffs, seat)` (won, lost the final, out in a
round, still in one, missed; null before the seeds) and its wordings, a row's and yours. Every view reads it.

**A4. The page's ladder (Standings and Final).** A seat's second line is how far it went; "up 2" goes (a move in a decided order says
nothing). At the right the record keeps `text-num` before the seeds; after, it's `text-num-row` in the muted ink with "82 points for"
under it in `text-detail`. The heading over the column stays "Won · lost · tied"; "a tie is half a win" goes once the playoffs decide.
Under the last seat in, "Missed the playoffs"; the seats below it have no second line.

**A5. The door's ladder.** One 44 px row a seat: the words at the right in `text-detail font-semibold`, the record under them in
`text-badge` muted. Heading: "Standings" at the left, nothing at the right once seeded (the rows say it). Before, "Won–lost–tied" as built.

**A6. The reveal's ladder.** The words, muted, between the name and the record, once the ladder has moved.

**A7. The end card and the end line.** "YOU WON" / "You won the final · 4 wins, 1 loss, 3 ties"; "ALEX WON" / "You were 2nd · lost the
final". One end line on Home, Games and the watch along: "Alex won the final · you were 2nd".

**A8. Level in the playoffs.** Matchup's ink: "You won as the higher seed", the +8 and +8 beside it as they are. The bracket's rows gain
each side's points, so the ladder needn't carry them.

**A9. The season grid's cut label.** "Playoffs" before the seeds; "Missed" after (it names the seats under it).

**A10. The watch along's cut words (the main session, 2026-12-21).** The cast rail: a first name is never cut, a longer one steps down
and may use the gap beside its face; a mark is the moment's short name (`shortMoment`, the Tonight build's rule), whole words, stepped
the same way, never an ellipsis. A scored moment with games it moved drops "Scored by"; its marks lead the line and wrap to a second.

**Kept out:** a drawn bracket on Final (Matchup has it), Tonight's card (the tonight-motion build's), any change to who ranks where.

**After the check:** "higher seed" became "better season" everywhere; the end card says a level final first, with its score; the page row drops
what split it (cut at 390); the finalists carry tonight's points on the door; whoever is out sees the two finalists in the row; the wins chart
and the record both stop before the playoffs.
