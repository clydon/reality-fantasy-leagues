# Lane 6 part 3, the race graph and the season card: Perception-First Design evaluate, 2026-12-20

Step 2 of the round's one check, from frames only. Before: `.ui-atlas/stories/game-types-sports/part2/alex/`; after:
`part3/{alex,riley}/` and `season-p3/{Tinkerer,Fan}/` (NFL head to head at Wk 9; the Fan a week behind). Spec:
[l6-graph-shape.md](l6-graph-shape.md) (R1 to R5). Compared with part 2's [l6-graph-pfd-eval.md](l6-graph-pfd-eval.md), 67/100.
The plugin's HTML rebuild and insight log were skipped: this step writes this doc only.

## Context (step 0)
- **Audience and intent:** as part 2; plus the season card's five-second read, "I'm the white line, 8-1, above the playoff line".
- **Design system:** custom tokens on Tailwind (Prime Time, DESIGN.md); confidence 85. Not a conversion page: L4 is "the next move".

## Foundation (L0): 75 (part 2: 74)
- Pick'em holds its low count. The season card is the densest unit yet (title, switch, graph, a 6-week grid, a playoff line, a
  sentence) but one card groups it (Palmer 1992, common region), so it reads as one chunk, not six.
- **Minor:** "SET" four times in the Wk 10 column is identical noise (part 2's "7 picked" again); and the You row's SET has no plate.

## L1, first impression: 72 (70)
- Better: the floor sits under the data, so your white line is no longer the axis on Pick'em; Home's tiles all carry a picture.
- **Major (Points):** the leader's end label and tile run under the Wins|Points switch and past the card edge ("1,353.3" clipped)
  in both people's frames. The one full-light label (R1, R2) is the one you can't read.
- **Minor:** Fan's white line lies along the floor Wk 1 to 7; at a glance it is still the baseline (Lindgaard 2006, 50 ms).
- **Minor:** Pick'em's x logos are about 11 px and stacked away over home; the faded loser is legible only on zoom.

## L2, processing fluency: 68 (62)
- Strength: Home, the Games sheet and the page now say the same place ("4th · 1 point behind Jordan"); "You" title case;
  the row swatch makes each row's line findable (Wertheimer 1923, similarity). The lit colour runs line, ring, swatch.
- **Major:** the caption opens "Dashed: Drive-by still plays Wk 9..." but no cell is dashed: Wk 9's Ls are solid plates like
  any result. A key that names a mark the eye can't find is a prediction error (Clark 2013) and a sentence doing a mark's job.
- **Minor:** team tiles are blue, purple, orange, pink while their lines are grey until lit: the colour promises a mapping the
  graph doesn't keep.
- **Carried:** the league card's "1 of 6 this week" still disagrees with the page's 0 right (Reber & Schwarz 1999).

## L3, perception bias: 64 (66)
- **Major:** Wk 9 cells that can still change (the caption says so) are drawn as settled Ls, and Tinkerer's "Beat Fan · 122.1-98"
  reads as final. R5 says nothing partial; a provisional result shown as fact anchors (Tversky & Kahneman 1974) and later reads
  as a reversal.
- **Carried:** "You can't finish 1st. Best you can do is 2nd." is still a causeless loss frame on the first line.

## L4, decision architecture: 62 (58)
- Strengths: Wins|Points is a plain, labelled switch; the Fan's "Show Wk 9's results" is the one clear move; showing the
  opponent's starters before the lock gives the lineup decision its comparison.
- **Major (regression):** the unlit Pick'em lists both finals in full again, so today's live game falls below the fold; only the
  lit frame shows part 2's "2 finals · you had 0 right · See them".
- **Major (carried):** still no scent that a row lights a line (Pirolli & Card 1999); on the season card a lit row shows no state.

## Cross-layer
- Wk 9's provisional results fail L2 (an undrawn key), L3 (shown as fact) and R5 at once: one mark, not a sentence, fixes all three.

## Overall: 69/100
`(75 x 1.5 + 72 + 68 + 64 + 62) / 5.5 = 68.8`. Up 2: agreement across surfaces and the floor paid off; the season card's
Points collision, the missing dashes and the fold regression held it under the "good" anchor (70).

## Top fixes
1. Points: give the switch its own row above the caption (or reserve the label column) and round season points to whole
   numbers; no end label under a control or past the card (L1, L2): about +3.
2. Draw a result that can still change as an outline cell with no fill (and the week card says "so far"); drop the "Dashed:"
   sentence (L2, L3, R5): about +4.
3. Fold seen finals under the graph whenever the graph shows, lit or not (L4): about +2.
4. The outlook says its cause ("Sam picked as you did in every game left") (L3): about +2.
5. Field lines take their tile's hue at a third of the light, a lit row gets a state, and a first-use "Tap a name" (L2, L4): +2.
6. One count for "this week" on the league card and the page (L2): about +1.
