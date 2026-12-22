## Impeccable critique: the watch along's chip, row and door (lane 7, part 4)

**Score: 24/36 (67%, Acceptable, one point under Good).** Heuristic 9 (error recovery) is n/a: the chip, row and door only read; nothing can be entered or go wrong.

Method: partly degraded. Assessment A (this design review) ran in this context because the frames had to be read here for the PFD evaluation and the cold read anyway; Assessment B (the impeccable detector) ran as a separate sub-agent and its output was read only after A's findings were written down. Browser injection was skipped: the frames are pre-rendered PNGs and no live server was started.

Frames read (25): before `l7p4-before/mid-alex` door-W4, door-W17, door-W20, chip-W15, chip-W17r; after `l7p4-after/mid-alex` door-W4, door-W14, door-W15, door-W16, door-W17, door-W17r, door-W18, door-W20, chip-W17r, chip-W20; `mid-riley` door-W4, door-W17; `final-alex` door-W4, door-W14, door-W17, door-W20, chip-W15; `before-alex` door-W4, door-W14, door-W17, door-W20.

**One fact about the evidence comes first.** The `final-alex` frames were taken 05:52 to 05:57. The last edits to `watch-overview.tsx` (05:57), `live-games.ts` (06:00) and `live-cards.tsx` (06:04) came after them, so the final frames show an older build. The mid, mid-riley and before-alex frames (06:06 to 06:21) are current. Findings seen only in the final frames are marked "recheck".

### Ranked findings

1. **[P1] Knockouts: the cut line covers seats that are already out, and the window can hide every safe seat.** In `mid-riley/door-W17` the Live Red "CUT AFTER EP 6" rule is the first thing in the card, with Alex (2nd), "Out You" and "Out Sam" all below it. Jordan, the one safe seat, is windowed away. The page reads "all three of these get cut tonight", when two are already gone and only Alex is at risk. In `mid-alex/door-W17` the same thing happens on a smaller scale: "Out Riley" sits in the band under the line beside You. The faded row is too quiet a signal to beat the line's meaning.
   **Fix:** the window always keeps the last safe seat above the line. Only seats still in sit around the line. Seats already cut go after it in their own group behind a plain hairline (no second red), and each one says when it went ("Out Ep 4"), so the bottom of the card reads as history.

2. **[P1] Head to head: a record with no key, in an order the record can't explain.** In `final-alex/door-W4` (recheck), Jordan at 2–1–6 is 1st, above Riley at 3–2–4. Someone reading the numbers as wins–losses–ties sees a worse record ranked higher; the order only works because a tie earns something. `before-alex/door-W4` shows "0–0" (two parts) and mid shows "2–0–2" (three parts), so the format changes shape as the season goes. The data lover can't find the ranking points and a grandma can't read the triple at all.
   **Fix:** use the three-part form from the first night on ("0–0–0"), and put a small caption "W–L–T" once in the card head, where "First to 50" sits on the race. Whether to also show standings points beside the record is **a choice for the product owner** (it adds a column, but it makes the order provable).

3. **[P1] The whole-name fix for the row has no current frame that proves it.** Every frame where the row holds a long first name ("Sharo…" beside Mike and Ori, with free space to its right) is in `final-alex` (chip-W15, door-W4, door-W14, door-W17, door-W20), and all of them predate the `Person` edit in `watch-overview.tsx`. No current frame has a long name in the row.
   **Fix:** retake `final-alex` and add a mid witness whose lineup includes Sharonda. Also check that a whole name plus "BENCH" still fits at 390 with the row scrolling under its fade.

4. **[P2] Head to head's door leads with the season, not tonight.** In `mid-riley/door-W4` the five-row record ladder fills the pane, and "TONIGHT · ADA" (the night's actual matchup) starts below the fold. The chip says "LEVEL" while the ladder's first row says "1st", and the row says "Playing Ada" without the score. That's three readings of one game that don't line up. PFD's R5 says the door opens on tonight's opponent, and PFD owns what is noticed first.
   **Fix:** in a head-to-head door, put the two lineups for tonight with their running scores first and the record ladder below them. The row says the matchup with its state ("Level with Ada", "Up 4 on Ada"), which ties the chip's word to a name.

5. **[P2] On the chosen row, an empty bar track looks like a full bar.** In `before-alex/door-W14` and `before-alex/door-W17` everyone has 0, yet You's row shows a solid grey bar on the lifted plate while the others' tracks almost disappear. At a glance, You is out in front. The same lifted track also gives You's 21 a visibly longer "background" in `mid-alex/door-W17`.
   **Fix:** draw the track relative to the plate it sits on (one low-contrast track token on both the rest row and the lift), or draw no bars until somebody has a point. "No places before anyone has a point" already exists, and bars should follow the same rule.

6. **[P2] Half-lines of the previous card show through above the chips.** In every door frame a band about 12 px tall between the clock slider and the chip row shows cut-off text: "nothing yet" (`mid-alex/door-W4`), "Your lineup · 0 / Riley's lineup · 0" (`mid-alex/door-W17r`), "Cut & Redraft EARLY" (`mid-alex/door-W16`). The door's new scroll puts more of the previous card into that band. It looks broken, and it sits in the first place the eye goes.
   **Fix:** give the chip panel's sticky top an opaque background that meets the slider band, or start the scroll area below it.

7. **[P2] An ended game still looks live, and a race's finish doesn't show the winner (recheck).** `final-alex/door-W14`: Jordan 52 and You 50 both have bars filled to the end, so only the row's "Jordan won · you were 2nd" tells you who won. Every final door still has the "EARLY" pill and a live "Compare with" (W14, W17, W20). Because these frames predate the last edits, recheck them before deciding.
   **Fix:** after a game ends, the pill goes and the winner's row carries "Won" in the place column (or a finish mark at the end of the bar). The compare can stay as history, labelled with the last episode.

8. **[P2] Which rival "Compare with" starts on doesn't follow the shape's rule, and a single option still shows as a control.** The shape says to start on the seat just above you, else the one below. In `mid-alex/door-W14` and `door-W15` it starts on Riley, who is tied with you and listed below, instead of Jordan above. In `before-alex/door-W14` and `door-W17` it starts on Jordan, the bottom seat, instead of Riley next to you. In `mid-alex/door-W17` it is a one-option segmented control ("Jordan" alone).
   **Fix:** **a choice for the product owner:** "the seat just above you" or "your nearest rival, ties included". Then hold every door to it. With one option, show the two lineups with no chooser.

9. **[P3] One card, two units.** `mid-alex/door-W18` (The Market) ranks people by dollars, then shows "Your lineup · 0" in points with nothing tying the two together. **Fix:** say the lineup's unit and its link to worth ("Your lineup · 0 pts tonight"), or show the lineup's dollars.

10. **[P3] The stages game doesn't name its stage in the door, and its row has no faces.** `mid-alex/chip-W17r` reads "New draft · 2.5 points behind Riley" over an empty 52 px band. "New draft" can be read as a task ("do I have to draft?"). `door-W17r`'s ladder (10, 9.5, 4.5, 2) never says it's the stage's scores. **Fix:** the card head carries the stage as its pill ("New draft", in the place "First to 50" uses), and the row reads "New draft scoring". The stage's own lineup is already on the shape's "Left" list.

11. **[P3] Game swatches next to each other can share a colour.** In `mid-alex/door-W17` Secret Roles and Guillotine are side by side, both orange, and the colours change between before and after runs. **Fix:** give swatches in chip order from a fixed sequence so neighbours always differ. This predates this part.

12. **[P3, out of scope] The cast rail still cuts "Sharo…"** in every frame, against the "full names, never cut" bar. It's a different component, and this part left it alone on purpose. It belongs on the backlog.

### Heuristic scores

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | The chip and row now state the game's live position in its own unit. "EARLY" never explains itself and stays on finished games (recheck). |
| 2 | Match with the real world | 2 | A record with no key whose order it can't explain; "New draft" reads as a task; already-out seats sit under the cut. |
| 3 | User control and freedom | 3 | One tap opens a door and the chevron closes it. Compare is free. The door's scroll now lands on the card. |
| 4 | Consistency and standards | 2 | Record "0–0" turns into "2–0–2"; bars on points rows but not team rows; the compare start follows no one rule; chip "LEVEL" against ladder "1st". |
| 5 | Error prevention | 3 | Read-only; the risk is a wrong belief (findings 1, 2 and 5), not a wrong action. |
| 6 | Recognition rather than recall | 3 | The row names the rival and the door names the unit. The record's W–L–T order has to be known in advance. |
| 7 | Flexibility and efficiency | 3 | A glance on the row, the table one tap down, compare for the data lover. |
| 8 | Aesthetic and minimalist design | 3 | Clean, one yellow (Score it), the cut a single Live Red rule. Noise: the cut-off text band and a one-option compare. |
| 9 | Error recovery | n/a | Nothing to enter. |
| 10 | Help and documentation | 2 | "No explaining copy" is the product's rule, but the record's key and the "Early" pill need a word from somewhere. |
| **Total** | | **24/36** | **Acceptable (67%)** |

### Design specificity
It feels made for this product. Condensed italic ordinals, the Live Red cut rule in caption caps, stacked team faces and the dark broadcast plate all read as a game show's lower third, not a generic leaderboard. The one place it falls back to a stock pattern is the "Compare with" segmented control, especially with a single option.

Detector (Assessment B): `watch-along.tsx` and `live-cards.tsx` are clean. `watch-overview.tsx` has 2 `design-system-color` findings (lines 253 and 859, `#000` inside a `mask-image` gradient). Both are false positives: a mask only reads alpha, and neither line changed in this part. The detector caught nothing the review missed. It can't see findings 1 to 8 because they are rendering and data-meaning problems, not markup patterns.

### What's working
- **The row now tells the truth in the game's unit.** "3 episodes won · 1 episode behind Jordan" (it used to say "21 episodes won"), "0.5 points ahead of Riley and Sam" where it used to rank one seat ("3rd"), and "1 point from safe · cut after Ep 6". Each row is one claim, said once and true as it reads.
- **Team rows.** "You and Jordan · 29" over "Riley and Sam · 28.5" with stacked faces (`mid-alex/door-W20`) is the clearest door in the set: one row per team, and your team lifted.
- **The door's scroll fix works.** Every current door frame opens with its card's head right under the overview, where it used to show the bottom of the previous game.

### Cognitive load
Two of the eight checklist items fail, so the load is moderate. **Working memory:** the record triple asks you to recall W–L–T order. **Visual hierarchy:** in a head-to-head door, the season outweighs tonight. The chip row holds up to 13 games but shows four at a time and scrolls, which is fine.

### Emotional journey
The low point is the Knockouts door seen by someone already cut (`mid-riley/door-W17`): their own row sits on the lift under a red line, and the card seems to say they're being cut again. The high point should be a win, but `final-alex/door-W17` ("You won") looks just like a mid-season table with two faded rows. The end of a game has no moment of its own here (recheck after the retake).

### Persona red flags
- **Jordan (first-timer):** stops at "2–0–2" and can't say which number is wins. Reads "New draft" as a job to do. Doesn't know what "EARLY" means.
- **Casey (one glance from the TV):** a head-to-head door needs a scroll to reach tonight's matchup. The cut-off text band above the chips catches the eye first.
- **The couch's grandma (project persona, from the product bar):** in `before-alex/door-W14`, sees You with the only visible bar and believes she's winning a game where nobody has scored.

### Questions for the product owner
1. Head to head's record: a "W–L–T" caption alone, or the caption plus a standings-points column?
2. Which rival should "Compare with" start on: the seat just above you, or your nearest rival with ties counted?
3. A finished game in the watch along: keep the table quiet, or give the winner's row a marked moment (a "Won" place, a finish mark)?
