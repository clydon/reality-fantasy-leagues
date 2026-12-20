# Lane 6 part 7: PFD evaluate (S3, a Season league's week)

Perception-First Design evaluate, 2026-12-20, from frames only (390 px, 2x). Frames under `.ui-atlas/stories/game-types-sports/`:
`p6-after/` vs `p7-after/`, `Tinkerer/{page-S3,matchup-S3,matchup-S3-whole,matchup-S3-last,matchup-S3-last-whole}.png` and
`Fan/{page-S3,matchup-S3,matchup-S3-whole}.png`. Judged against [l6-p6-s3-shape.md](l6-p6-s3-shape.md)'s R1-R5. The plugin's HTML
rebuild and insight log were skipped (no code edits asked). Part 6's frames scored **75** ([l6-p6-pfd-eval.md](l6-p6-pfd-eval.md)).

## Context (step 0)
- **Configuration:** head to head, 9 starters, Sleeper projections. Tinkerer: Wk 10 before its first kickoff (Projected lens), and
  Wk 9 played with Fan still to play it at their own pace (Actual lens, `-last`). Fan: own pace, Wk 9 held.
- **Audience:** grandma's first view (who I play, how it stands, what to do) and the data lover one tap down (player by player).
- **Design system:** custom tokens on Tailwind (Prime Time); confidence 85. Not a conversion page: L4 is "the next move".
- **Not scored:** the week's live state, the projection tick, the hidden-starters hatch, the fixture's 2:02 AM kickoff. **Not
  checkable from stills:** that "PROJECTED" stays stuck while the pairs scroll; where a held pair's chevron leads.

## What's noticed first, and the load

| Frame | Noticed first | Load (chunks in the first view) |
|---|---|---|
| Page, Tinkerer | the two squares; the 18 white surnames; then "AHEAD OF FAN · 122.1-98" | Head, table, state line, action, last week: as part 6. |
| Page, Fan (held) | the yellow "Show Wk 9's results"; then the names table | Head, table, one line, one primary, one link: one chunk fewer than part 6. |
| Sheet, Wk 10 projected | "117.7 proj / 134.3 proj", then "PROJECTED", then the bold "21.3" by McCaffrey | 5½ pairs; each row three lines; stats now in one vocabulary. |
| Sheet, Wk 9 played | "122.1" / "98" and the green **W** chip between them | Pairs with bars; the subline says "not final". |
| Sheet, Fan (held) | "Wk 9's results are held for you", then the yellow Show | Light; 7 pairs in view, each a name over a lone "#n". |

## Foundation (L0): 82
- Strengths: the sheet's names now take the page's condensed caps, so page and sheet read as one table one tap apart (Wertheimer 1923,
  similarity); a chevron under each slot replaces a sentence, a cue placed where the tap lands (Norman 2013, signifiers).
- **Minor:** Projected rows still run three lines, so only 5½ of 9 pairs fit; held rows spend a second line on "#n" alone.

## L1, first impression: 77
- Strengths: Fan's held page has one obvious next move, the yellow Show, with its explaining line gone (Lindgaard 2006: fewer chunks,
  a faster gist); the sheet repeats the same yellow, so the held reader never leaves to reveal.
- **Minor (carried from part 6 fix 4):** on Tinkerer's page the verdict "projected to lose by 16.6" is still the quietest line under
  the loudest block, the 18 white surnames (Fogg 2003).
- **Minor:** in the played sheet's bench the green "+22.2", "+21" are the brightest numbers on the sheet, in the colour of a win,
  with no word for what they mean (points left on the bench?).

## L2, processing fluency: 78
- Strengths: part 6's craft list is met in the Projected lens: box-score words in the sport's order ("rec · rec yds · rec TD"), the
  same three stats on both sides of a pair, no line starting with "·", one decimal on projections (Reber & Schwarz 1999).
- **Minor:** the Actual lens hasn't caught up: whole and decimal points mix ("+18", "98", "+21" beside "+28.8"); every point carries a
  "+" that reads as a change, not a total; zero stats drop, so pairs no longer match (Chase "6 rec · 111 rec yds" vs Adams
  "5 rec · 60 rec yds · 2 rec TD"), and Hurts and Goedert show "0" over a bare "#1"/"#88", which reads as "hasn't played".

## L3, perception bias: 72
- Strengths: R4 held: the Wk 10 bench is headed "BENCH · PROJECTED" with muted italic numbers; the held bench draws no number; held
  pairs draw names only. The page's "Ahead of Fan · Not final: Fan can still change theirs" frames a provisional lead honestly.
- **Major:** the Wk 9 sheet then calls it settled: a green **W** chip sits between the heads, and the records count the week (Tinkerer
  8-1 / Fan 1-8 here and on the Wk 10 head, while Fan's own page says 1-7 / 7-1). The page's "not final" and the sheet's W disagree;
  the chip is the fluent mark, so it's the one believed (Clark 2013; R1's rule, an unsettled result never reads as a result, in
  reverse). Drop the chip and keep the records at the last settled week until Fan plays it, or mark both provisional.
- **Minor:** Projected and Actual rows share one number form (italic, the higher in bold full ink); the sticky "PROJECTED" kicker and
  the Actual lens's "+" and bars are now the only tells. Acceptable if the kicker truly sticks (unverified in stills).

## L4, decision architecture: 80
- Strengths: R5: the held sheet now carries the page's Show (Pirolli & Card 1999: the scent no longer stops at the subline);
  "Set Wk 9's lineup" is shorter and plainer than "Not seen the scores yet? Change your lineup"; one primary per screen.
- **Minor:** on Fan's page the move that must come first (set the lineup, before seeing the scores) sits second, under the primary
  that ends it. Grandma follows the yellow and loses the chance; a word on Show's consequence or the order swapped would carry it.
- **Minor (unverified):** a held pair's chevron opens "compare week by week": if that view draws Wk 9, the held week leaks.

## Requirements

| | Page (first view) | Sheet / whole |
|---|---|---|
| R1 one muted pair leads; projections muted, "proj" | Met | Mostly: sticky kicker; the rows' bold higher number unchanged |
| R2 opponent, standing, action without scroll | Met (both) | n/a |
| R3 four chunks; ≤ 3 marks a side | Met | Met |
| R4 expectation ≠ result; held draws nothing post-kickoff | Met (both) | Met for held and bench; **not** for Wk 9's W chip and records |
| R5 action under its state line; sheet opens on the right lens | Met | Met: held sheet has Show |

## Overall: 78/100
`(82 x 1.5 + 77 + 78 + 72 + 80) / 5.5 = 78.2`. Up 3 on part 6's 75. L3 lags the rest by 6-10 points on one issue, the provisional
week's W; no dependency caps apply.

## Top fixes
1. A week the opponent can still change isn't won: no W chip, records through the last settled week, or both marked provisional to
   match the page's "Not final" (L3; R1, R4): about +2.
2. Actual lens craft: points without "+", one decimal always ("18.0", "98.0"), zero stats kept so a pair's stats match ("0 rec TD"),
   and a word for a starter with no stat line (L2): about +1.
3. Fan's page: put the lineup before the reveal (or say on Show that the lineup locks), and check where a held pair's chevron leads
   (L4, R4): about +1.
4. Name or calm the played bench's green numbers; give Tinkerer's verdict more weight than the names (L1): about +1.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
