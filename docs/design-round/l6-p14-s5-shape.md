# Lane 6 part 14 · S5 Squares, shaped (Intent → PFD → Impeccable shape)

The witness: the redesign world with `--squares` (scripts/dev-test/redesign-map-world.js): Squares on Bills at Chiefs (final, its
quarters read from a play log: Q1 Sam, the half Alex, Q3 nobody's square, the final Sam), Eagles at Jets (live, 1st quarter) and
Cowboys at Giants (to come, Alex hasn't taken any). Four people, 22 squares each on the first two, 12 squares nobody's. Riley shows
scores; Alex holds them (the default). The before frames: `.ui-atlas/stories/game-types-sports/p14-before/`.

## What the before frames say (the gaps)
- No board anywhere. The page is a Call it's page with "Your sheet" and How it plays' three sentences explaining a grid you can't see.
- No way to take squares (the take route exists; no screen calls it). Cowboys at Giants asks nothing of Alex: no move on the page, the
  Games row or the strip.
- Before kickoff, a Standings card of four zeros and "It fills in from the first game with results", then "Nothing counted yet" again.
- After the final, "Bills at Chiefs, Week 3 · Tied 1st of 4 that episode · 0" (a season grid of one column, and the team's own game
  count said as the NFL's week).
- The Games row calls it "Score grid"; the page and the gallery call it "Squares".

## Intent (the job)
- **Who:** a couch on a game night, most of them casual (the party game everyone knows from the Super Bowl). Grandma's question is
  "which squares are mine, and did I win?"; the data lover's is "which quarter, what score, who had it, what's still live".
- **Job before kickoff:** take squares, quickly, seeing which are free. One move (one sheet, one move): tap squares, one Take button,
  Undo after. A seat that has squares can change them until kickoff.
- **Job after the lock:** find your squares on the board and see each pay as it comes: the quarter, the score's two last digits, the
  square, whose, the points.
- **Never spoil:** the board, the digits and who holds what are no spoilers (they're fixed at kickoff); the pays and the live square
  are the score, so a held game shows the board and keeps the pays hidden.

## PFD (what's noticed first)
1. The **lead line** in the card (reading layer, 18px): the one sentence that answers the state ("Take your squares", "You won the
   half · 1 point", "On Riley's square · 3–7").
2. The **four pay tiles** (Q1, Half, Q3, Final): the game in four beats, each its score's digits and its winner's initial; yours
   carries the white rule. This is the at-a-glance read; it sits above the grid so the first phone view holds it.
3. The **grid**, your squares lit, the paid squares marked with their pay. Scanned, not read.
Load: one lead, four tiles, one grid. No second explanation of the rules on the card (How it plays has them).

## Impeccable shape (the brief)
- **Placement:** one card, `The board`, right under the game's card in the header (where a Call it shows its picks), on the panel
  (`bg-card`), the categories card's frame (a muted kicker line, the lead, then the body). The season grid of one column goes for a
  squares game (the board says it all), and so does the zeros table before anything's paid.
- **Kicker (muted 13px):** the time word: "Locks at kickoff · Wed 1:00 PM", "Digits drawn at kickoff", "Live · 1st quarter",
  "Final", "Score hidden" (held).
- **Lead (reading layer):** taking, none yet: "Take your squares" (the card's one ask); taking, some: "You have 6 squares";
  locked: "Your 22 squares"; live and shown: "On your square · 3–7" or "On Riley's square · 3–7"; paid: "You won the half · 1 point",
  "You won 2 pays · 3 points", "No pays for you yet", the end: "Sam won · 3 points" when you won none.
- **Pay tiles:** a row of the spec's pays (football 4; any spec's count, wrapping past 5). Each: its tag (condensed caps, a tag:
  "Q1", "HALF", "Q3", "FINAL"; a sport's own period word's letter: hockey "P1"), the score's last digits ("3–7"), the winner's first
  name, its points ("+1"; "+2" with any rolled on). Yours: the white rule on top and your name as "You". Nobody's: "No one", muted.
  Waiting: the tag and "—"; the next one live gets the live dot. Held: every tile "Hidden" with the eye, no digits.
- **Grid:** 10 by 10 (or 5 by 5), full card width: an axis of digits along the top (the second side's) and down the left (the first
  side's: ESPN's first, the home side), each axis led by its team's logo in the corner so "which team is down the side" is a picture,
  not a sentence. Before the lock the axes show "?". Cells: open = the darker field; someone's = their initial, muted; yours = a lighter
  lift with a white rule and your initial bright (never a white plate). A paid square: its pay's tag in green (win) over the initial.
  The square the score is on now (live, shown): a live-red ring.
- **Taking:** the grid is the control. Tap an open square to take it (it lifts as yours, at once), tap yours to let it go. A bar under
  the grid: "Take 4 squares" (the yellow action) once something changed, with the count left ("12 open"); after saving, a toast with
  Undo (puts the board back as it was). Taken by someone else meanwhile: the route says "Someone has that square already", the board
  reads again, the toast says it.
- **Who has what:** under the grid, a row per person: initial chip, name, squares held, points won (once anything's paid). This is
  the standings of a squares game; best first.
- **Games sheet row:** named "Squares" everywhere (the gallery's and the page's name; "Score grid" goes). Before kickoff with none: the
  move "Take your squares · locks …" (the needs-you dot: the engine's action item, kind `squares`, so the strip and the reminders
  carry it too); with some: "6 squares · digits at kickoff"; after a pay: the place grammar ("1st · 2 points ahead of Alex"); held:
  "Score hidden".

## Assumptions (no interview in the session loop)
- Squares cells are about 30px at 390: under the 44px target. Squares apps do the same because the board must be seen whole to choose;
  the cell's whole area is the target and a mis-tap is one tap to undo. Named for the check.
- Changing squares after taking them is allowed until kickoff (the engine allows it).
- The live "your square · pays at the half" glance (the catalog's G) needs the digits and holders in the results read: left for a later
  part, the page says it.
