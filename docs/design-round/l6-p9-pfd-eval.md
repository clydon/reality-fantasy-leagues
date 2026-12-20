# Lane 6 part 9: PFD evaluate (S3, a Season league's week while it's played, each starter's points on the page)

Perception-First Design evaluate, 2026-12-20, from frames only (390 x 844, 2x). Frames under `.ui-atlas/stories/game-types-sports/`:
before `p8-after-live/{Tinkerer,Fan}/{page,matchup}-S3.png` (+ Tinkerer `-whole`), `p8-live1/Tinkerer/page-S3.png`; after
`p9-after-live/{Tinkerer,Fan}/{page,matchup}-S3.png` (+ `-whole`), `p9-sun/Tinkerer/{page,matchup}-S3` (+ sheet `-whole`),
`p9-secret/Tinkerer/{page,matchup}-S3`. Judged against [l6-p6-s3-shape.md](l6-p6-s3-shape.md)'s R1-R5 and part 8's fixes
([l6-p8-pfd-eval.md](l6-p8-pfd-eval.md), **76**). Citations are the plugin corpus's only (`mvs-psychology-reference.md`); rule ids
are its `heuristics/universal/*.yaml`. The plugin's HTML rebuild and insight log were skipped (no code edits asked).

## Context (step 0)
- **Configuration:** head to head, 9 starters, Sleeper projections kept as the week kicked off, each starter locks at his kickoff.
  Tinkerer vs Forgetter, Wk 10: Sunday night with Jacobs to come (`p9-sun`), Monday night with Jacobs on (`p9-after-live`), and a
  league that keeps starters secret till each kicks off (`p9-secret`, 3 of Forgetter's 9 shown). Fan vs Drive-by under the shield.
- **Audience:** grandma's first view (how it stands, is anyone still playing, anything to do) and the data lover one tap down.
- **Design system:** custom Prime Time tokens on Tailwind; confidence 85, as parts 7-8. L4 is "the next move", often "watch".
- **Not scored:** the tape's kickoff times; `p9-secret`'s live points equalling finals (fixture); the sheet's condensed caps names
  (a pending type pass); the dot's pulse (stills).

## Part 8's fixes, checked
1. Sheet's stale "Change your lineup" once all are locked: **met** (Monday's sheet: "• On now: Jacobs ⌄"; no link anywhere).
2. Fan's held sheet says it and carries Show: **met** ("under way · scores hidden", "Show Wk 10" under the head).
3. Bars on one meaning: **met** (yours white in every pair, theirs grey-violet, the tick the accent).
4. Words of the live week: **met** ("113.3 proj", no "of"; "up 39.0"; "Jacobs on now"; his dot beside his number, not his face).
5. Bench under Actual, season table's "of" and "SET": **not met** (see L3).

## What's noticed first, and the load

| Frame | Noticed first | Load (chunks in the first view) |
|---|---|---|
| Page, live (Mon) | "185.5 / 146.5"; then the bold italic points down the middle (48.1, 37.5, 36.7) | Tag, head, table (now 18 numbers), link, state line, last week; no action (all locked) |
| Page, Sun night | "168.3 / 146.5"; the bold points; Jacobs's "15.3", upright and small | As Mon plus "Change your lineup" under the state line (ends near 1440 px of 1688) |
| Page, secret | "139.3 / 46.1"; six red dots down your side; five hatched rows opposite | State line on 2 lines beside "Show Wk 10", then the lineup link |
| Sheet, Mon | the two scores; "• On now: Jacobs ⌄"; the switch on Actual | 3½ pairs; white bars now read as "yours" |
| Sheet, Sun (whole) | "Next: Jacobs · Sun 10:06 AM ⌄"; Jacobs's cell "SUN / 10:06 AM" | 9 pairs, a numberless bench, then "Change your lineup >" at the very end |
| Page / sheet, Fan held | "107.0 proj / 119.8 proj"; the outlined "Show Wk 10" | Page: state line + Show + lineup link; sheet: Show under the head, no lineup link |

## Foundation (L0): 79
- Strengths: the page answers part 8's L0 minor ("who's carrying me" below the sheet's fold) in its own first view: 18 points on
  the table, read in one sweep down the middle columns, no tap (Sweller 1988: the split-attention cost of opening a sheet to compare
  is gone). The chunk count holds (Cowan 2010; F-CL-004 passes): the numbers sit inside the table's chunk, not as a new one.
- **Minor:** the row is now full: face, surname, number, points, dot. "C. MCCAFF… #23" truncates the surname and keeps the jersey
  number, the wrong one to lose (the app's rule: surname first, searchable).
- **Minor:** the secret sheet's live rows run five lines (name + points, "proj", two of stats, bar): 3½ pairs in view, as before.
- **Minor (carried):** Henry's 1.4 still draws a 6 px square detached from its tick.

## L1, first impression: 83
- Strengths: the gist is the game in progress and who made it: the bold italic numbers (48.1 Taylor, 37.5 Achane) are the second
  thing seen after the score (Lindgaard 2006). The state line now states the outcome, "You've clinched it · up 39.0 · Jacobs on now",
  and names the one reason to keep watching; the dot sits beside Jacobs's number in the centre column, not on a face's corner
  (Green & Swets 1966: the signal moved to where the eye already is).
- **Minor (carried, part 7 fix 4):** that line, now the week's verdict, is still 15 px muted grey under 9 rows; "clinched" is the
  most decision-relevant word on the page and the quietest sentence on it (Fogg 2003: prominence decides what's interpreted).
- **Minor:** on the secret page six red dots on one side stop being a signal: with 7 of 9 on, the dot marks the common case (an
  oddball loses its pop when it's the majority).

## L2, processing fluency: 74
- Strengths: part 8's colour clash is gone (Wertheimer 1923: white now groups by side); one decimal throughout; BYE in the number's
  place reads the same on page and sheet (Reber & Schwarz 1999).
- **Major:** muted grey now carries three meanings. On the page: the pair's lower number (Allen 20.3, italic) and a projection before
  kickoff (Jacobs 15.3 Sun, Myers 8.8 secret: upright, a size smaller). On the sheet: every live number is light (secret: Allen 20.3,
  Olave 18.9, Achane 37.5 light although each wins or has no visible opponent; the page draws the same three bold). Italic vs upright
  is the only cue between "lost his pair" and "hasn't played", a distinction below a glance's resolution (Wertheimer 1923, similarity
  groups the three; Alter & Oppenheimer 2009, the reader has to decode the style to read the number).
- **Minor:** one hatch, two meanings on the secret page: a starter kept secret (a wide hatch and a hatched face) and a score held by
  the shield (Broncos D/ST's narrow hatch, near-invisible on the stadium photo, its row otherwise blank).
- **Minor:** the head's projection is bold italic ("113.3 proj"), the table's upright ("15.3"): the same kind of number in two styles.

## L3, perception bias: 75
- Strengths: R4 for secret starters: a hidden opponent draws a hatch, no name, face or time, and the head counts only those shown
  ("46.1 · 31.5 proj"); the held Fan page draws no per-player number at all and its line names the week ("Wk 10's scores hidden",
  answering the part 8 cold read). "Clinched" is computed conservatively (all of theirs played, the lead over 10 a man still to
  come), so the strong word is safe (Kahneman & Tversky 1979: a "clinched" later reversed would cost more than it ever gave).
- **Major:** the page draws Jacobs's projection in the points column with no "proj" (p9-sun, and Myers in p9-secret), so "Jacobs 15.3"
  reads as a result beside eight results: an expectation as the current state, R4's first half, on the first view. The sheet does it
  right in the same moment ("SUN / 10:06 AM" in his cell), so the two surfaces disagree on one fact (Clark 2013: the page predicts a
  played week the sheet then contradicts). Mitigated by "1 of yours to come" in the line, which a scanner reads last.
- **Minor (new with part 9):** the whole page's season table keeps Forgetter's "of 126.6" under 5-4 while the head says "97.6 proj"
  (projections kept at kickoff reached the head, not the table): two projections for one week on one page. The table's Wk 10 cell
  still reads "SET" while LIVE, and "of 113.3" under a record (part 8 fix 5, carried).
- **Minor (carried):** the bench under Actual is now numberless (names and positions only): honest, but it still doesn't answer "would
  my bench have scored more?".

## L4, decision architecture: 74
- Strengths: part 8's two R5 failures are fixed: no move is offered once every starter is locked, and the held sheet's Show sits under
  its head with the week's name ("Show Wk 10", asked "Show all of Wk 10?"), so the label predicts its scope (Pirolli & Card 1999;
  L4-CT-002 passes). "On now: Jacobs ⌄" turns the link's place into the week's live pointer.
- **Major:** on Sunday, with Jacobs still changeable, the sheet moves "Change your lineup" below the 9 pairs and the bench (about
  2400 px down) and puts "Next: Jacobs · Sun 10:06 AM ⌄" in its place, whose tap scrolls to his pair, which holds no swap. The one
  move still open is the hardest thing on the sheet to reach, while the page one tap behind offers it under the state line (Thaler &
  Sunstein 2008: placement is a default; R5, the action under its state line). Clinched here, so harmless today; trailing, it isn't.
- **Minor:** Fan's held page offers "Change your lineup" under "Under way · Wk 10's scores hidden"; the held sheet offers none,
  anywhere. One of the two is wrong (unverified which), and the disagreement is part 8's live-sheet contradiction, reversed.
- **Minor:** the secret page shows a lead, two live counts and "Show Wk 10" side by side; nothing says what is still hidden (one game,
  Broncos D/ST's), so "Show" beside visible scores has no scent (Pirolli & Card 1999). The line wraps to two lines to fit the button.

## Cross-layer
- **One cell, three layers:** the pre-kickoff projection on the page is an L2 style collision, an L3 expectation-as-result and the
  page-sheet disagreement in one element; fixing the cell (fix 1) clears all three.
- **Page and sheet still drift:** fixed in one direction (the live sheet's stale link), new in two others (Sunday's buried link, Fan's
  held link). A single rule, "the move sits under the state line on both surfaces while it exists", would close the class.

## Requirements

| | Page (first view) | Sheet / whole |
|---|---|---|
| R1 one pair leads; projections muted, "proj" | Met: the score leads, "113.3 proj" under | Met; bars one ink a side |
| R2 opponent, standing, action without scroll | Met (Mon, Sun, secret, held) | n/a |
| R3 four chunks; ≤ 3 marks a side | Met at the edge: face, name·#, points (+dot); a truncation shows the row full | Met for the pairs; live rows 4-5 lines |
| R4 expectation ≠ result; held draws nothing post-kickoff | **Partly:** a pre-kickoff projection in the points column, no "proj"; held and secret met | Met (kickoff in the cell); season table's stale projection |
| R5 action under its state line; sheet opens on the right lens | Met | **Partly:** stale link fixed, held Show met; Sunday's move under the bench; Fan's page/sheet disagree |

## Overall: 77/100
`(79 x 1.5 + 83 + 74 + 75 + 74) / 5.5 = 77.2`. The before frames (part 8's after) score 76. Four of part 8's five fixes landed;
the gain is held back by what the new table added (the projection cell, muting's three meanings) and the Sunday sheet. Spread 74-83:
no layer fails, no dependency caps. Closest anchor: "good" (65-75), above its top, short of "strong".

## Top fixes
1. The page's pre-kickoff cell says it's to come: his kickoff ("SUN" / "MON") as the sheet does, or the projection with "proj" as a
   caption, never a bare number in the points column (L3, L2; R4): about +2.
2. Muted means one thing: the pair's lower number. Live points full weight with the dot on the sheet as on the page; projections
   in their own style everywhere (L2): about +1.5.
3. While a starter of yours is to come, the sheet's "Change your lineup" stays under the head with "Next: Jacobs" as its context
   (or the Next row's tap opens his swap); under the pairs only never (L4; R5): about +1.5.
4. One move rule for both surfaces: Fan's held page and sheet agree on the lineup link; the secret page's Show says what it shows
   ("1 game hidden · Show Wk 10") and the held hatch is visible on the photo, distinct from the secret starter's (L4, L2): about +1.
5. The season table follows the head (the kept projection, Wk 10 live not "SET", no "of" under a record); truncate the jersey
   number before the surname (L3, L0): about +1.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
