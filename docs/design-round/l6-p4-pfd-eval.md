# Lane 6 part 4: PFD evaluate

Perception-First Design evaluate, 2026-12-20, from frames only (390 px, 2x). Frames under `.ui-atlas/stories/game-types-sports/`:
`push/alex/bell.png` and `push-shown/alex/bell.png` (the bell after two Call it games end, before and after alex shows one);
`type-before-tape/Fan/season-points.png` (before) vs `p4-tape/Fan/season-points.png` (after); `p4-show/alex/{league,league-whole,games,home-sports}.png`
(held rows carry "Show"). Compared with part 3's [l6-p3-pfd-eval.md](l6-p3-pfd-eval.md), 69/100. The plugin's HTML rebuild and insight
log were skipped: this step writes this doc only.

## Context (step 0)
- **Audience:** a non-fan grandma's first view (what happened, is something mine waiting, what do I tap) and a sports data lover one
  tap down (score, who had it, started vs bench).
- **Design system:** custom tokens on Tailwind (Prime Time, DESIGN.md); confidence 85. Not a conversion page: L4 is "the next move".
- **Capture note:** `league-whole.png` shows the tab bar mid-page (the fixed bar caught at the first viewport's bottom) and cuts the
  RESULTS header under it. A capture artifact, not scored.

## What's noticed first, and the load

| Frame | Noticed first | Load (chunks in the first view) |
|---|---|---|
| Bell, held | "NOTIFICATIONS", then the two "…is over" lines | 4 rows + the phone switch: low. "Nothing new" above two 1m-old lines is the snag. |
| Bell, shown | "You were wrong: Bills won" (bold, top of NEW) | Same 4 rows. The verdict lands in one line; the score and who had it sit under it. |
| Season, before | the white line and the 883 tile; then the W-L grid | Card is one chunk (common region); "Your team" sentence adds a read. |
| Season, after | the same, plus the white leader dropping from the line's end to 883 | Leaders add 4 marks; the sentence is gone and Started / Bench headers replace it: net lighter. |
| League | "Eagles at Jets · Live", then five call titles | 5 calls + 2 longer games + "Show": medium; each call row is the same shape, so it scans as one list. |
| Games sheet | ZT Survivor art; in Sports, the two outlined Show boxes | Show boxes are the heaviest marks in the sports group. |
| Home, sports | Survivor hero; under the strips, three stacked Show boxes | Three identical outlined buttons in a column read as one repeated chunk; fine count, heavy weight. |

## Foundation (L0): 76 (part 3: 75)
- Strengths: the bell holds four rows and one switch; the season card's Started / Bench headers replace a 12-word sentence (Cowan 2010:
  a column header costs one chunk, a sentence several); Dak's stat line now wraps whole instead of "2 …".
- **Minor:** the league page's five live calls each end "game score hidden": the same phrase five times is noise the eye must skip
  (part 3's "SET" ×4 again). Say it once on the game's header ("Eagles at Jets · Live · score hidden").
- **Minor:** Home's three Show boxes are equal weight and stacked; three repeated outlined buttons out-shout the rows' titles.

## L1, first impression: 70 (72)
- Strengths: "You were wrong: Bills won" is the clearest first line the bell has had; the after season card keeps the white line
  the one full-light mark.
- **Major (season, after):** the new leader from the white line's end drops about 35 px (1x) to the 883 tile at the same weight and
  colour as the line. At 50 ms it reads as the line itself plunging in Wk 8, the one week the grid shows you won (Lindgaard 2006: the
  first read is fast and sticky; Wertheimer 1923, continuity: a stroke joined to a line's end is read as the line). The other three
  leaders angle too, so the whole graph seems to dip at its end.
- **Minor:** the Wk 8 tick sits about 15 px left of where the lines end, so "WK 8" doesn't sit under the last point (before and after).

## L2, processing fluency: 63 (68)
- **Major:** one state, four controls. A held result is a "Show" box on Home and the Games sheet, a chevron row ("game score hidden")
  on the league page's live calls, an eye-slash plus chevron in its RESULTS list, and an eye button in the scores strip, which sits a
  row above Bills at Chiefs' own Show on Home (two reveal controls for one game in one view). Same meaning, different marks is a
  prediction error each time (Clark 2013; Reber & Schwarz 1999).
- **Major (bell):** in the held frame "Nothing new" heads the sheet while the two 1m-old lines sit under EARLIER; after showing one,
  both lines jump to NEW and both reset to "now", though only one changed. The list reorders and re-dates what you didn't touch.
- **Minor:** a trophy marks "is over" and "You were wrong" alike: the icon promises a win the line doesn't have. The lane's own rule
  (sports losses red) isn't on the bell's loss line.
- **Minor:** "Pick'em · Week 12." wraps with a stray full stop.

## L3, perception bias: 68 (64)
- Strengths: the held lines tease without spoiling ("Your pick's result is waiting") and the shown line is honest and concrete
  ("27 to 24 · Sam and Riley had them": social proof that tells the data lover who beat you). Started 0 / Bench 158.5 on Dak shows the
  regret plainly without a sentence.
- **Major (cross-layer with L1):** the leader plunge frames a winning week as a collapse; a loss read where the data says a win.
- **Minor:** "You were wrong" before the outcome leads with the loss (Kahneman & Tversky 1979, about 2x weight). Kept honest, but
  "Bills won 27 to 24 · you had Chiefs" gives the same fact with the result first and lets the red do the verdict.

## L4, decision architecture: 64 (62)
- Strengths: Show is a real, one-tap move where the old chevron only opened the game; "3 results hidden · Show" says what's waiting.
- **Major:** where Show replaced the chevron, the row lost its scent of "open this game" (Pirolli & Card 1999). Grandma can't tell
  whether tapping "Eagles at Jets" opens the game or only Show does; the data lover can't tell how to see the picks without the score.
- **Minor:** "Show" names no object. On Eagles at Jets it might show the score, the picks' results or both. "Show score" (one game) and
  "Show results" (the week's picks) cost one word each.
- **Minor:** the bell's held lines carry no move of their own; "is waiting" points somewhere the line doesn't open in the frame.
- **Not checkable from frames:** whether Show asks first (the grandma-clear rule: every Reveal asks first) and has an Undo-free path back.

## Cross-layer
- The held-result vocabulary (Show / chevron / eye / eye-slash) fails L2 and L4 together: one mark everywhere fixes both.
- The season leaders fail L1 and L3 with one stroke.

## Overall: 69/100
`(76 x 1.5 + 70 + 63 + 68 + 64) / 5.5 = 68.9`. Level with part 3: the bell's shown line, Started / Bench and Show as a real move
paid off; one state drawn four ways, the bell's reshuffle and the leader plunge took it back.

## Top fixes
1. One held-result control on every surface: the same labelled box ("Show score" / "Show results") on the league page's live game
   header and RESULTS, Home, the Games sheet; the scores strip's eye and a row's Show for the same game never both in one view. Keep
   the row's own tap opening the game (title area) with Show as its separate target (L2, L4): about +3.
2. Season leaders as elbows in the label gutter (out flat from the line's end, then down), hairline and a third of the light, so no
   leader continues a line's slope; or separate the ends by scaling the last weeks so leaders aren't needed (L1, L3): about +3.
3. Bell: a line stays NEW until opened and keeps its first time; showing one result changes only that line; a held line gets a neutral
   icon and the game's kind ("Who wins · Bills at Chiefs is over"), the loss line its red (L2): about +2.
4. "game score hidden" once on the live game's header, not on each call (L0): about +1.
5. Lead the shown line with the result, "Bills won 27 to 24 · you had Chiefs" (L3): about +1.
6. Put "WK 8" under the last point (L1): under +1.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
