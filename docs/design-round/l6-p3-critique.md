# Lane 6 part 3, the race graphs: Impeccable critique, 2026-12-20

The round's one check (DESIGN-PROCESS.md), step 1 of 3. Built to [l6-graph-shape.md](l6-graph-shape.md); compared against part 2's
[l6-graph-critique.md](l6-graph-critique.md) (27/40); the look is DESIGN.md (Prime Time). Judged from the 390 px frames in
`.ui-atlas/stories/game-types-sports/`: `part2/alex` (before), `part3/alex` (every score shown), `part3/riley` (held), and
`season-p3/Tinkerer|Fan` (a taped NFL head-to-head season at Wk 9; the Fan a week behind).

Method: single context, frames only (the brief: no server, no browser overlay). Detector: `impeccable detect` on race-chart.tsx,
season-race.tsx, slate.tsx, game-week.tsx, game-page-parts.tsx: 0 findings (it checks source patterns, not clipping or copy).

## Score: 28/40

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Status visible | 3 | Places, outlook and Home's "4th · 1 point behind Jordan" now agree; Wk 9 "Beat Fan" shown as final while the Fan can still change it |
| 2 | Real world | 3 | Logos beat bare "1", "2"; still ~11 px; W/R/T and "Fo"/"Fa" are data-lover words |
| 3 | Control | 3 | Lit undoes by a second tap; Wins/Points switch is one tap each way |
| 4 | Consistency | 2 | Season league still reads four ways; lit row marked on the Pick'em, not on the season grid; finals fold in one frame, not the other |
| 5 | Error prevention | 3 | No graph while held; the Fan's graph stops at Wk 8 |
| 6 | Recognition | 3 | End faces/tiles at line ends; the swatches key nothing until lit |
| 7 | Flexibility | 3 | Tap to light, Wins/Points, both lineups before the lock |
| 8 | Minimalist | 3 | Season card is dense but earned; Points view's clipped corner is noise |
| 9 | Recovery | 3 | Mis-tap on a row or face is one tap back |
| 10 | Help | 2 | The season key says "Dashed" about squares that aren't dashed |

## What's working
- **Part 2's two P1s are fixed.** Your 0-line sits above the floor (no fake axis, Jordan no longer dips below 0); Home's tile is
  the stadium photo, and Home, the Games sheet and the page all say "4th · 1 point behind Jordan".
- **The Fan is spoiler-safe end to end.** Graph and grid stop at Wk 8, "The other games · After you catch up", one white
  "Show Wk 9's results". Riley's held Pick'em is unchanged and honest.
- **The season card tells a season.** Wins line over a W/L grid with the playoff line between 2nd and 3rd: the data lover reads
  "8-1, safe" in one glance; Wins is the right default.

## Priority issues
1. **[P1] Points view clips the leader.** Tinkerer's "1,353.3" and Fan's "1,231.2" end labels ride up into the Wins|Points switch;
   the T tile is cut off and the number runs to the card's edge. Fix: switch moves onto the title line (right of THE SEASON);
   plot top pad = half an end label (12 px); Points end labels whole numbers ("1,353"), y-max likewise. Command: polish.
2. **[P1] A key for marks that aren't there, on a result shown as final.** Tinkerer's grid: "Dashed: Drive-by still plays Wk 9; Fan
   still plays Wk 9, and can change those lineups until then", but those Wk 9 squares are solid L's; the only dashed thing is
   PLAYOFF LINE, so the eye pins the note to it. The Wk 9 card above says "BEAT FAN · 122.1-98". Fix: unsettled squares get a 1.5 px
   dashed border and a hollow letter; key reads "Dashed squares: …"; the Wk 9 card reads "Ahead of Fan · 122.1-98 · Fan can still
   change" until the Fan catches up. Command: clarify.
3. **[P2] Season league: still four statuses; "1 of 6 this week" kept** (part 2's #3). alex: sheet "Start the draft", league
   "Start the draft · Tue 8:16 AM"; riley: sheet "NFL 2026", league "Live now" (wrong before a draft). Fix: one status function
   ("Draft Tue 8:16 AM" everywhere, held or not); the league card "All your picks". Command: clarify.
4. **[P2] Eighteen faces, no names.** The Wk 10 matchup shows both lineups as faces over QB…DEF only, against "athletes: last name
   + number". The data lover can't see whom Forgetter starts; grandma sees strangers. Fix: surname under each face (11 px,
   truncated), position as a 9 px chip on the face's corner; two rows of five if nine won't fit. Command: layout.
5. **[P2] Keys that key nothing.** Pick'em swatches: Riley and Sam identical grey, Jordan a dimmer grey; season lines all grey
   under purple, orange and pink tiles, so Forgetter and Drive-by tangle Wk 5-9 untraceably. Fix (a choice for the user): season
   lines wear their tile colour at ~45% (full when lit; yours stays white); on the Pick'em show the swatch only on the lit row
   and on yours. Command: colorize.

## Persona red flags
- **Grandma:** the x-axis logos are ~11 px stamps; she can't read the Bills from the Chiefs, let alone the faded loser. On the
  Fantasy page she sees 18 unnamed faces and "W/R/T". "Fo" and "Fa" look the same.
- **Data lover:** taps Points and the leader's total is clipped; reads "Dashed" and hunts for dashes; sees "Beat Fan" while the
  note says Fan can still change; Points' running totals bunch (66 points apart on a 1,353 scale) and say less than Wins.

## Minor
- Pick'em first view: the default frame shows yesterday's two finals open (live Eagles-Jets below the fold); the lit frame folds
  them into "2 finals · you had 0 right". One rule: fold seen finals whenever the graph shows.
- Lit Forgetter's line doesn't mark its grid row; the Pick'em lit row gets a coloured left bar. Same bar on the season grid.
- Logos: a 16 px winner logo, the loser 12 px faded beside it, beats a stacked pair of 11 px ones.
- The green stub at the left of You's and Drive-by's grid rows (Wk 4's W, scrolled off) looks like a selection mark: fade it.
- Header "ZT NATIONAL FOOTBALL LEA…" truncates by the gear; Home and the Games sheet order sports rows differently.

## Questions
- Does Points earn its switch in head to head, or should it plot each week's score instead of running totals? And should a
  result an own-pace player can still change ever read "Beat"?
