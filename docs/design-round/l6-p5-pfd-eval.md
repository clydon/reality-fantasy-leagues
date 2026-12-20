# Lane 6 part 5: PFD evaluate

Perception-First Design evaluate, 2026-12-20, from frames only (390 px, 2x). Frames under `.ui-atlas/stories/game-types-sports/`:
`p4-after/alex/{home-sports,games,league,league-whole}.png` (before) vs `p5-show/alex/` (held, default shield, plus `bell.png`),
`p5-live/alex/{home-sports,league,league-whole}.png` (alex showed Eagles at Jets) and `p5-hide/alex/settings.png` (Hide starters until
kickoff). Compared with part 4's [l6-p4-pfd-eval.md](l6-p4-pfd-eval.md), 69/100. The plugin's HTML rebuild and insight log were skipped.

## Context (step 0)
- **Audience:** a non-fan grandma's first view (what happened, is something mine waiting, what do I tap) and a sports data lover one
  tap down (score, how my pick stands).
- **Design system:** custom tokens on Tailwind (Prime Time, DESIGN.md); confidence 85. Not a conversion page: L4 is "the next move".
- **Not scored:** display caps on game names in lists (type pass waiting on a merge); the fixture's 4:48 AM kickoffs; `league-whole`'s
  tab bar caught mid-page (capture artifact). **Not checkable:** the bell's new flag icon (no game-end line in `bell.png`), Show's ask
  and the Hide again toast (not in any frame).

## What's noticed first, and the load

| Frame | Noticed first | Load (chunks in the first view) |
|---|---|---|
| Home, before | Survivor hero; then three stacked Show boxes | Three equal outlined buttons out-shout the row titles. |
| Home, held | Survivor hero; then the one "Show all 3" box | One head + three plain rows: a single chunk (common region). Lighter by two buttons. |
| Home, live | the same, then "Eagles up 4" in the first row | Same weight; the head still says "scores hidden" above a shown score. |
| Games sheet, held | ZT Survivor art; in Sports, "Show all 3" | Head + 3 rows, but 2 of the 3 held rows sit under "2 more". |
| League, held | "Eagles at Jets · Live · Show score" | 5 call rows, now pick only: the five "game score hidden" tails are gone. Lighter. |
| League, live | "You're winning · Eagles up 4" | Same rows; four end "under way". |
| Settings | "Fill an empty slot…" switch (on, check) then "Hide starters until kickoff" | Two switches, each title + one sentence: low. |

## Foundation (L0): 80 (part 4: 76)
- Strengths: Home's three Show boxes became one head button (Cowan 2010: fewer equal-weight marks, one chunk); the league page's
  repeated "game score hidden" ×5 is gone, the head carrying Show once; Results rows lost the eye-off mark, leaving one chevron each.
- **Minor:** the Games sheet's Eagles at Jets row still ends "game score hidden" under a head that already says "scores hidden".
- **Minor:** the live head packs two logos, the title, a red dot, "Live" and a 36 px box on one line; "Live" and the box butt together.

## L1, first impression: 74 (70)
- Strengths: at 50 ms Home's sports block reads as one list with one action (Lindgaard 2006); the league's live block reads as "my
  five picks" rather than "five hidden things".
- **Minor:** the held head "NFL · scores hidden" is set in the row type's weight and grey; it reads as a section label more than a
  state, so "hidden" is easy to miss before the button.

## L2, processing fluency: 71 (63)
- Strengths: one held-result form everywhere (eye + "Show score" / "Show all N", same outline): part 4's four marks for one state are
  now one, and the strip's eye matches it (Reber & Schwarz 1999).
- **Major:** "Show all N" counts two different things. On Home and the Games sheet N is rows (Eagles at Jets, Bills at Chiefs, This
  week's picks); on the league page "Show all 3" sits on one row, "This week's picks · 3 results hidden", and N is results. On the Games
  sheet only one of the three counted rows is even in view ("2 more"). Same label, different referent: a prediction error (Clark 2013).
- **Minor:** Home still shows two reveal controls for Bills at Chiefs in one view (the strip's eye and Show all 3); now the same mark,
  so a lighter version of part 4's finding.
- **Minor (carried):** Results rows set the question small and the pick large; the live rows above do the reverse: two grammars for one
  kind of row on one page. The bell's "Pick'em · Week 12." stray stop remains.

## L3, perception bias: 70 (68)
- Strengths: "You're winning · Eagles up 4" leads with the outcome and lets the margin follow (part 4's fix 5, applied); "5 picks ·
  Eagles up 4" on Home tells grandma it's going her way without a number to parse.
- **Major:** after alex shows Eagles at Jets, Home's head still says "NFL · scores hidden" directly above "Eagles up 4", and the Games
  sheet's head spans rows that hide nothing (Season league's draft, Cowboys at Giants' open call). A label that's visibly untrue once
  costs trust in every other "hidden" (Fogg 2003, credibility from surface cues).
- **Minor:** "Who wins? · +1" under WHO WINS (Cowboys at Giants) repeats the question and "+1" names nobody.

## L4, decision architecture: 72 (64)
- Strengths: rows kept their chevrons and Show moved to the head, so "tap the game to open it" is back (part 4's scent major fixed,
  Pirolli & Card 1999); "Show score" names its object. The Settings switch states today's outcome in its off sentence ("Others see your
  starters as soon as you set them"): the result shows before the tap, the grandma-clear rule.
- **Minor:** shown live, four calls end "under way", which tells the data lover nothing the Live dot didn't. "Over 41.5 · 44 so far" or
  "Hurts 212 yds, leads" is the line they opened the page for. The live head doesn't carry the score once shown; only the Who wins row does.
- **Minor:** Settings in a sports game still speaks show words around the new switch ("Changes start with Episode 12", "a starter goes
  home", "a window every episode") beside "Since Week 1".

## Cross-layer
- The block head's scope fails L2 and L3 together: one count and one claim for a mixed block. Scoping the head to the rows it holds
  (or saying "1 shown · 2 hidden") fixes both.

## Overall: 74/100
`(80 x 1.5 + 74 + 71 + 70 + 72) / 5.5 = 74.0`. Up 5 from part 4's 69 (the season graph and the bell's reshuffle, part 4's other majors,
are not in these frames). One Show form, the head-held Show and the restored chevrons paid off; the head's count and claim took some back.

## Top fixes
1. The block head says only what's true of its rows: count what it will show in the same unit everywhere ("Show 3 scores" / "Show 3
   results"), re-word after a partial show ("NFL · 2 hidden"), and drop the head from rows that hide nothing (L2, L3): about +3.
2. Live calls say how the pick stands, not "under way": the running total, the leader's yards; and the live head shows the score once
   shown (L4, data lover): about +2.
3. Drop "game score hidden" from the Games sheet row; one reveal control per game in a view (hide the strip's eye for a game the block
   below already holds) (L0, L2): about +1.
4. Sports vocabulary in the game's Settings (Week, not Episode; "is out", not "goes home") (L4): about +1.
5. "Who wins? · +1" → "Your pick due · 1 more playing" or the pick itself (L3): under +1.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
