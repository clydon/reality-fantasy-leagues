# Lane 6 part 6: PFD evaluate (S3, a Season league's week)

Perception-First Design evaluate, 2026-12-20, from frames only (390 px, 2x). Frames under `.ui-atlas/stories/game-types-sports/`:
`p6-before/` vs `p6-after/`, `Tinkerer/{page-S3,page-S3-whole,matchup-S3,matchup-S3-whole}.png` and `Fan/{page-S3,matchup-S3}.png`
(plus Fan's two `-whole` frames). Judged against [l6-p6-s3-shape.md](l6-p6-s3-shape.md)'s R1-R5. The plugin's HTML rebuild and insight
log were skipped (no code edits asked). Part 5's 74 ([l6-p5-pfd-eval.md](l6-p5-pfd-eval.md)) scored other screens; the same frames
before this part score about **65** (unnamed strips, no standing, the sheet's "locked" against the page's "Change your lineup").

## Context (step 0)
- **Configuration:** head to head, 9 starters. Tinkerer: Wk 10 before its first kickoff, both lineups set, projections on. Fan: own
  pace, Wk 9 held ("Show Wk 9's results"), no projections for Wk 9.
- **Audience:** grandma's first view (who I play, how it stands, what to do) and the data lover one tap down (why, player by player).
- **Design system:** custom tokens on Tailwind (Prime Time); confidence 85. Not a conversion page: L4 is "the next move".
- **Not scored:** the fixture's "WED 1:15 AM" kickoff. **Not checkable** (no frame): the Actual lens, the switch, the projection tick,
  live dots, hidden starters' hatch, mid-week and final lines, the sheet's last three pairs and its bench (both `matchup-*-whole`
  frames show the page behind the sheet after six pairs: a capture artifact, the sheet's own scroll isn't shot).

## What's noticed first, and the load

| Frame | Noticed first | Load (chunks in the first view) |
|---|---|---|
| Page, before | the two squares, then two strips of 18 unnamed faces | 36 marks (face + slot) with no names; "You're set" says nothing of the standing. |
| Page, after (Tinkerer) | the two squares; then one table of 18 white surnames | Head, table, state line, action: four chunks, the action ending ~650 of 844 px. |
| Page, after (Fan, held) | the same table; then the white "Show Wk 9's results" | Same four chunks; nothing drawn after kickoff. |
| Sheet, before | "locked, results when they're in" over a list of names | Light, but the subline contradicts the page's action. |
| Sheet, after (Tinkerer) | "117.7 proj / 134.3 proj"; then "23.7" in full-ink bold by J. Allen | 5½ pairs in view, each three lines (name + number, a two-line stat line). Dense, as a drill-down may be. |
| Sheet, after (Fan, held) | "Wk 9's results are held for you"; then the names table | Light; no Show in the sheet. |

## Foundation (L0): 80
- Strengths: the block went from 36 unlabelled marks in two strips to one paired table (Cowan 2010: one chunk read across, QB against
  QB, instead of a count of positions); the sheet repeats the page's grid (`[1fr 44px 1fr]`, slot centred), so the drill-down adds
  lines, not a new layout.
- **Minor:** sheet rows run three lines each at 12 px stat lines, so only 5½ of 9 pairs fit; the first view ends mid-TE.

## L1, first impression: 76
- Strengths: R2 met, opponent, standing and the action all answered without a scroll (Lindgaard 2006); faces with surname and number
  read as people at a glance, the before frames' nameless faces did not.
- **Minor:** the 18 surnames in white heavy caps are the loudest region of the block; the answer grandma came for, "projected to lose by
  16.6", sits under them in regular 15 px and is the quietest line. Fogg 2003: what isn't prominent isn't interpreted.

## L2, processing fluency: 72
- Strengths: one pair grammar on page and sheet (Wertheimer 1923, similarity); "#n" muted after every surname everywhere; head totals
  share one form ("117.7 proj") on page and sheet (Reber & Schwarz 1999).
- **Minor:** stat lines mix vocabularies ("rec TDs", "receptions", "0.7 interceptions thrown") and wrap onto a leading separator
  ("· 0.7 interceptions thrown"); numbers drop the decimal ("14" beside "13.7"); the sheet truncates "C. McC…" that the page shows whole.
- **Minor:** page faces sit at the outer edge, names at the slot: a short name ("CHASE") leaves ~70 px between a face and its name, so
  the row line, not proximity, holds them together.

## L3, perception bias: 70
- Strengths: R4 on the page: both totals muted, italic and worded "proj"; the verdict says "projected"; Fan's held week draws names,
  records through Wk 8 and nothing made after kickoff. The sheet's subline now agrees with the page ("each starter locks at his game's
  kickoff"; "Wk 9's results are held for you"), fixing the before frames' contradiction (Clark 2013).
- **Major:** in the sheet, each pair's higher projection is set in full-ink bold `type-num` 17 px, the same face, size and ink the
  Actual lens uses for points; the one "PROJECTED" kicker sits above the hint and scrolls away by the third pair. Out of context "23.7"
  by J. Allen reads as a result (Reber & Schwarz 1999: the fluent form is believed). R1 ("every projection is muted") and the shape's
  own section B ("his projection, full ink") disagree here: a choice for the user.
- **Minor:** fractional counts ("4.8 receptions", "0.6 rush TDs") read oddly to grandma; fine for the data lover.

## L4, decision architecture: 75
- Strengths: R5 met: "Change your lineup" sits straight under the verdict that motivates it (Thaler & Sunstein 2008); the sheet opens
  on Projected before kickoff with no dead switch (Hick 1952); Fan's Show button stays the one filled control.
- **Minor:** the held sheet has no Show: the shape's subline action ("eye + Show") isn't drawn, so a held reader must close the sheet to
  reveal (Pirolli & Card 1999: the scent stops at the subline).
- **Minor (unverified):** the bench kickers still read "BENCH · SEASON PTS" before kickoff and in the held week (build step 6 says
  "season pts" goes); if those totals include Wk 9, a held week leaks. Shoot the sheet's scroll to check.

## Requirements

| | Page (first view) | Sheet / whole |
|---|---|---|
| R1 one muted pair leads; projections muted, "proj" | Met | Partly: rows' projections in full ink (L3 major) |
| R2 opponent, standing, action without scroll | Met (action ~650 px) | n/a |
| R3 four chunks; ≤ 3 marks a side | Met | Met (face, name + #, number) |
| R4 expectation ≠ result; held draws nothing post-kickoff | Met (both) | Partly: rows as above; held bench unverified |
| R5 action under its state line; sheet opens on the right lens | Met | Lens met; held sheet lacks Show |

## Overall: 75/100
`(80 x 1.5 + 76 + 72 + 70 + 75) / 5.5 = 75.1`. Up about 10 on the same screens before. Layers sit within 10 points: no single layer
fails; the remaining cost is one form (the sheet's numbers) and small text craft. No dependency caps apply.

## Top fixes
1. Sheet projections look like projections: both numbers muted, the higher by weight only; carry "proj" on the head totals and keep the
   "PROJECTED" kicker sticky with the pairs, or end each number in a small "proj" (L3, L2; R1, R4): about +2. Needs the user's pick
   between R1 and section B.
2. The held sheet: draw the subline's Show (eye + Show); drop "season pts" from the bench kickers before kickoff and while held, or
   prove they stop at the last week seen (L4, L3): about +1.
3. Stat line craft: one vocabulary ("rec", "rec TD", "INT"), each part `nowrap` so no line starts with "·", one decimal always ("14.0"),
   and room for the surname before the number truncates it (L2): about +1.
4. The verdict outranks the names: state line's standing in semibold (or the surnames a step lighter), and each face beside its name
   (L1, L2): about +1.
5. Capture: shoot the sheet's own scroll (last pairs, bench) and the Actual / live / final / hidden states before the cold read.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
