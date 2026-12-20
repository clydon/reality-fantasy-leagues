# Lane 6 part 2, the race graph: Impeccable critique, 2026-12-20

The round's one check (DESIGN-PROCESS.md), step 1 of 3. Built to [l6-graph-shape.md](l6-graph-shape.md); held rule from
[l6-glance-spec.md](l6-glance-spec.md); the look is DESIGN.md (Prime Time). Judged from the 390 px frames in
`.ui-atlas/stories/game-types-sports/part2/` (alex: every score shown; riley: every score held) against part 1's `after/alex/`.

Method: A (design review) written in the main context from the frames before any detector output; B (detector + source facts) in
an isolated sub-agent. No browser overlay (frames only, no server run). Detector: `impeccable detect` on race-chart.tsx, slate.tsx,
season-race.tsx, hub/your-sport-games.tsx, sports/your-games.tsx: 0 findings (it checks source patterns, not colour or tap size).

## Score: 27/40

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Status visible | 3 | Totals, places and the outlook line are plain; "1 of 4 right · 1 to go" on a game that's FINAL (Home) |
| 2 | Real world | 2 | x labels "1", "2" bare; "7 picked" says 7 of what only by the line above it |
| 3 | Control | 3 | Lit undoes by a second tap, your row or the plot; nothing kept |
| 4 | Consistency | 2 | One Season league reads four ways (below); Home's two long games show a blank tile the Games sheet fills |
| 5 | Error prevention | 3 | No graph while anything is held: nothing can spoil from it |
| 6 | Recognition | 3 | Faces and totals at line ends, no legend |
| 7 | Flexibility | 3 | Tap to light any line; end labels are 22 px targets |
| 8 | Minimalist | 3 | Each total shown three times: end label, row bar, row number |
| 9 | Recovery | 3 | Mis-tap on a row is one tap back |
| 10 | Help | 2 | Nothing says a row lights a line; the held note ("Places show once you show the scores") is good |

## What's working
- **The held state is honest.** Riley's "Who's in" shows faces and picks, no places, no zeros: part 1's "T1 / 0" ladder is gone.
- **Yours is unmistakable when you're not on the floor.** White 2.5 px over a casing, the ringed face, a 17 px white total; the lit
  person's colour runs from line to ring to row bar (Jordan in Lake): one colour, one person, everywhere on screen.
- **First view holds the whole story**: title, picked count, outlook line, graph and all four rows fit in 390 x 844.

## Priority issues
1. **[P1] Your line is the floor.** At 0 the white line lies on the 0 gridline across the full width, so it reads as the x axis;
   Jordan's tie-spread pushes his line 3.5 px *below* 0 near "1" (looks like a negative score). Fix: never spread a tie outside
   the plot (at the floor spread the others up, yours stays exact); drop the 0 gridline whenever any line sits on it, or start
   the data 6 px above it. Command: polish.
2. **[P1] Blank tiles on Home.** "This week's picks" and "Season league" show an empty 44 px dark square on Home (alex and riley)
   while the Games sheet shows the stadium photo: reads as a broken image on the screen whose change was "logos". Fix: Home uses the
   sheet's tile. Command: polish.
3. **[P2] One game, four statuses; two "this week" counts.** Season league: Home "On now · nothing scored yet", Games sheet and
   league "Start the draft", riley's league "Live now", riley's sheet "NFL 2026". The league card says "1 of 6 this week" beside
   Home's "This week's picks · 0 of 2 right". Fix: one status function for every list; rename the card "All your picks" (it counts
   every pick, not the Pick'em). And "1 to go" on a final game becomes "1 settling". Command: clarify.
4. **[P2] Each total three times.** With the graph above, the row bars repeat the end labels and the numbers. Fix: hide the row
   bars while the graph shows (rank, face, name, total stay); the graph carries the proportion. Command: distill.
5. **[P3] Rows don't look tappable.** No mark says a row lights a line. Fix (a choice for the user, given "no explaining"): the end
   faces and rows get a 1 px ring on press plus, until first used, a right-aligned 11 px muted "Tap a name" on the caption line.

## Persona red flags
- **Grandma:** takes the flat white line for the bottom edge; can't tell what "1" and "2" under the graph count; never taps a row.
- **Data lover:** "You can't finish 1st" with five games left and no reason (it's because Sam picked like you in every game left);
  can't tell which game was step 1 or 2; spots the Home/league count mismatch.

## Minor
- x labels: first tick "FINAL 1", then bare numbers (spec's "1" alone reads as nothing).
- Outlook gives the reason: "Sam picked the same as you in every game left. Best you can do is 2nd."
- "7 picked" when everyone's in: "All 7 in"; a count only when short ("5 of 7").
- First view: yesterday's two finals sit above today's live game; the lit frame's folded "2 finals · you had 0 right · See them"
  puts the live game in view. Fold seen finals whenever the graph shows (confirm a row tap didn't cause the fold: it shouldn't).
- League Games tab results: the ✗ marks overlap "you 3rd" on two rows; truncate the text before the mark.
- From B: end-label buttons 22 px tall with no `aria-pressed` or `focus-visible`; `<figure>` and `<svg>` both carry the sentence
  (read twice); the 150 ms stroke transition has no reduced-motion guard; leader and grid colours hard-coded (#6b778f, #212839).

## Questions
- Does a two-final graph earn 156 px, or should it wait for the 3rd final?
- Could the end label say "You 0" in words the first time, so the white line names itself?
