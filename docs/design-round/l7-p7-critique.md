**Score: 21/32 (66%, Acceptable, at the edge of Good)** on Nielsen's ten heuristics, 0-4 each; 5 and 9 are n/a (nothing to do or get wrong on a finished game), so the maximum is 32, not 40.

## The finished lineup game's page: the critique (lane 7, part 7 (2))

`impeccable critique`, run on the frames at 390 in `.ui-atlas/stories/game-types/l7p7-after/` compared with `l7p7-before/`. The design is
in l7-p7-page-intent.md, l7-p7-page-pfd.md and l7-p7-page-shape.md. House rules: DESIGN.md (Prime Time). The page serves two readers: a
grandma who wants to know how her season went and why, and a data lover who will add up the column.

Method: ⚠️ partly degraded. The design review (Assessment A) ran in this context, from the frames plus a read of the diff. The detector
(Assessment B, `impeccable detect`) ran as a separate sub-agent on `league-page.tsx`, `waivers.tsx` and `waiver-view.ts`. It found
nothing in any of them (exit 0). It reads source only, so everything below comes from the frames. There was no browser overlay: the
review was of pre-rendered frames. No snapshot was saved to `.impeccable/critique/`, because the caller allowed writing this one doc only.

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | "Over · no more moves" and "ended Ep 13" are right. A finalist reads "Out Ep 13", the same as an early boot |
| 2 | Match with the real world | 2 | A reason that names a positive event on a negative row; "Started 10 of 13" for someone out in Ep 10; "only you" reads as part of "Voted out" |
| 3 | User control and freedom | 3 | Every row opens its sheet, and Back works |
| 4 | Consistency and standards | 3 | Uses the ladder's grammar (label head, aside, aligned numerals, chevrons). The rows are taller than the ladder's |
| 5 | Error prevention | n/a | Nothing to do on a finished game |
| 6 | Recognition rather than recall | 2 | A row says 22 for you; its sheet opens on 31.5 for the season and never marks the episodes you started |
| 7 | Flexibility and efficiency | 3 | Castaways opens on Everyone; drill-downs everywhere |
| 8 | Aesthetic and minimalist design | 2 | Four facts in one muted line; rows wrap to three lines |
| 9 | Error recovery | n/a | No error states in scope |
| 10 | Help and documentation | 3 | The column's unit is said once; "a tie is half a win"; How waivers work stays |
| **Total** | | **21/32** | **Acceptable (66%)** |

**Specificity.** This belongs to this product. Faces, the show's own events, and "Could have had 29 points more" all speak this app's
language, and the structure (Your team, then the couch's bench, then the grid) answers the brief's question in the right order. The
weaknesses are in the data the rows carry, not in the layout.

**What's working.** (1) Your team lands straight under the ladder, at the second question's place, without outshouting the ladder: no
bars and no yellow. (2) The Waivers page went from a false present tense ("Nothing to do this week · Your team plays as it is") to a true
past tense with the season's moves. This is the biggest gain in honesty. (3) The watcher (end-casey) gets no empty Your team; the bench
stays, and it reads complete.

## Findings, by severity

**P1-1. The reason is the label named most often, not the one that scored most (it breaks the shape brief).** Frame: end-alex
tabs-W1-mine. Ori's 22 points are explained by "Voted with the majority ×2" (worth about +2). Jenna's −0.5 is explained by "3rd in
the Immunity challenge", a positive event on a negative row. Mike's "Voted out" on −3 is the only reason that reads right, and only by
luck. `teamSeasonOf` counts labels (`whys`), and the shape brief says "the castaway's most-scoring event … by the game's own scoring".
**Fix:** sum each label's points over the started episodes and name the label with the largest total in the row's direction: the
biggest positive when the row is positive, the biggest negative when it's negative. The per-event points are already in the sheet's
read (`scoringWeeks`). Keep "×N" as the count of that label.

**P1-2. The column doesn't add up to your total, and a castaway you held has no row.** Frames: end-alex tabs-W1-mine and
waivers-W1-whole. Alex's rows sum to 48 (22+12.5+11+6+0+0−0.5−3), but the ladder says 60. Waivers says "You got Ori for Danny after
Ep 3", yet Danny has no row. Riley's rows do sum to Riley's 47.5, but Riley's Danny (dropped after Ep 9) is also missing. Either the
fixture's moves disagree with its lineups, or the read drops castaways from early weeks or the bench. A data lover adds this column
first. **Fix:** verify `wg.table` weeks against the moves for both seats. Every castaway held for even one episode gets a row
("Yours Ep 1–3 · started 2 of 3", or "On your bench all season"). Add a check that the rows sum to the seat's total, in
`tests/team-season.test.js` and on the fixture.

**P1-3. Opening a row loses its own number.** Frame: end-alex cast-W1. The row says 22 for you in 8 starts. The sheet opens on
"+35.5 for · −4 against · 31.5 points" for the whole season and doesn't say which episodes you started. The intent asked for the sheet
"at this game's split". **Fix:** when the sheet is opened from Your team, add one line under its head, "22 for you · started 8 of 10",
and tag each episode block "Started", "On your bench" or "Not yours", with the ones you didn't start in the muted ink. This uses the
same data as the row.

**P2-4. "Started 10 of 13" uses the wrong denominator.** Frames: end-alex tabs-W1-mine (Jelly "Out Ep 10 · Started 10 of 13", Eric
"Out Ep 9 · Started 9 of 13") and end-riley (Ori "Started 12 of 13"). 13 is the season (`eps = max weeks`). The meaningful count is
the episodes they were yours, which `held` already carries and nothing uses. **Fix:** "Started 8 of 10". When starts equal held,
"Started every episode" ("every week he was yours" is longer). The grandma reads it as loyalty; the data lover reads it as usage.

**P2-5. Rows wrap to three lines, and the muted line carries four facts.** Frames: end-alex tabs-W1-mine (Jenna: "Out Ep 11 · Started
3 of 13 · 3rd in the Immunity challenge · also Jordan's and Sam's", three lines) and tabs-W4-mine (the same rows). The PFD's R3 caps a
row at three things beside the face, and the intent says rows "at the ladder's height or less". These are about 75 px; the ladder's
are about 57. **Fix:** put the status on the name line as a muted suffix ("Jenna  out Ep 11", in `text-detail`, keeping the name
whole). The small line then carries only "started 3 of 6 · Immunity 3rd". Use the rulebook's short event names for the reason, and
keep the long one for the sheet. Ownership comes last and only when it's unusual (P2-6), so a line never runs past two at 390.
Re-shoot the longest row.

**P2-6. "only you" is ambiguous.** Frame: end-riley tabs-W1-mine. In Maggie's "Out Ep 13 · Started 3 of 13 · Voted out · only you",
"only you" wraps onto its own line and reads as "only you voted her out". **Fix:** "nobody else had her" (pronoun from the cast data,
"them" when unknown), or "yours alone". Either can't be read as part of the reason.

**P2-7. Finalists are flattened into boots.** Frames: end-alex tabs-W1-mine (Ori "Out Ep 13", greyed, the same as Devin's Ep 8) and
tabs-W1-castaways (Ori, Lewis, Linnea, Maggie and Mike all show a red "EP13"). Sharonda, the winner, gets no status at all. At the
end, the finish is the story: "Runner-up" is the show's word, "Out Ep 13" isn't. **Fix:** anyone who left in the last episode reads
their finish ("Runner-up", "3rd", "Final 5"), and finalists keep their colour. The winner reads "Won". Apply this in Your team and
on the Castaways tab's tag. Where the season has no place data, fall back to "Final episode" over "Out Ep 13".

**P2-8. "Season so far" on a finished season.** Frame: end-alex tabs-W1-castaways, in the second dropdown. This is the same false
present tense the Waivers page just lost (PFD L3, Grice's quality). **Fix:** once the game is over, label it "Whole season".

**P3-9. Waivers' season list is flat.** Frames: end-alex waivers-W1-whole (13 rows) and waivers-W5-whole. Every row repeats "after
Ep N", and your own moves are only slightly brighter. **Fix (next pass):** group the rows under small "After Ep 6" heads, and light
your rows the way the ladder lights yours.

**P3-10. Your season has no one-line answer.** Frame: end-alex tabs-W1-mine. The lede under the tabs is all Jordan ("Jordan won by 2
points · led since Ep 7"). Your team lists the parts but never says the sum ("Ori, Eric and Jelly made 45.5 of your 60; 29 left on the
bench"). Since this adds a claim, the user should decide (see the questions below). It isn't in the batch.

**P3-11.** Frame: end-alex tabs-W4-mine. In Left on the bench, Ada's row (the bot) has no chevron while the others do. That's fine if
it opens nothing, but make the row non-interactive in its pressed state too. The record header's caps label next to the sentence-case
aside reads fine.

**Persona red flags.** *Grandma:* "Voted with the majority ×2" can't be why Ori got 22; "only you" reads as part of "Voted out"; a
runner-up greyed like an early boot. *Data lover:* the column sums to 48 against 60; "of 13" on castaways who were never yours for
13; the sheet's 31.5 against the row's 22. *Casey (the watcher):* clean.

**Questions to consider.** Should Your team carry a one-line season sum (P3-10), or does the end card's second card already say it?
Is the reason better as an event with its points ("Immunity ×3 · +9") rather than a count, since it answers "why"?

Questions skipped: the caller (a design-round lane) asked for the score and the batch only; the user's choices go through the lane's
pause.

## The one batch (8)

1. **Reason by points, not by count:** the label with the largest signed total in the row's direction (P1-1).
2. **Reconcile the column:** every castaway held gets a row (Danny), the rows sum to the seat's total, with a test (P1-2).
3. **"Started 8 of 10":** `held` as the denominator, and "every episode" when starts equal held (P2-4).
4. **Two lines a row:** status on the name line, then "started · short reason", ownership only when unusual; re-shoot the longest row at 390 (P2-5).
5. **Ownership in plain words:** "nobody else had her" instead of "only you" (P2-6).
6. **Name the finish:** "Runner-up", "3rd" or "Won" for anyone in the last episode, in colour, in Your team and on the Castaways tag (P2-7).
7. **The sheet keeps the row's number:** "22 for you · started 8 of 10" and per-episode Started / On your bench / Not yours tags (P1-3).
8. **"Whole season"** in place of "Season so far" once over (P2-8).
