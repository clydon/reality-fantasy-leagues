# Round 1b: the check

One check on the built mock (`.impeccable/mocks/casual-r1b/`): Impeccable's design review, PFD's evaluation and the detector,
then one batch of fixes and one confirming look. Reports (local): `.ui-atlas/stories/casual-r1b/check/critique-a.md`,
`pfd-evaluate.md`.

## Scores before the fixes

| Read | Today's sheet and Start a game | Round 1b |
| --- | --- | --- |
| PFD evaluate, /100 | 54 (sheet 55, Start a game 52) | 73 |
| Impeccable design review, Nielsen /40 | about 19 | 24 |
| Detector | | advisory only (font sizes and radii off DESIGN.md's scale) |

Five-second test: Stats passes ("rushing leaders in this game, I'm on Q2"), the Make sheet passes strongly, Q2 passes with one risk
(a bar under "last game" measured yards a game).

## Fixed in the one batch

| Finding (both reviews unless named) | Fix |
| --- | --- |
| Whole NFL put pick rings on players not in the game (P0) | Rings only on this game's players; the league's leaders muted, "not playing"; this game's players under "In this game, at their NFL rank" (Warren 7th) |
| Nothing moved you on after a pick, half the user's ask | Pick side: a full-width Next naming the next question, above your sheet. Stats side: the switch's back half becomes "Q3 next", and Q3 opens on Stats on its own stat (Receiving): the "tab over again" frame |
| The sheet's lock read "Fri 3:00 PM" on a show and a series | Each sheet's own lock (Wed 8:00 PM; Tue Jun 8, 7:05 PM) |
| The win wasn't felt; no end | The flight carries the player's face into the sheet, the segment pops and the count rolls; Review becomes Lock at 5 of 5; a Locked frame (a stamp, the couch's faces as they lock, kickoff, first and final results) |
| Steelers gold and a gold tribe read as the chyron yellow | Leaderboard bars are neutral (the top one thicker, yours bone); team colour stays a tag under the face; above-average bars on a player's card are teal (good) |
| Q2's bar under "last game" measured yards a game | Each running back's last five games as five small bars from his game log; the number says what it is ("RUSH YDS/G") |
| The question heading and three white pills outweighed Stats' first bar | The question 21px on Stats; chips outlined, the question's stat marked with a dot; This game · Whole NFL as words; the first bar thicker |
| "Started" covered "Q1 of 5"; Copy link was an icon | The banner sits above your sheet; "Copy link" in words |
| Undo never said | "tap a pick again to undo" under your sheet after the first pick |
| Rings at 30px | A 46px hit area |
| "The bar weighs all three", "2ND/3RD" (the show) | Sorted by wins, then top-three finishes, then tribe wins; "TOP 3" counts wins and places, said under the table |
| "Prop sheet" twice per screen | Once, in the bar |

**The confirming look** found four and fixed them, since each was wrong as shown: the Locked frame still offered Lock and undo;
Q3's leaderboard led with a receiver on six catches (a per-game board now counts only 20 carries, 10 catches or 50 throws, as
ESPN does, and says so); "not in this game" truncated ("not playing"); a running back's line wrapped.

## Open

- **States off the happy path** (the design review): the lock passing mid-sheet, a picked player ruled out, a line that moves, a
  save that fails. For the build's fortify pass, before a sheet ships.
- **Moving miniatures** read as abstract to the design review ("too abstract to show how a game plays"); the films show them
  playing. The user judges.
- The detector's advisories (sizes and radii off the scale) are the mock's; the build uses DESIGN.md's tokens.
