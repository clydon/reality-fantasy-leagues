# Lane 6 part 12: the check (Impeccable critique), 2026-12-20

DEGRADED: single-context (a frames-only critique the main session asked for; the detector scans markup, not PNGs, so it did not run).
Frames: `.ui-atlas/stories/game-types-sports/{s4-before,s4-after,p12-over}` at 390, for a grandma's first view and a data lover one
tap down, against `l6-p12-s4-shape.md` and DESIGN.md's type layers. Fixture words are not counted.

## Score: 27/40 (Acceptable, top of the band)

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | The card leads with a sentence that matches its lit cells; a finished held game shows a kickoff time |
| 2 | Match with the real world | 2 | "The middle score" in a categories game; "points" in Everyone; "contestant" in How it plays; "3 best in each" |
| 3 | User control and freedom | 3 | Every category opens in place; held results open on the person's tap |
| 4 | Consistency and standards | 2 | G 4 / Week 4; pts / roto points; Show all / Show scores; scores hidden / results hidden |
| 5 | Error prevention | 3 | Ann's card reads her own week (Week 3), nothing past her mark; held results never leak in the bell |
| 6 | Recognition over recall | 3 | "lower wins" said where the values are; the strip's white rule has no key besides the sentence |
| 7 | Flexibility and efficiency | 3 | Values, bars and roto's table one tap down; Your team rows now carry nothing for a data lover |
| 8 | Aesthetic and minimalist | 3 | The result is said twice in both first views |
| 9 | Error recovery | 3 | No error states in these frames; a held page recovers with one tap |
| 10 | Help and documentation | 2 | How it plays never explains categories or roto points |

## What works

- **The lead sentence.** "You took 8 of 9 against Cy" (reading layer) over nine cells, eight lit: read it or count it. Before,
  "Beat Cy · 8-1" read as a score.
- **The open card is a box score.** ".457 / .454", "TO · lower wins", the taker's half white; roto's table (value over its points,
  best bold, totals last) is the right instrument. The grids of zeros are gone.
- **Holding is calm.** The bell's crossed eye, "Your pick's result is hidden", Standings without places.

## Findings

**P1. The result is said twice in the first view.** h2h-bo `page-S4.png`: the plate "BEAT CY · 8 OF 9 CATEGORIES" right over the
card's "You took 8 of 9 against Cy". roto-bo `page-S4.png`: the head's "3rd of 3 · 17 pts · 4 behind Cy" over the card's "3rd · 17
roto points · 4 behind Cy", in two units. Fix: when the card shows that week, the plate drops its result line ("G 4 · See how it
went"), or the card becomes the plate opened; roto's head line goes and the card's lead takes its place.

**P1. "Points" survives.** Both `page-S4-whole.png`: "Everyone in this game · Their points each game at this game's scoring",
against the round's "never in points". Fix: "Their stats each week in this game's categories".

**P1. "The middle score" means nothing here.** h2h `page-S4.png`: "Odd one out: beat the others' middle score"; categories have no
score. Fix: "The middle · beat the others' middle in each category", and the odd one out's lead "You took 5 of 9 against the middle".

**P2. A lower-wins bar contradicts its colour.** h2h-bo `page-S4-open.png`, TO: your 22 takes it (white) but draws shorter than
Cy's 27. Fix: scale lower-wins bars to best/value, so the taker's is full.

**P2. Roto's "4 behind Cy" hides the leader.** roto-bo: Ann leads with 22. Fix: "4 behind Cy in 2nd".

**P2. Week names disagree.** h2h-bo: tag "G 5", plate "G 4", card "Week 4". Fix: one word for a week on the page.

**P2. The record wraps and has no unit.** h2h `page-S4-whole.png`, The season's W-L-T: "20-15-" over "1". Fix: no wrap (narrower
week columns); "20–15–1 categories" once under You.

**P2. A finished held game looks unplayed.** alex `page-S1.png`: "HIDDEN 8:20 PM" reads as a kickoff to come. Fix: "FINAL ·
HIDDEN", no time. `games.png`'s "Jets at Giants · Your pick: Giants" never says it is over either.

**P2. One action, three names.** "8 scores hidden · Show all", "7 results hidden · Show scores", "result is hidden". Fix: one noun
and one verb everywhere.

**P2. How it plays speaks shows.** Both `page-S4-whole.png`: "picks a contestant". Fix: "player", and the categories rule first.

**P3. The strip's lost cell is faint.** h2h `page-S4.png`, BLK: drop its fill a step. Roto's "WHIP" touches its cell edges.

**P3. Roto's table never marks yours.** Fix: the white rule under the You head.

**P3. Standings explains itself.** `page-S1.png`: cut to "Who's in".

**P3. Three bell items for one week.** sam `bell.png`. Fix: fold the games into the week's row.

Left for later: Your team rows show no numbers; a data lover wants each player's category totals one tap down.
