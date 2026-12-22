**PFD score: 71/100 after (65/100 before)**

## The finished Fantasy league game page: PFD Mode 1 evaluation (lane 7, part 7 (2))

`perception-first-design:evaluate` (v0.7.0 corpus: layer rubric, constitutional constraints, MVS psychology reference, anti-patterns),
against R1-R5 in l7-p7-page-pfd.md and the structure in l7-p7-page-intent.md. Frames at 390 (2x renders):
after `.ui-atlas/stories/game-types/l7p7-after/end-alex/` tabs-W1-mine, tabs-W1-castaways, cast-W1, waivers-W1-whole, tabs-W4-mine;
before `.ui-atlas/stories/game-types/l7p7-before/end-alex/` tabs-W1-mine, waivers-W1-whole. Citations are only from the loaded
corpus; "practitioner observation" where none fits. The HTML rebuild of the fixes and the insight log were skipped: this run may write
only this doc.

### Context (step 0)

- **Audience:** a couch of four friends at the end of a Survivor season. Two readers: a grandma asking "how did my season go and
  why", and a data lover who checks that the numbers add up.
- **Intent:** remember and understand, not convert. Nothing is due; the actions are "look deeper" (a castaway's episodes) and play again.
- **What already works:** the end card (who won, your finish), the Final ladder with you lit, the season grid, Prime Time's type and
  numerals, the person sheet's For / No points / Against split.
- **Design system:** the app's own (Prime Time tokens, custom CSS); no framework profile matched, so general perception principles.

### Layer scores

| Layer | Before | After | Main reason |
|---|---|---|---|
| Foundation (load) | 77 | 74 | Page grows by ~1.3 screens, well chunked by two label headings; some rows reach 4 facts and 3 lines |
| L1 (first impression, can it be read) | 70 | 76 | The scroll lands on your faces and one aligned column, not 24 anonymous numbers (R1, R2 met) |
| L2 (fluency) | 70 | 72 | Rows reuse the ladder's anatomy; small mismatches between Final and Castaways words for the same fact |
| L3 (meaning) | 45 | 60 | The show's words, "could have had" and the past tense land; the "why" picked is frequent, not causal, and the column doesn't add to your total |
| L4 (action, memory) | 58 | 70 | Every Your team row has a chevron; the sheet it opens doesn't show the number you tapped |

No dependency caps (Foundation and L1 above 40; no Critical violation). Overall = (F x 1.5 + L1 + L2 + L3 + L4) / 5.5:
after (111 + 76 + 72 + 60 + 70) / 5.5 = 70.7 → **71**; before (115.5 + 70 + 70 + 45 + 58) / 5.5 = 65.2 → **65**.
Spread after is 16 points (L3 the weak layer), so not the uniform-score red flag. Closest anchor: the "good" example (65-75).

### Foundation: what the eye meets first, and load

- **Strength (R1 met).** First view is unchanged (end card, tabs, "Jordan won by 2 points", the ladder). The next strong shape under
  the ladder is now "YOUR TEAM" with eight castaway faces (tabs-W1-mine, after), where before it was the all-couch grid (before).
  Two quiet label headings (YOUR TEAM, LEFT ON THE BENCH) chunk ~2.5 screens into named parts, reducing extraneous load (Sweller 1988).
- **Minor: rows over the chunk limit.** R3 allows three things beside the face. Ori's line is "Out Ep 13 · Started 8 of 13 · Voted
  with the majority ×2" (three) and Sharonda's and Jenna's add "also Jordan's and Sam's" (four), wrapping to three lines: Jenna's row
  is ~1.6 ladder rows tall, against the intent's "rows at the ladder's height or less". Four facts in one muted run at 390 exceeds
  the ~4-chunk working memory span once the name and number are counted (Cowan 2010).
- **Minor: the "You" bench row says 29 twice** ("+29" and "Could have had 29 points more"), a redundant element (Sweller 1988). Inherited from mid-season.

### L1: can it be read

- **Strength (R2 met).** One right-aligned numeral column in the ladder's face, the unit said once ("points while you started them"),
  photos at the left edge, out castaways greyed, a chevron per row. Position on a common edge and similar shapes read as one group
  (Wertheimer 1923). Castaways now opens on Everyone (tabs-W1-castaways): 18 rows by points, not the one-row "Still in" that read as broken.
- **Minor: the section heading is quieter than its content.** "YOUR TEAM" is a small label while the rows are as loud as the ladder;
  fine for the squint test (it doesn't outshout the ladder), but the aside on the right is the only definition of the number and is
  the faintest text in the section. Prominence decides whether a signal is interpreted at all (Fogg 2003). Practitioner observation that it holds at 390.

### L2: fluency

- **Strength.** The Your team and bench rows reuse the ladder's anatomy (face, bold name, muted line, italic numeral, chevron); the
  bench list lights "You" with the ladder's white rule. One mind designed it (Reber & Schwarz 1999). Waivers' moves use the Everyone's-
  moves row (player face + castaway photo + "You got Ori · for Danny · after Ep 3"), yours in brighter ink.
- **Minor: the same fact said two ways between tabs.** Final says "Out Ep 13"; Castaways says a red "EP13" with no "Out". Final says
  holders in words ("also Jordan's"); Castaways shows "YOU · +2 MORE" plates only on Sharonda, and drops plates on out castaways (Ori
  was yours and shows none), though the intent says the plates stay at the end. Near-miss variants of one fact cost more than a clear
  difference (Bujack et al. 2022, applied by analogy; Alter & Oppenheimer 2009).
- **Minor: "Season so far"** on Castaways' period picker is present tense on a finished game (the same false present R4 fixed on Waivers).
- **Minor:** W4's bot Ada has a bench row without a chevron while the others have one (tabs-W4-mine).

### L3: does it answer "why"

- **Strengths (R4 mostly met).** Reasons are the show's words ("Sole Survivor", "Voted out", "3rd in the Immunity challenge"). The
  bench says "Could have had 29 points more", the loss frame that is felt about twice as strongly as the same gain (Kahneman & Tversky
  1979). Waivers once over says "Over · no more moves", "Lineup League ended Ep 13" and lists 13 past moves, replacing "Nothing to do
  this week" (waivers-W1-whole before/after). Head to head's "WON · LOST · TIED · a tie is half a win" makes 2-1-6 over 3-2-4 read as
  the rule (tabs-W4-mine).
- **Major: the reason is the one named most often, not the one that scored most.** `teamSeasonOf` picks the label with the most
  occurrences. Ori scored 22 for you and his line says "Voted with the majority ×2" (about 2 of the 22); Jenna's −0.5 row names
  "3rd in the Immunity challenge", a positive event beside a negative number. The grandma reads the shown reason as the cause; a
  reason that contradicts its number is a prediction error that costs attention and trust (Clark 2013). PFD's R3/R4 said "the one
  reason that scored most"; the build (and the brief's "the reason named most") chose frequency. A named choice for the user if they meant frequency deliberately.
- **Major (verify): the column doesn't add to your total.** Your team sums to 22 + 12.5 + 11 + 6 + 0 + 0 − 0.5 − 3 = 48; you finished
  with 60. Starts sum to 39 = 13 episodes × 3, so every start seems counted. Waivers says "You got Ori · for Danny · after Ep 3", yet
  Danny has no row. Either the fixture's weeks and moves disagree, or 12 points come from somewhere the section doesn't say. The data
  lover adds the column first; an unexplained gap fails the Sincerity test (PFD Learning #14) and polish makes a wrong number more
  believable (fluency trap, Reber & Schwarz 1999).
- **Minor: the season's story isn't said.** Jordan won by 2; you left 29 on your bench; Sharonda won the show and you started her 3 of
  13. Every fact is on the page, in three places; the "why" a grandma wants is their sum. Practitioner observation.

### L4: what they do next

- **Strength (R5 partly met).** Every Your team row has a chevron like the ladder's and opens the castaway's sheet (cast-W1); no new
  yellow; nothing competes with the look-deeper action (Hick 1952).
- **Major: the sheet drops the number you tapped.** Ori's row says 22; his sheet leads "+35.5 for · −4 against · 31.5 points" and
  lists every episode, with no mark of the 8 you started him. R5 asked for the sheet "at this game's split" for you. Information scent
  breaks when the destination doesn't confirm the cue that was followed (Pirolli & Card 1999).
- **Minor:** Waivers' move rows show no affordance (no chevron) though the plan says they open the castaway; "THIS SEASON'S MOVES"
  in the display face outshouts the status line "Over · no more moves" above it (Green & Swets 1966: the signal should be the status).
- Play again isn't in the W1 end frame; not judged here.

### Cross-layer

One element, three layers: the Your team reason (L3 meaning, L2 contradiction with the number's sign, L4 the sheet that doesn't
confirm it). Fixing the reason and the sheet's lead line together lifts L3 and L4. The sum gap is the one item that could be a data
bug rather than a design call; it should be checked before the screens go to the user.

### Fixes (ranked)

1. **The reason is the event that scored most for you** (sum of points by label over your starts; for a row below zero, the biggest
   loss), with its points: "Immunity wins · +9". L3 (+8), L2. If "named most" was deliberate, take it to the user as a named choice.
2. **Make the column add up.** Verify 48 vs 60 and Danny's missing row; if the remainder is real, end the section with one muted row
   ("Others · 12", or the castaway by name) so Your team sums to your ladder total. L3 Sincerity (+5).
3. **Open the sheet at "for you".** From a Your team row, lead with "22 for you · started 8 of 13 · 31.5 all season" and mute the
   episodes you didn't start him. L4 (+6), R5.
4. **Two lines a row, at most.** Move the holder words up beside the name (muted, "Sharonda · also Jordan's and Sam's") so the second
   line is only "Out Ep 13 · Started 8 of 13 · reason". Foundation (+3), R3.
5. **Say the season once, where regret lives.** Replace the "You" bench row's repeated number line with the biggest miss ("Most:
   Sharonda, Ep 12, +6"), or one line under LEFT ON THE BENCH tying it to the margin ("Jordan won by 2; 29 sat on your bench"). L3 (+3).
6. **Castaways speaks like Final once over:** "Whole season" for "Season so far", "Out Ep 13" for the red "EP13", holder plates kept on
   out castaways, the winner marked. L2 (+3).

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
