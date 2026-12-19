# The matchup screen, round 2: Perception-First Design check (step 4)

Mode 1 (evaluate), run once on real renders at 390 x 844: `.ui-atlas/stories/matchup-r2-wip/` (n-casey 05-09; m-alex 04, 08, 14-20,
with 02 and the `-whole` pages for context), judged by [the first view](matchup-r2-first-view.md) (R6-R10, its budgets; R1-R5 stand)
and [the spec](matchup-r2-spec.md). Word counts are the walk's; fixture artifacts are not findings. The decisions (no tick on a pick,
the "Your pick" tab, no toast after a first pick, one head, the fold holding only Start a game) all render as decided.

## The scores

| Layer | Score | Why |
|---|---|---|
| L0 Cognitive load | 62 | Before kickoff four blocks, 8-9 words over; after kickoff 16-23 over, live's order inverted, leaders leak in |
| L1 First impression | 70 | The pair still wins the glance; but the panel's fill makes More picks the lightest surface, team tiles in a row |
| L2 Fluency | 70 | One pick part, one Take back, used alike; but the part's tones differ at its two sizes, one green says counted and right |
| L3 Perception bias | 62 | Faces as made are honest social proof, a change reads without words; but a final's bare "0" reads as the answer |
| L4 Decision architecture | 64 | One undo per state as decided, Undo exact; but a standing toast's Undo outlives its move, beside the next one |
| **Overall** | **65** | (62 x 1.5 + 70 + 70 + 62 + 64) / 5.5. No caps: no layer under 40, no critical finding (round 1: 59) |

## Findings, ranked

**1. Major (L4, L3). A toast's Undo outlives its move.** m-alex 16. Alex changes to the Cowboys ("Changed to the Cowboys · Undo"),
then answers Yes; a first answer brings no toast, so the old one stays, and the Undo beside his newest move would put his team pick
back on the Giants. An Undo predicts the last thing done (Clark 2013); this one undoes the move before (R10). Fix: any new tap (a
pick, an answer, the fold) dismisses a standing toast; its Undo only ever undoes the last move.

**2. Major (L3, L2). At the final a bare "0" answers the question.** m-alex 04. "More than 44 points in all? 0", in heavy caption
type where "10 so far" stood live, reads as the count asked about; the line above says it as "no points" (round 1's fix 8 undone),
and the lit Yes never shows why it was right. Fix: the row's end in the line's form, "+1" (good) or "no points" (muted); the outcome
once on the lit answer by its tick ("51", "13-10 at the half") (Reber & Schwarz 1999).

**3. Major (L0). After kickoff the shorter panel lets the page below rise.** m-alex 04 (73 words against 50), 08 (66/50), 02 (held,
53/40). Without payoff, Take back or fold the panel is ~55 px shorter. Live, the line score sits whole above the last play (order
inverted) and in the 1st quarter repeats the head's 7-3 figure for figure (R1); final, the leaders' head and first pair come in (Not
list). Fix: live, the last play under More picks, the line score after it; final, the leaders one collapsed row. The final's own In
view list counts ~61 (a line score's 20 figures are one chunk to the eye: Cowan 2010), so its budget is 62.

**4. Minor (L1, L2). The section is lighter than the pair it serves.** n-casey 05, 06; m-alex 14. The panel's fill (the outer box the
shape left out) is the largest light surface in view, and a resting answer (#302C38) is brighter than Casey's picked team plate
(#2C2A33): one part, two tones. The 1st-half row adds team tiles (~26 px, team colour), the hero's form again, pulling the glance
into the rows at the final (04; R7). Fix: no panel fill, hairlines as shaped; teams by name alone (Lindgaard 2006; Wertheimer 1923).

**5. Minor (L0, R6). Before kickoff On this game's head is in view.** n-casey 05 (61/52), m-alex 14 (63/55). The panel ends at
730-749 px, not the shape's 800; Casey's "Call it · 2 in" restates the pair's line. Meeting R6 takes ~100 px of padding and ends the
view on a gap (R9), the rows adrift. Fix (PFD's own correction): keep the edge cutting On this game's head, a scroll cue with four
blocks above it (Cowan 2010), and restate the budgets at 58 (Casey) and 60 (Alex).

**6. Minor (L3). Casey's first pick moves everything under it.** n-casey 05, 06, 09. Her unpicked line is text, her picked line the
36 px Take back row: a pick pushes the panel ~19 px down, a take-back pulls it back, as her thumb heads for the answers (Alex's keeps
36 px either way, 19). Fix: one 36 px line in both states (Clark 2013).

**7. Minor (L2). One mark, two meanings; one part, two behaviours.** The counted tick ("✓ Call it", n-casey 06) is the final's exact
green (#35B5A5), the mark that later means right; the shape set it in the text colour. Held, your answers keep their lift and 2 px
outline while the pair goes flat (m-alex 02), so the brightest boxes on a held page are your answers. Fix: the counted tick in the
text colour; held, every half flat, your ringed face alone saying it's yours.

**8. Minor (L4, L2). Small signals.** The fold opens at the bottom edge, its one row under the toast (m-alex 18) or the edge: scroll
it into view (Pirolli & Card 1999). Live, a locked half differs from an open one by a few steps of grey (08): drop the unpicked locked
half's hairline. "Answer taken back" (n-casey 08) names what the head calls a pick. "Records hidden" keeps round 1's open eye: eye-off.

## What holds

- Round 1's fixes 1, 2, 3, 5, 6 and most of 9 landed: sides read as buttons, held shows no records or couch bar, the final frames
  the winner, the bar's away side a lighter step, "Join with the Giants".
- The thesis works: one pick part at two sizes, the other side exactly at rest (n-casey 06, m-alex 15), so a change needs no words;
  "Your pick" moves with a change (15), leaves with a take-back (19). Take back is one quiet outlined button everywhere, no arrow.
- R10 as decided: no toast after a first pick (06, 07), one with Undo after a change (15, 17) or a take-back (08, 09, 19); Undo
  restores exactly (20). More picks is one block (R6); answers 58 px (R9), under a third of a team plate (R7); faces 20 px, nameless,
  yours first and ringed; one head; the fold opens in place. Faces as made are real social proof (Cialdini 2001); no betting words,
  odds or countdown; one yellow after kickoff, none before. Alignment, Sincerity and Golden Rule pass.

**Five-second tests.** Pass: Casey before kickoff (05), "Cowboys at Giants, Tuesday on CBS. Sam has the Cowboys, Jordan the Giants.
I tap who wins; two more picks under it" (round 1's fail). Alex before (14), "My Giants, counted in Week 12 Pick'em; Take back's right
there." Alex live (08), "Eagles up 7-3 in the 1st; Jordan and I on the Eagles; 10 so far on more than 41." Half: Alex final (04),
"Bills won 27-24; I had the Chiefs, no points" lands, then "More than 44 points in all? 0" stalls him (2).

**Dependency notes.** No caps. Scores sit within 8 points: round 1's low layers (L3 55, L4 50) took its fixes, and each now carries
one major or a few minors. Fixes 1-3 lift L4, L3 and L0 to about 72, 70 and 68; with 4 and 7, L1 and L2 near 76; overall about 72.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
