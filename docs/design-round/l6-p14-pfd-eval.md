# Lane 6 part 14: Perception-First Design evaluation (S5 Squares, the board on the page), 2026-12-20

Frames at 390 (`.ui-atlas/stories/game-types-sports/`), against the shape's PFD order (`l6-p14-s5-shape.md`: the lead line, then the
pay tiles, then the grid; load: one lead, four tiles, one grid). Judged as a grandma's first view ("which squares are mine, did I win?")
and a data lover's whole board ("which quarter, what score, who had it, what's still live"). Riley shows scores, Alex holds them.
Fixture words ("ZT …", NFL week numbers) aren't findings. Since these frames, the kicker reads "pays at the end of the 1st quarter".

## Score: 75 / 100 (before: 44)

After: foundation 80 · first impression 72 · fluency 76 · meaning and bias 66 · decision 78.
Before: 72 (little on the page) · 40 (no board; the rules explain a grid you can't see) · 55 · 30 ("Tied 1st of 4 that episode · 0" under
"you T3 of 4") · 25 (no way to take a square).

## Frames

| Frame | Noticed first | Verdict |
|---|---|---|
| before riley final | SQUARES, the 27–24 card, the yellow Watch Along; then "Tied 1st of 4 that episode · 0" | Fails: no board, two places disagree |
| before alex before | The same head; Standings zeros; How it plays | Fails: no move anywhere |
| after riley final (first view) | SQUARES, 27–24, yellow Watch Along, then "No pays for you", the four tiles; grid's first row at the fold | Good: lead and tiles in the first 844 px; the board's lead is the 4th stop |
| after riley final (whole) | 22 white-ruled Y cells, then three green pay cells, then Sam 3 · Alex 1 · You 0 · Jordan 0 | Strong for grandma; the tiles' digits read backwards against the card |
| after riley live | "On Sam's square · 3–7", Q1's live dot, the red ring | Good; the head says "score hidden" for a viewer who shows it |
| after alex final (held) | Two yellow blocks (Reveal, Watch Along), "Score held", then "Your 22 squares" at the fold | Holds R5 (board, no pays); tiles fall just past the fold; the hold said seven times |
| after alex before | Yellow Watch Along ("from kickoff"), then "Take your squares" | The ask is the 5th stop; no pays shown; open squares read as holes |
| after alex games | "Cowboys at Giants · Take your squares · locks Wed 1:00 PM" with the needs-you dot | Good: the move reaches Home; "Squares" is the name |

## The shape's order, checked

- **1. The lead line:** right in the card on every frame ("Take your squares", "On Sam's square · 3–7", "No pays for you", "Your 22
  squares"). On the page it comes 4th or 5th, after the title, the score card and a yellow Watch Along block.
- **2. The pay tiles:** in the first view for a shown final (bottom at about 735 css px); just past the fold when held (about 860);
  absent before kickoff, which is when someone taking squares most needs to know what a square wins.
- **3. The grid:** scanned, as meant. Yours is pre-attentive (white rule, bright Y); the pays are (green); the live square is (the only
  red). Load holds: lead, tiles, legend, grid, people are five chunks, the cells scanned, not read. Cells are about 28 css px, under
  44, as the shape named.

## Fixes, ranked

### Critical
None.

### Major
1. **The digits read backwards against the score card.** `p14-after/riley/page-S5-final`: the card says Bills 27, Chiefs 24; the
   Final tile says "4–7". `riley/page-S5-live`: the card says Eagles 7, Jets 3; the lead says "On Sam's square · 3–7". The pair is
   written side-axis first (Chiefs, Jets) while everything above reads the first-named team first. A data lover checks the tile against
   the card and sees it wrong. Write the pair in the card's order ("7–4", "7–3"), or put the card's first team down the side so axis,
   card and tile all agree.
2. **The live head says "score hidden" to someone who shows it** (`riley/page-S5-live`: "4 playing · score hidden" over a 7–3 card and
   "On Sam's square · 3–7"). Two answers on one screen. Say what's true: "Q1 pays next · on Sam's square", or "nothing paid yet".
3. **Before kickoff, the yellow Watch Along outranks the one ask** (`alex/page-S5-before`): a yellow block for something that opens
   "from kickoff" sits above "Take your squares", which is the 5th stop; the held final has two yellow blocks (Reveal, Watch Along) before
   the board. Before kickoff, put the board card above the Watch Along (or make the Watch Along a quiet row) so the take bar's yellow is
   the page's only yellow.
4. **Before kickoff, no pays** (`alex/page-S5-before`): no tiles, so what a square wins (1, 1, 1, 2) sits only in How it plays, 1,300 px
   down. Show the four tiles waiting, as live does ("Q1 · 1 pt" … "FINAL · 2 pts").
5. **The squares you can take look like holes** (`alex/page-S5-before`): open cells are the darkest, emptiest cells, and "Tap squares to
   take" is a disabled grey button below the fold (about 1,125 css px). Give an open cell a faint lift or outline while taking is open,
   so free reads as tappable, not missing.
6. **How it plays names the wrong side** (every after frame): "rows (the first team's score)", but the rows are the Chiefs, Jets,
   Giants: the second team in "Bills at Chiefs". The legend's logos say otherwise. Name the teams: "down the side, the Chiefs' last
   digit; across, the Bills'".

### Minor
7. **The hold said seven times** (`alex/page-S5-final`): "score hidden" (head), "Score held" + "Show the score", "the score stays held",
   "Score hidden · the pays show with it", then "Hidden" on four tiles. Keep the four tiles' eye (that's the answer), drop the kicker's
   sentence; the tiles then rise into the first view.
8. **A paid square loses its holder** (`riley/page-S5-final`, the grid): green "Q1", "Half", "Final" replace S, A, S, so "who had it"
   needs the tile. Put the tag small above the initial. Q3's nobody square has a grey outline, a near-miss of yours' white rule: no
   outline on a square nobody holds.
9. **"you T3 of 4"** (`riley/page-S5-final` head): jargon for grandma; the before page said "Tied 3rd of 4". "Sam won · you tied 3rd".
10. **The time said three times** before kickoff (`alex/page-S5-before`): strip "FIRST GAME WED 1:00 PM" ("first game" for a one-game
    game), card "Wed 1:00 PM", kicker "Locks at kickoff · Wed 1:00 PM"; and "4 playing" when the viewer has none yet (3 have squares).
11. **Who has what has no order before a pay** (`riley/page-S5-live`: Alex, You, Jordan, Sam). Alphabetical, or yours first, until
    points sort it.
12. The tagline "Everyone takes squares on a 10-by-10 grid…" shows before and live but not on the shown final; one rule for it.
13. Noticed, left alone: Home's Games sheet still has the bordered "Show all" (p13 fix 8, open); the Eagles at Jets row reads "6 picks",
    so a squares game sharing a matchup shows nothing of its own there (Home's row owner; the live glance is left for later by the
    shape).

## For grandma and the data lover
- **Grandma:** "which are mine" is answered pre-attentively (bright Y in a white rule, 22 of them); "did I win" by the lead ("No pays for
  you") and the people list. She stumbles on "T3", on what's tappable before kickoff (fix 5), and on the yellow block that isn't the ask.
- **Data lover:** the tiles give quarter, digits, winner and points in one row; the people list gives the standings. He stumbles on the
  digit order (fix 1), the wrong side in the rules (fix 6), and paid squares without their holder (fix 8).

Not done: the skill's HTML rebuild and insight log (this round writes only this file).
