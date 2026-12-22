# The reveal's team-game slides: critique (lane 7 part 2, impeccable critique)

Method: A (design review) in the checking session's own context, since it had to view the frames anyway; B (detector) in a
sub-agent. Frames: l7p2-after mid-alex 3-14, mid-riley 4 and 8, final-alex 4 and 6, end-alex 3 and 4; l7p2-before mid-alex 3, 4, 6
and 8. The detector found nothing in `src/new/show/reveal-slides.tsx` (exit 0). It can't see a rendered sum, a column or a word, so
every finding below comes from the frames.

## Score: 24/40 (Acceptable)

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of status | 3 | The head says the night. At the finale it still says "Still 2nd" when the game is over (end-alex 4). |
| 2 | Match the real world | 3 | Plain words. Unlabelled faces beside a starter; "No points" for a +6/−6 night. |
| 3 | User control | 3 | Skip and tap work. Nothing on the slide opens the game. |
| 4 | Consistency | 2 | The same numbers get different bench lines; Carter is grey in one game and in colour in the next; two right-hand columns. |
| 5 | Error prevention (misreads) | 2 | Starter rows don't add up to the body's "+N points" (final-alex 4 and 6). |
| 6 | Recognition over recall | 2 | The ownership faces need you to remember whose face is whose; the ladder's grey "+1" column has no label. |
| 7 | Flexibility | 2 | You can't get from a slide to the game or the player it names. |
| 8 | Aesthetic, minimal | 3 | Clean three weights. The bottom 35-45% is empty, and five slides repeat one starter block. |
| 9 | Recovery | 2 | A cut seat read "Still 3rd · No points" (riley mid 8; fixed since, so re-shoot it). |
| 10 | Help | 2 | Nothing says what the faces, "Not counted" or 2-0-2 mean. |

Before, for comparison: about 18/40. The tie was said twice, best ball had no news, and the slide had no why, no bench and no claim.

## What works
- The head is the news, in the bell's words, and Live Red means it cost you ("CARTER WENT HOME", mid-alex 3, 6 and 12).
- Each game reads in its own unit: $106 / $74 on The Market, 29 to the finish on Race to 50, W-L-T on Rivals, teams on Tribe Lineup.
- "Replace Carter by Thu 8:00 PM" is concrete and has a time. The Guillotine's red rule with "CUT AFTER EP 6" draws the danger.

## Findings, ranked
1. **[P1] The rows contradict the total.** Final-alex 4 shows +3.5, 0 and 0 against a body of "+5.5 points". Final-alex 6 shows 0 and
   0 against "+2 points". A data lover adds them up first.
   Fix: list every row that scored, or name the gap ("+2 from Carter, gone Ep 9"). A test should assert that the rows sum to the body.
2. **[P1] Knockouts hides your danger behind "Still 2nd".** On mid-alex 8 you sit under the cut line. Fix: when you're below the
   line, the head is the danger ("You're next to be cut", body "1 point from safe · cut after Ep 6"), in Live Red.
3. **[P1] The finale says "Still".** End-alex 3 says "Still 1st" and end-alex 4 says "Still 2nd" after the last episode. Fix: at the
   final the head says "You won" or "Finished 2nd", and the body gives the margin.
4. **[P2] The ownership faces have no meaning on the screen.** Fix: add a 11 px muted caption "Also started" over the first face
   cluster, once per slide, or drop the faces on a 3-second slide and keep them for the game page.
5. **[P2] The bench line disagrees across games with the same numbers.** Lineup League and Secret Roles say "Starting Ori would've
   passed Jordan". Race to 50 says "On your bench" (mid-alex 9), with the same 21/22 and Ori +2. Fix: check the race's pass rule; in
   a race the line is "would've put you 1 point from Jordan" or the same "passed" line.
6. **[P2] A night that nets to zero reads "No points".** End-alex 4 had +6, −3 and −3. Fix: say "+6, −6, even" or "0 points".
7. **[P2] Two right-hand columns.** Starter points end at x 748 and ladder totals at x 728. Fix: one right edge for every number on
   the slide; a negative row (−3) in Live Red at muted weight, not the same grey as 0.
8. **[P2] One person, two treatments.** Carter is greyscale on the Couch Cup strip but in colour on Best Ball's "Not counted" row
   (mid-alex 6). His "−3, Not counted" also reads as a loss you took. Fix: grey him wherever he went home, and change the row to
   "Went home · not counted".
9. **[P3] The Overall slide loses the game's name.** Its kicker reads "OVERALL · EPISODE 5" (mid-alex 7). Fix: "CUT & REDRAFT ·
   OVERALL · EPISODE 5", as the brief said. It also needs the "+6 points" fact the other bodies carry.
10. **[P3] Rivals doesn't show the match's score.** Fix: make the body's first fact "You 1 · Riley 3". The W-L-T then lives only in
    the ladder (it's said twice today).

## Persona red flags
- **Grandma (first-timer):** the clusters of cartoon faces, "Not counted −3" and "2-0-2" are three things to decode on one tap.
- **Data lover (power user):** the rows don't add up, the race's bench line is wrong, and nothing opens the game.

Questions skipped: run as a sub-agent; the open choices go to the caller (see the cold read and the final report).
