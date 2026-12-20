# Lane 6 part 12: Perception-First Design evaluation (S4 categories, part 11's leftovers), 2026-12-20

Frames at 390 (`.ui-atlas/stories/game-types-sports/`), against the shape's R1-R5 (`l6-p12-s4-shape.md`). Each frame is judged twice: a
grandma's first view and a sports data lover one tap down. Fixture names, "active-roster" and "PK" are the fixture's, not findings.

## Score: 78 / 100 (before: 41)

Foundation (load) 82 · first impression 76 · fluency 80 · meaning and bias 70 · trust 80 (R5 unverified: no held frame).

## Frames

| Frame | Noticed first | Load | Verdict |
|---|---|---|---|
| before h2h-bo whole | "BEAT CY · 8-1" plate, then thirteen rows of 0 | High: zeros a points game would show, "20-15-1" with no unit | Fails the job: a categories win drawn as a score |
| before roto-bo whole | "3rd of 3 · 17 pts", then a grid of zeros a week | High: 23 rows of 0, a total "17" that no row adds to | Fails: roto drawn with weeks it hasn't got |
| after h2h-bo page | Head (YOU vs THE MIDDLE SCORE), then the G4 plate, then the card | Moderate: 9 short labels, one sentence | Good; the result is said twice (plate and card) |
| after h2h-bo open | "You took 8 of 9 against Cy", eight white rules, one grey | Low per row: value, name, value, bar | Strong for the data lover; winner bold, loser muted, "lower wins" in place |
| after h2h-ann open | "6 of 9 against Bo", three dimmed cells | Low | Strong; the strip's count checks against the sentence |
| after roto-bo page | "3rd · 17 roto points · 4 behind Cy", ten numbered cells | Moderate | Partial: the cells' "1"s read as places next to "3rd" |
| after roto-bo open | The table: bold best values, points under each | Moderate (40 values) but ruled and aligned | Strong for the data lover; totals row closes it |
| after roto-ann open | "1st · 23 roto points · 4 ahead", but only two lit cells | Moderate | Mismatch: four shared firsts look like nothing |
| p12-over alex games | Survivor art, then "1st"/"2nd" places | Moderate | Fine; "8 scores hidden" beside "7 results hidden" |
| p12-over sam bell | Three eye-slash rows, "hidden" each | Low | Good: nothing spoils, one word throughout |
| p12-over alex page-S1 | "WEEK 12 PICKS", "Week 12 over", an unranked name list | Low | Partial: "Standings" over an alphabetical list with You last reads as last place |

## Requirements

- **R1 (one sentence leads; lit cells match it):** met for head to head inside the card (8 lit / 8 said; 6 / 6). Not met on the page:
  the G4 plate above already says "Beat Cy · 8 of 9 categories", so two sentences lead. Roto: the sentence is a place, so the strip
  can't check it, and roto-ann's "1st" sits over two lit cells.
- **R2 (card in the first 844 px):** met (h2h about 555-730 css px, roto about 392-566).
- **R3 (one label, one state a cell):** met for head to head. Roto's one number a cell is met, but the number is misread (below).
- **R4 (white rule yours, grey theirs, tie none; "lower wins"):** met as written; "lower wins" is where the values are (bars, table).
  The rule as written fails a shared first: a tie for the top reads as no result at all.
- **R5 (viewer's copy; held, no card):** not shown in these frames; unverified.

## Fixes, ranked

### Critical
None.

### Major
1. **Roto cells' numbers read as places.** A grandma reads "1" under "3rd" as first place (a convention in every standings view). Either
   show the place in each category ("1st", "3rd", the white rule where 1st, matching the sentence's own unit) and keep points in the
   table, or label the strip "your roto points" in the muted line. The first contradicts R3's "points in the cell": a named choice for
   the user.
2. **A shared first is invisible.** roto-ann leads the league on four shared firsts (2.5 points) that show dimmed with no rule. Give a
   shared first the white rule (with "=" or a half rule); "tie none" should cover only a tie below the top.
3. **The result said twice in the first view.** Head to head: plate "Beat Cy · 8 of 9 categories" and card "You took 8 of 9 against Cy",
   one named "G 4", the other "Week 4". Roto: the head's "3rd of 3 · 17 pts · 4 behind Cy" and the card's "3rd · 17 roto points · 4
   behind Cy". Make the card the plate's open form (one sentence, one name for the week), or drop the head line when the card shows.
4. **S1's hidden standings look ranked.** A "Standings" heading over Jordan, Riley, Sam, You reads as an order, You last. While places
   are hidden, title it "Who's in" and put You first.

### Minor
5. One count and one word for hidden results: the Games sheet's "NFL · 8 scores hidden" beside "Week 12 picks · 7 results hidden";
   "Show all" there, "Show scores" on the page.
6. Head to head's strip leans on the dimmed label: the 3 px white and grey rules differ little at arm's length. Drop the lost cell's rule
   (or recess the cell) so taken and lost split pre-attentively.
7. "HIDDEN 8:20 PM" on a finished game reads as a game still to come: "Final · hidden".
8. Roto's "4 behind Cy" when Ann leads lets a reader take Cy for the leader; name the leader when the next place up isn't first.
9. TO and the lower-wins rows: the winner's bar is the shorter one. Fine with the label; bars by share of the pair would read the same
   way for every category.
10. Left for later as the shape says, still noticed: the head's "20-15-1" without a unit and roto's "17 pts" beside "roto points".
