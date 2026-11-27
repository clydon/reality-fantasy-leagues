# Round 1, a sport is a show: the check

One check on the built mock (`.impeccable/mocks/casual-r1/`), three independent reads, then one batch of fixes. The full reports
are local: `.ui-atlas/stories/casual-r1/check/` (critique-a.md, critique-b.md, pfd-evaluate.md).

## Scores before the fixes

| Read | Today's page | A (Lower Third as it is) | B (Lower Third, live) |
| --- | --- | --- | --- |
| PFD evaluate, /100 | 46 | 72 | 70 |
| Impeccable design review, Nielsen /40 | | 25 | same structure; better on Start a game, worse on game day |
| Impeccable detector | | 23 advisory (font sizes, radii), no anti-patterns; no overflow at 390 | same |

The five-second test passed on game day ("Steelers up 17-10, I called them"), midweek and nobody following, and failed on today's
page (three boxes of equal weight, one call worded three ways).

## Fixed in the one batch

| Finding | Fix |
| --- | --- |
| A call changed nothing about the friends (the split stayed 2 against 2) | The couch's calls are one line under every card: faces each side of a bar, yours counted the moment you tap; in B your face pops in from the tap |
| The header outranked the move (R2) | "NFL" from 52 to 38 px on one line with the week; the band from 196 to 148 px; the art dimmer |
| Five yellows midweek (the One Chyron Rule) | Yellow is your move only: the now tick, radios, Change, the series ring and "1 call due" went bone or muted; the Games badge went |
| The score moved mid-card when faces sat beside it | The score is always at the right edge; calls moved to the line under the rows |
| The ladder mixed units (games, days, weeks, "Oct if in") | The ladder is ordered by how long each runs, and says so on the right ("3 hours", "4 weeks"); its games are counted in the detail line (ESPN's Weeks 13-18: 14, 15, 16, 16, 16, 16) |
| The game sheet contradicted itself (ESPN's 51% beside the line's "Broncos by 4.5"; your call unfilled; "16 games" for the couch's teams) | One sentence ("Close. ESPN gives the Steelers 51%; the betting line has the Broncos by 4.5"); your call shown; "every game, 16" |
| Suggested repeated a card below it | One suggestion at a time; the Riley one went (his call shows on his card) |
| "1 / GAME", "12 / WEEK" read as ranks | A game you play is named by its descriptors: "One game · Broncos at Steelers", "Pick'em · 3 playing" |
| A team's schedule opened at Week 1 | It opens at this week, with "Weeks 1-11 · 6-4 and a bye" folded above |
| B's chance line behind the score had no labels and rose behind "Broncos" while the Steelers led | Replaced on the card by the field: the ball at ESPN's spot, the line to gain, each end zone named; the chance line lives, labelled, on the live game's sheet |
| B moved too much at rest (two pulses, drifting streaks); entrances ran to 1 s | One pulse (the LIVE dot); the streaks went; every entrance on 180, 320 or 600 ms, staggers capped at 180 ms |
| Tap targets at 32-36 px | 44 px (Suggested's buttons, the chips, Show, Follow) |
| 14-18 font sizes, 9.5 px in the calendar | No half pixels, nothing under 10.5 px |
| PPD unexplained; a 2026 record over a 2027 calendar | A key ("PPD: postponed"); "Last season 93-68 · 2nd in AL East" |

## Open

- **A or B** is the user's choice (DESIGN-PROCESS.md: a disagreement that changes what people see). The design review would take
  A's calm and three of B's moments (the pill's fill from the tap, the series shimmer, the ladder drawn to scale); PFD scored them
  72 and 70 before the fixes.
- **TeamMark's contrast on a few team colours** (white on the Chargers' blue, 4.28:1): an app part, BACKLOG 267.
- **The confirming look** found one: two of the Steelers' winter games read "12:00 AM", ESPN's "time not set yet" at midnight
  Eastern (05:00Z in winter, not only 04:00Z). The mock says TBD for any midnight-Eastern time; BACKLOG 265's fix must too.
- **The live game is simulated** in the story (Broncos at Steelers kicked off after the frames were made): its score, clock, down
  and spot are made up on ESPN's real game; the play-by-play chance is shown on a real final (Packers at Rams).
