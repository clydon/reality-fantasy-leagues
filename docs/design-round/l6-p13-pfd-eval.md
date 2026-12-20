# Lane 6 part 13: Perception-First Design evaluation (S4's glance views, a categories game before it's played), 2026-12-20

Frames at 390 (`.ui-atlas/stories/game-types-sports/`), against R1-R5 (`l6-p12-s4-shape.md`), now read on the glance views too.
Judged as a grandma's first view and a data lover one tap down. Fixture words ("active-roster", "ZT Bench …", "G") aren't findings.

## Score: 79 / 100 (before: 66)

After: foundation 84 · first impression 80 · fluency 78 · meaning and bias 72 · trust 80.
Before: 78 · 60 (rows silent or absent) · 66 (result said twice) · 58 · 70.

## Frames

| Frame | Noticed first | Verdict |
|---|---|---|
| before h2h-bo games, league-S4 | "ZT Bench …" under the name; the tab without the game | Fails: no place, no result |
| before h2h-bo page | Plate "BEAT CY · 8 OF 9 CATEGORIES" over the card's count | The result twice; "First kickoff" for basketball |
| after h2h-bo games | Big "2nd" chip, then "Beat Cy, 8 of 9 categories" | Strong: two chunks, place pre-attentive |
| after h2h-bo league-S4 | "2nd · beat Cy, 8 of 9 categories" by the faces | Good |
| after h2h-bo page | Head, plate "G 4 · BEAT CY", card | Good: verdict once, count once |
| after h2h-ann games, league-S4 | "1st", "Lost to the others' middle, 2 of 9 ca…" | Partial: unit cut, count misread |
| after h2h-ann page | Ten lineup rows; plate at the fold | Misses R2 |
| after roto-bo games, league-S4, page | "3rd", "4 roto points behind Cy"; the strip's places | Good; places now agree with "3rd" |
| after roto-ann games, league-S4 | Bordered "Show all", "Score hidden" | Holds; the button outweighs the row |
| after roto-ann page | "1st of 3 · 23 roto points · in front" | Shows what the glance hid |
| after-before h2h-bo page | "SET YOUR GAME 1 LINEUP", no record under You | Good head; The Season still shows "0-0" ×3 |
| after-lost h2h-bo games, league-S4 | "1st", "Lost to Ann, 3 of 9 categories" | Meaning flips |

## Requirements

- **R1 (one sentence leads; lit cells match):** met for head to head on the page (plate = verdict, card = count, 8 lit / 8 said) and on
  every glance row. Roto still leads twice: head "4 behind Cy", card "Ann leads with 22".
- **R2 (card in the first 844 px):** met for h2h-bo and both roto viewers; missed for h2h-ann (card starts past 860 css px).
- **R3 (one label, one state a cell):** met; roto's place cells now read with the head.
- **R4 (white rule yours; "lower wins"):** met in the card. On the glance a loss and a win look alike.
- **R5 (viewer's copy; held, no card):** half met: the held glance hides; the held page shows a place and the card above "Reveal G 4".

## Fixes, ranked

### Critical
None.

### Major
1. **"Lost to Ann, 3 of 9 categories" reads as three lost** (`p13-after-lost/h2h-bo/{games,league-S4}`, `p13-after/h2h-ann/{games,league-S4}`).
   After "lost" the verb owns the number. Say whose: "Lost to Ann · took 3 of 9", or "Lost to Ann 3–6" (shorter, curing fix 2 too).
2. **The unit is truncated**: "…2 of 9 ca…" (`p13-after/h2h-ann/{games,league-S4}`): the cut word is the one saying it's categories.
3. **R2 missed** (`p13-after/h2h-ann/page-S4`): ten lineup rows sit between head and result. Put plate and card above the lineup
   comparison, or fold it to "Each player's week" while last week's result waits.
4. **A held viewer gets two answers** (`p13-after/roto-ann/{games,league-S4,page-S4}`): glance "Score hidden", page "1st of 3 · 23 roto
   points". If the hold is the spoiler shield the page leaks; if it's only the mark, the glance can say "1st · through G 3". A named choice
   for the user; the two must agree.
5. **Records disagree.** Head "21–15–0", the other games' row "Ann 21-15" (`p13-after/h2h-bo/page-S4-open`); before anything's played,
   The Season shows "W-L 0-0" for all and Ann's row "0-0" (`p13-after-before/h2h-bo/page-S4`). One form, none until played.

### Minor
6. Roto's two lead sentences (`p13-after/roto-bo/page-S4`, `roto-ann/page-S4`): drop the head's line while the card shows.
7. One phrase for one fact: card "8 of 9 yours against Cy" (awkward) vs glance "Beat Cy, 8 of 9 categories"; card "You took 8 of 9 against Cy".
8. "Show all" on one row (`p13-after/roto-ann/{games,league-S4}`): a bordered button heavier than the row; "all" over-promises. Text
   weight, "Show score" (p12 fix 5, still open).
9. A loss looks like a win (`p13-after-lost/h2h-bo/games`): mute or tint "Lost" so the outcome is pre-attentive like the chip.
10. `p13-after/roto-bo/games`: Home's row inline ("3rd · …") and the sheet's chip: two shapes for one fact on one screen.
11. Noticed, left alone: "ON TV · Nothing of yours on this week" over a game that plays Monday (`p13-after/roto-bo/games`): Home's owner.

Not done: the skill's HTML rebuild and insight log (this round writes only this file).
