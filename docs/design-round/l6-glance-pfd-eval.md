# Lane 6's glances: Perception-First Design (evaluate), 2026-12-20

Step 4's PFD half, run once on the same after frames as [l6-glance-critique.md](l6-glance-critique.md), judged against the
R1-R5 of [l6-glance-first-view.md](l6-glance-first-view.md). Screenshots only: no HTML rebuild of the fixes (the check writes no
code) and no insight log (the corpus is outside this step's three docs).

**Context.** Audience: a couch member between plays or opening the app on Monday (the grandma) and the sports fan who wants the
numbers (the data lover). Intent: three answers a row (a pick due? how am I doing? something unseen?) without spoiling. Not a
conversion page: success is the right row read in one look and one tap down. Framework: Next.js + Tailwind tokens per DESIGN.md
(Prime Time); no PFD web profile matches (confidence < 70), so general principles apply.

## Foundation (L0): 62/100 (pass, weak)
- Rows are three chunks (name, faces + line, chevron), inside Cowan's 3-5. But six rows under one head repeat one fact
  ("score hidden") and the matchup head already says Live, so the column costs scanning for no new information (Sweller 1988:
  extraneous load). **Major.**
- casey's tab: four identical "Join" boxes and "2 playing" lines, then "2 more to join" and "Playing alone · 1": seven same-weight
  choices before anything about the game (Hick 1952). **Minor.**
- Strength: the held rule shrinks the line to one fact; no tallies, no scenario lines.

## Layer 1, first impression: 55/100 (fail)
- At 50 ms (Lindgaard 2006) the strongest marks on the league tab are the tracked capital names and the faces, not the state; a
  held row looks like any row. R2 asked for the eye in a fixed right slot; the rows end in a chevron. **Major.**
- Home: three plain text rows under the Scores strip, no logos and no live marker; Eagles at Jets (live) and Bills at Chiefs
  (finished) look the same. **Major.**
- Strength: the sheet's team-logo tiles make the sports rows findable by sight.

## Layer 2, processing fluency: 45/100 (fail)
- One game, three names (Reber & Schwarz 1999: inconsistency reads as less true): "PICK'EM · WEEK 12", "This week's picks",
  "Pick'em · Week 12"; "CALL IT" for Who wins. **Major.**
- "score hidden" (Eagles at Jets) beside "results hidden" (Bills at Chiefs) on two same-shaped Home rows; the reader takes two
  words as two states (Alter & Oppenheimer 2009). The difference (live vs final) is real but unmarked. **Minor.**
- One row, two looks: logos on the sheet, none on Home; the sheet's "SPORTS" label in a different face from "YOUR GAMES"
  (Wertheimer 1923, similarity). **Major.**
- Strength: "hidden" is the only shield word on the glances; "Held" is gone.

## Layer 3, perception bias: 70/100 (pass)
- R4 holds: no held row varies with its result (Clark 2013: no prediction error to give the score away). The strongest layer.
- "+1" in italics beside "3 results hidden" is a face overflow that reads as a point earned. **Minor.**
- "MORE THAN 41 POINTS?" over "Your pick: Over 41.5": the name and the stake disagree, a small prediction error. **Minor.**

## Layer 4, decision architecture: 50/100 (fail)
- R5: no Show anywhere on a row; to see one score the person opens the game (Thaler & Sunstein 2008: the wanted action isn't the
  easy one). **Major.**
- The sheet folds the live Eagles at Jets under "1 more" while a finished game shows; the Pick'em row carries Jets and Giants
  logos, weak scent for a 7-game week (Pirolli & Card 1999). **Major.**
- The draft's yellow dot shows on the sheet but the move is absent on Home and undotted on the league tab (Green & Swets 1966:
  one signal, three strengths). **Minor.**
- casey: no watcher line for the couch's games (spec: "Score hidden", "Jordan leads…"); "2 playing" says nothing about the game.

## Cross-layer
- **The verdict not built:** the first-view's "head carries the eye and Show once; rows say only the pick" would fix L0's
  repetition, L1's missing state mark and L4's missing Show in one change.
- **One row component in name only:** the sheet, Home and the tab render three looks of one row (L1, L2).

## Overall: 57/100
(62 × 1.5 + 55 + 45 + 70 + 50) / 5.5 = 56.9. No caps (Foundation and L1 ≥ 40; no Critical). Closest anchor: mediocre. The
spoiler promise is kept perfectly; the glance's state and action aren't yet where the eye lands first.

## Top 3 fixes
1. League tab under a head: the eye and "Show" on the head once; rows "Your pick: Eagles" with no "score hidden". Elsewhere
   (Home, the sheet, longer games) the eye + Show in the right slot, asking first. L0, L1, L4: about +10 overall.
2. play-name.ts's names on all three surfaces ("This week's picks", "Who wins"), and Home rendering the sheet's row (logos, live
   marker, the draft row with its dot). L1, L2: about +6.
3. The sheet orders live, due, held, rest; a week of games gets the league's mark, not one game's logos. L4: about +3.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
