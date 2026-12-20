# Lane 6 part 7: Impeccable critique

2026-12-20. Lane 6's check, step 1 of 3, on part 7: part 6's check leftovers on S3, a Season league's week (head to head, 9
starters QB, 2 WR, 2 RB, TE, W/R/T, K, DEF; Sleeper projections). Built: box-score stat words in the sport's order, a pair on the
same three stats; condensed-caps names on the sheet; a chevron under each slot in place of the hint; "PROJECTED" sticky; the bench
by lens; the held sheet's own Show; the page's held Show as the yellow primary with "Set Wk 9's lineup"; "Ahead of Fan · Not
final: Fan can still change theirs" (plate) and "you're ahead by 24.1 · not final: …" (sheet); a played week's real stat lines.
Look: DESIGN.md (Prime Time). Previous: [l6-p6-critique.md](l6-p6-critique.md), 29/40.

Frames (390 px, 2x) under `.ui-atlas/stories/game-types-sports/`: before `p6-after/{Tinkerer,Fan}/{page,matchup}-S3.png`; after
`p7-after/Tinkerer/page-S3.png`, `matchup-S3{,-whole}.png` (Wk 10, projected), `matchup-S3-last{,-whole}.png` (Wk 9 played, Fan
still to play it at own pace), `p7-after/Fan/page-S3.png`, `matchup-S3{,-whole}.png` (Wk 9 held).
Method: assessment A single context, frames only (as parts 5 and 6); assessment B a separate agent: the detector on
`src/new/show/game-week.tsx`, 0 findings (source patterns only). Not counted: live state and dots, the projection tick on Actual,
the hidden-starters hatch, the "Wed 2:02 AM" fixture kickoff.

## Score: 31/40 (Good)

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Status visible | 3 | "Ahead of Fan · Not final" is honest; the sheet beside it stamps a green W and counts it in 8-1 / 1-8 |
| 2 | Real world | 3 | "6.8 rec · 88 rec yds · 0.7 rec TD", "2.3 SACK · 0.7 INT" read as a box score now; Hurts "0" with no reason doesn't |
| 3 | Control | 3 | Held sheet gains its Show; the Wk 10 sheet still has no way to change the lineup |
| 4 | Consistency | 3 | Names one voice now; the played sheet drops tenths ("+18" by "+20.5", "98") and colours the bench green |
| 5 | Error prevention | 3 | Held stays held, the held bench has no number; the yellow Show sits above the lineup step it ends |
| 6 | Recognition | 4 | Door row, a chevron per slot, a Show where the held week is seen, the lens label kept in view |
| 7 | Flexibility | 3 | Per-player lines both lenses, compare per pair; no best projected lineup |
| 8 | Minimalist | 3 | The projected sheet is calm; nine identical chevrons and unlabeled bars add noise on the played one |
| 9 | Recovery | 3 | Nothing here fails beyond a dead end (issue 6) |
| 10 | Help | 3 | The sublines say what's locked and what's held; the bars and the "+" are unexplained |

## Part 6's issues
Fixed by part 6's batch (already in the before frames): 2 door row, 4 "#n" on line 2 (McCaffrey whole), 5 "14.0", 10 the whole
sheet. Fixed in part 7: 1 stat lines (projected), 3 held sheet's Show, 6 condensed caps, 7 bench by lens (projected numbers; held,
none), 13 hint gone. Partly: 8, the label is sticky (stills can't show it) but the higher projection still wears near-Actual weight.
Open: 9 (no lineup move in the sheet), 11 faces drift, 12 yours unmarked, 14 square faces (cut-outs hide it). Issue 5 recurs on
Actual (issue 3 below).

## Design specificity
Authored for this product, and more so than part 6: the sheet now reads like a broadcast's box score (surname caps, "#17 · 246 pass
yds · 2 pass TD"), the DEF and K lines in the league's own shorthand ("0.5 FG 40-49 · 2.2 XPM"). The played week's new bars and "+"
signs are the weakest part: generic contribution-bar chrome with no key, not the Prime Time voice.

## What's working
- **The held page** (`p7-after/Fan/page-S3.png`): one yellow "Show Wk 9's results", the white plate and its explaining line gone,
  "Set Wk 9's lineup" short and literal. The One Chyron Rule holds.
- **The pair compares now** (`p7-after/Tinkerer/matchup-S3-whole.png`): WR to WR is "rec · rec yds · rec TD" both sides, RB "rush
  yds · rush TD · rec yds", lines break only between parts; with the names in caps, the sheet and the block are one table twice.
- **Own pace said plainly** (`p7-after/Tinkerer/page-S3.png`): "Ahead of Fan · 122.1–98 / Not final: Fan can still change theirs"
  on a dark wedge, where part 6 said "BEAT FAN" on a green one.

## Priority issues

### P0
None seen.

### P1
1. **[P1] The played sheet calls a not-final week won.** Frame `p7-after/Tinkerer/matchup-S3-last.png`: the subline says "not
   final: Fan can still change theirs", and between the heads sits the green "W" chip, the records reading 8-1 and 1-8 (Fan's own
   page says 1-7). Two verdicts on one screen; if Fan swaps Hurts for Prescott (+16.4), the W and the record were false. Fix: no W
   chip until final (the middle keeps "VS", or an outlined "AHEAD" in the plate's voice); records count final weeks only, or the
   engine says why not (question 1). Command: clarify, then harden.
2. **[P1] A starter's 0 says nothing.** Same frame: "0 HURTS #1" and "0 GOEDERT #88", the two biggest swings in the matchup, have
   no stat line and no reason (bye, out, didn't play); the bench's "EGBUKA 0" too. Grandma reads a broken app; the data lover can't
   tell a bye from a dud. Fix: the reason in the stat line's place, muted condensed caps ("BYE WK 9", "OUT", "DNP"), the same word
   on the block before kickoff when it's known. Command: harden.

### P2
3. **[P2] Actual drops its tenths.** Same frame: "+18", "+14", "+9", "+12", "+5", bench "+13", "+21", and "98" in the head and
   the plate's "122.1–98", among "+28.8", "+20.5". Part 6's issue 5, fixed on Projected only. Fix: one formatter, one decimal
   always, every lens and the plate. Command: polish.
4. **[P2] The bench is the loudest thing on a played sheet.** Same frame, `-whole`: bench numbers in green bold italic ("+22.2",
   "+21") outshine the starters' white and grey, yet they don't count. Fix: bench numbers muted, no green; green only where DESIGN
   gives it a meaning (bench cost: a benched player who beat his starter). Command: quieter.
5. **[P2] Show above the step it ends.** Frame `p7-after/Fan/page-S3.png`: yellow "Show Wk 9's results", then "Set Wk 9's
   lineup"; once Fan looks, the lineup is no longer theirs to change, and with "Not seen the scores yet?" gone nothing ties the two.
   Fix: verify the Show asks first and that its ask names the lineup ("Look at Wk 9? Your lineup for it stays as it is"); the held
   sheet (`Fan/matchup-S3.png`) gains the same "Set Wk 9's lineup" under its Show. Command: clarify.
6. **[P2] No lineup move in the sheet before kickoff** (part 6's issue 9, open). Frame `Tinkerer/matchup-S3-whole.png`: Diggs 10.9
   against Collins 14.0, J. Taylor 17.1 on the bench, and the only way to act is to close. Fix: "Change your lineup" as an optional
   button under the pairs while yours can change. Command: layout.
7. **[P2] A projection still looks like a score.** Frame `Tinkerer/matchup-S3.png`: the higher projection "23.7" is bold
   full-ink italic, near Actual's "+28.8". Fix: projections regular weight; bold stays Actual's; a scrolled frame (pair 6 in view)
   to prove the sticky "PROJECTED". Command: polish, and the shot script.

### P3
8. **[P3] Actual pairs aren't on the same stats.** Chase "6 rec · 111 rec yds" against Adams "5 rec · 60 rec yds · 2 rec TD":
   zeros drop on Actual, so the compare rule holds only on Projected. Fix: the position's three always, "0 rec TD" muted. Command:
   clarify.
9. **[P3] The bars have no key and break Yours Is White.** Allen's and Jacobs' bars white, Chase's and Diggs' grey, every Fan bar
   grey: white seems to mean "yours and won the pair". Fix: yours white, theirs grey, always; length alone says how much. Command:
   polish.
10. **[P3] Small things.** "T. HENDERS…" truncates on Fan's bench at 390; "SACK" in caps beside "rec" in lower case; a line ends on
    "·" ("246 pass yds ·"); nine identical chevrons (one on the first pair might teach it). Command: polish.
11. **[P3] Carried:** faces drift from names on the block, yours unmarked, square athlete faces (part 6's 11, 12, 14).

## Personas
- **Grandma (Joanna, forgets):** the held page is now hers: one yellow, one link. She taps Show and may lose her chance to fix
  Hurts without knowing (5); if she opens Tinkerer's view of a week, a W and "not final" disagree (1), and "0 HURTS" looks broken (2).
- **The data lover (Conor, tinkers):** can compare WR to WR at last, reads the DEF line, sees the bench projected. Still closes the
  sheet to start J. Taylor (6), reads "+18" as an integer stat (3), and on Actual the TD column vanishes from half the pairs (8).

## Questions to consider
1. Should a week an opponent still plays at their own pace count in the records at all, or show as "8-1 if it holds"?
2. On a played sheet, is a bench player's green the bench-cost signal? If so, only where he beat the starter he sat behind.
3. Once the projection tick exists on Actual, should the bar become the tick's track (projected mark, actual fill), so the bar earns its place?
