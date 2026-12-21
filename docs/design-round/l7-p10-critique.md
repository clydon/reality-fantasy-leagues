# Lane 7, part 10: the lineup watch along, the check (impeccable critique)

Method: dual-agent. Assessment A was a design review of the 11 frames, the intent, PFD and shape docs, and DESIGN.md. Assessment B ran the impeccable detector on `src/new/show/live-cards.tsx` and `watch-overview.tsx` and grepped them. The main session then read the key frames itself. The browser overlay was skipped because the frames come from fixtures and were captured separately.

Frames, all at 390 px, under `.ui-atlas/stories/game-types/`:
- **Before:** `l7p10-scored/mid-alex/door-W1-whole`, `mid-riley/door-W4`.
- **After, mid-season:** `l7p10-after/mid-alex/{chip,door-W1-whole,pair}-W1`, `mid-riley/{chip,door-W4-whole,pair}-W4`.
- **After, finale night:** `final-alex/{door-W1-whole,pair-W1}`.
- **After, game over:** `final-riley/door-W4-whole`.

## Score

Nielsen's heuristics, scored 0 to 4 each: **22/32**. That puts it in the good band; it doesn't ship until the P0 below is fixed. Two heuristics are n/a: H5 (error prevention) and H9 (error recovery), because the surface only reads and opens things and has no inputs or errors.

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of status | 3 | The row shows the standing, signed points and the bench. On finale night the bench cell and section vanish without a word. |
| 2 | Match with the real world | 3 | Moments use the show's own words. "+1 −0.5" makes a grandma do a sum. |
| 3 | User control and freedom | 3 | Only one pair is open at a time and a second tap closes it. Opening a pair scrolls the totals away. |
| 4 | Consistency and standards | 2 | Mike is "+1 −0.5" on the row but "+0.5" in the door. The pairs have no chevron, unlike every other expander. "Nothing yet" appears twice. |
| 5 | Error prevention | n/a | Read only. |
| 6 | Recognition rather than recall | 3 | The fold removes the need to check pairs one by one. Nothing links your bench to the rival's starter. |
| 7 | Flexibility and efficiency | 3 | The row is a glance, the door is one tap, and Bench jumps to its section. |
| 8 | Aesthetic and minimalist design | 3 | The fold is a real cut. The bench table is now the door's biggest block. |
| 9 | Error recovery | n/a | No errors. |
| 10 | Help | 2 | Nothing says a pair can be tapped, or that the bench sum doesn't count. |

**Detector:** it exited clean, with 0 anti-patterns. It raised 3 advisories, all false positives: `#000` mask-gradient stops at live-cards.tsx:238 and watch-overview.tsx:255 and :892. The grep found one real literal it missed: `bg-[#121018]/45` at live-cards.tsx:556, which should be the `chyron-foreground` token. It also found older caps text under 12 px (the 10 px "Calls" label at watch-overview.tsx:270 and the 10.5 px badge at live-cards.tsx:151). Neither is part 10's.

## Priority issues, ranked, with the fix

1. **[P0] The game-over ladder contradicts both the end line and its own column** (`final-riley/door-W4-whole`).
   - The row says "Jordan won · you were 4th", but Standings put Ada 1st.
   - Under the "Won–lost–tied" heading, Alex is 5th at 4–1–3 while You are 4th at 3–4–2.
   - This is the last thing anyone reads about the season, and it isn't credible.
   - Fix:
     - Sort the final ladder by the game's real ranking rule, and make row 1 agree with the end line.
     - If the rule isn't won–lost–tied (points for, or a final), show the column it actually sorts by, or say "Jordan won the final".
   - Check the data first: the mid-season ladder (`mid-riley`) is consistent, so the champion's source or the final sort has drifted. Strictly this is part 5's ladder, but it's in part 10's frame.

2. **[P1] An opened pair is taller than the door's window** (`pair-W1`, `pair-W4`).
   - Between the sticky row and the chat seam there are about 300 CSS px.
   - The two 160 px columns wrap each moment to 3 lines ("Tribe won the / Immunity / challenge"), so the region runs about 300 px.
   - The cells' tops clip under the sticky row and the two totals scroll away, which is exactly when the data lover wants them.
   - Fix:
     - Once open, stack the moments full width (yours, then theirs, each 326 px, one line a moment) under the two cell heads.
     - Give the region `scroll-margin-top` equal to the sticky row's height and scroll with `block: "start"`.

3. **[P1] Nothing shows that a pair can be tapped.**
   - At rest, `bg-secondary` cells look like every static panel, so the whole second level (A6) is undiscoverable. That fails "depth one tap down".
   - Fix: a 14 px chevron-down in each cell's lower inner corner that turns on open, the same glyph the Castaways row uses. The cells already carry `aria-expanded`, so screen readers are covered.

4. **[P1] The night's most telling fact goes unsaid: your bench against their starter.**
   - Riley benched Ori (+1) and Ada started him. Riley is "Down 0.5 to Ada".
   - The opened pair says "Only Ada started Ori" and the bench table says "You · Ori +1", but they never meet.
   - Fix: append it to A7's ownership line for the rival's face: "Only Ada started Ori · on your bench". It's a fact, not a loss frame, so PFD R5 holds.

5. **[P2] One face, two notations.**
   - Mike reads "+1 −0.5" on the row and "+0.5" in the door's cell, while the kicker "Down 0.5" is a net.
   - Fix: keep the net as the door's number and lead its reason line with the split ("+1 −0.5 · Immunity · Sat out a challenge"), so the row's notation appears in the door verbatim. Change the row only if a 390 test shows the split confuses.

6. **[P2] Caps on phrases and a sentence (DESIGN: caps are "a word or two").**
   - Phrases set as caps labels: "ON BOTH LINEUPS", "ON THE BENCH TONIGHT", "ON THE BENCH THIS SEASON".
   - "Same lineup as {name} tonight" (live-cards.tsx:400) renders as an all-caps sentence.
   - Fix:
     - Shorten the labels to "Both started", "Bench" and "Bench this season".
     - Set the "Same lineup" line in sentence-case `text-detail`, as the row's kicker is.

7. **[P2] The bench table outweighs the comparison.**
   - In Lineup League its 4 × 48 px rows are the door's largest block.
   - It repeats "Ori +1" three times, and it brings in Riley, who isn't in the ladder's three shown seats. PFD R2 said the bench never outweighs the pair.
   - Fix: show only your row and the compared seat's, then a muted "Everyone's bench" disclosure. Rivals already shows just the two.

8. **[P2] Finale night is any Wednesday.**
   - Only the muted kicker's "Finale ·" marks it.
   - "6 points behind Jordan", with tonight's +0.5 against +2, never says whether it's still catchable.
   - The bench section disappears with no note (`BenchTonight` returns null).
   - Fix:
     - Let the finale kicker say the stakes in words: "Finale · 6 behind Jordan · Devin and Mike still to score".
     - When no seat benches anyone, write one muted line ("No benches on the finale") rather than silence.
   - Peak-end says the last night earns its own line.

9. **[P3] Polish.**
   - **"Nothing yet" twice:** in the finale's open Devin pair, drop the region's line ("Nothing has counted for Devin yet") when the cell already says "Nothing yet".
   - **Edge fade:** apply the row's fade only on real overflow, so "Maggie" stays whole (`chip-W1`; shape A2 promised it fits).
   - **Reason breaks:** break the door's reason line only at " · ", so "Sat / out a challenge" doesn't split.

## What works

- **The fold.** The before build drew three equal pairs, two of them Brady against Brady. Now there's one quiet "On both lineups" line and the one pair that differs, and the numbers reconcile (+1 +1 +1 = +3; +1 +1 +0.5 = +2.5). That is the biggest cut in load on the screen.
- **Signed truth.** The before build's "0.5 · Immunity" was a lie by proximity: the half point came from two moments. It's now "+0.5" over "Immunity · Sat out a challenge". Opened, the moments read for, nothing, against, number first, with true minus signs. Minus and zero are muted, never red or green.
- **The first view is a grandma's.**
  - The row is four chunks: a sentence kicker ("4.5 points ahead of Jordan"), three faces with signed points, and the pinned Bench cell.
  - It replaces the before build's clipped "BENC" peek.
  - The screen's one yellow stays Score it. The card link is ink, not chyron.
- **Ownership is said only where it's news.** "Only you started Mike" and "Also started by…" appear; "everyone has Brady" never does. The bench is a fact, never "left 6 on the bench".
- **Three Voices hold inside the card:** reading-width rows, italic figures, caps only on labels (except item 6).

## Not done in this run

- The critique snapshot under `.impeccable/critique/` was not written, because this step writes only this doc.
- No questions were put to the user here; that is the main session's to do after the fix batch.
