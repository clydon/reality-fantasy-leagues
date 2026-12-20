# Lane 6 part 14: the check (Impeccable critique), 2026-12-20

DEGRADED: single-context (a frames-only critique the main session asked for, run inside one lane agent; the detector ran on
`src/new/sports/squares.tsx` after the design read, not in a page).
Frames: `.ui-atlas/stories/game-types-sports/{p14-before,p14-after}` at 390, 2x, grandma's first view and a data lover one tap down,
against DESIGN.md's Prime Time, `l6-p14-s5-shape.md` and `l6-p13-critique.md`. Configuration: football squares, four seats (Alex,
Riley, Jordan, Sam), 22 squares each on Bills at Chiefs (final) and Eagles at Jets (live, 1st quarter), Cowboys at Giants to come.
Alex holds scores (default); Riley shows them. Fixture words not counted. Read against the source after the frames: the live kicker
now says "pays at the end of the 1st quarter" (not re-shot).

## Score: 27/40 (Good, bottom of the band; p13 was 28)

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | The lead answers every state; the live square's ring is the faintest mark on the board |
| 2 | Match with the real world | 2 | The board's digits read home–away; the scorebug above them reads away–home |
| 3 | User control and freedom | 3 | Tap to take, tap to give back, one Take button, Undo in the toast |
| 4 | Consistency and standards | 2 | "3–7" under "Eagles 7 · Jets 3"; "score hidden" over a shown live score |
| 5 | Error prevention | 3 | Held pays never leak; taken-meanwhile reads the board again; a tap on a taken square says nothing |
| 6 | Recognition over recall | 3 | Logos and arrows name the axes; a paid square drops its holder's initial |
| 7 | Flexibility and efficiency | 3 | Four tiles give each pay's digits, holder and points; who-has-what is the table |
| 8 | Aesthetic and minimalist | 3 | One calm card; the page around it says "Final" four times and "hidden" seven |
| 9 | Error recovery | 3 | "Someone has that square already", the board re-read, the toast says it |
| 10 | Help and documentation | 2 | How it plays says "the first team's score" for the rows (that's the home side) and "period" for a quarter |

## What works

- **The board is the game, at last.** p14-before `page-S5-final-whole.png` was "Your sheet", a one-column season grid and "Tied 1st of
  4 that episode · 0" under a rulebook for a grid you couldn't see. p14-after riley `page-S5-final.png`: "No pays for you", the four
  pay tiles and the board's top row all in the first phone view, as the shape's PFD order asked (lead, tiles, grid).
- **The four tiles tell the game in four beats.** riley `page-S5-final-whole.png`: Q1 3–7 +1 Sam, Half 0–7 +1 Alex, Q3 7–0 No one,
  Final 4–7 +2 Sam. A data lover reads the whole game's squares story without the grid; the matching squares on the grid carry the same
  tags (Q1, Half, Final in green; Q3 outlined, nobody's).
- **The shield holds and the board still works.** alex `page-S5-final-whole.png`: his 22 squares, the digits and everyone's initials,
  no Q-tags on the grid, no points column, four tiles hidden. Nothing past his mark leaks, and he can still find his squares.
- **The move reaches the sheet.** alex `games.png`: "Cowboys at Giants · Take your squares · locks Wed 1:00 PM" with the yellow
  needs-you dot; riley `games.png`: "22 squares · digits at kickoff". "Score grid" is gone; it's "Squares" everywhere.

## Findings

**P1. The board's digits read the other way from the score above them.** riley `page-S5-live.png`: the scorebug says "Eagles 7 /
Jets 3"; the lead right under it says "On Sam's square · 3–7". riley `page-S5-final-whole.png`: "Bills 27 / Chiefs 24" over a Final
tile "4–7". The tiles and the lead write the down-the-side (home) digit first; the scorebug and the page's title ("Bills at Chiefs")
put the away side first, and the axes legend lists "Chiefs ↓ Bills →" in the scorebug's opposite order too. Grandma checks 27–24
against "4–7" and thinks something's wrong; a data lover thinks the Jets have 7. Fix: say every pair in the scorebug's order (away–
home: "7–3", "7–4"), and list the legend in that order ("Bills →" first, then "Chiefs ↓"); or put the away side down the side so
rows, legend and scorebug agree. One formatter for the lead, the tiles and the cells' labels.

**P1. Before kickoff the screen's one yellow is the wrong action.** alex `page-S5-before.png`: the yellow plate is "WATCH ALONG · The
plays and the couch's chat, from kickoff", a thing that can't start yet; the card's ask, "Take your squares", starts at y≈670 with two
grid rows showing, and its button ("Tap squares to take") is grey and below the fold. The Games row sent him here for the squares
(`games.png`, the yellow dot). Fix: before kickoff with a move due, the Watch along plate goes quiet (the outlined style, as a
not-yet thing), and the board card's Take button is the yellow once a square is tapped; or the board moves above the scorebug while
squares are open, so the ask and the whole grid are the first view.

**P2. How it plays contradicts the board.** Every `page-S5-*-whole.png`: "rows (the first team's score) and the columns (the
other's)": the first team named on the page is the away side, but the rows are the home side's (Chiefs on "Bills at Chiefs"). Rule 3
says "the end of the first period … second period … third period" where the tiles say Q1, Half, Q3 and the live line says "quarter".
(The text predates this part, but the board now sits on top of it.) Fix: "down the side, the home team's score (Chiefs); across the
top, the away team's (Bills)", and the sport's own words: "1 point after the 1st quarter, the half and the 3rd quarter; 2 at the end".

**P2. A held game says "hidden" seven times and its tiles say nothing.** alex `page-S5-final-whole.png`: "score hidden" (header),
"Score held", "From where you are: the score stays held", "Score hidden · the pays show with it", then four tiles each an eye over
"Hidden". Two yellow plates above it (Reveal, Watch along) push the board's lead to the fold (alex `page-S5-final.png`). The tiles'
points (1/1/1/2) are no spoiler. Fix: held tiles keep their tag and points ("Q1 · 1 pt") with one eye on the row, not four "Hidden";
the kicker shortens to "The pays show with the score". (Two yellows and "Reveal" vs "Show the score" are p13's open P1, not this card.)

**P2. The live square is the faintest mark on the board.** riley `page-S5-live-whole.png`: the square the score is on (row 3, column
7, "S") is a thin red outline among 22 bright white-outlined "Y" squares, the brightest things on the grid. It's the one square
everyone at the party is looking for. Who-has-what doesn't say Sam's on it either. Fix: the live square gets a live-red fill tint
plus a 2px ring (louder than yours), and Sam's row in who-has-what carries "on the score now".

**P2. Open squares look inert, taken ones look tappable.** alex `page-S5-before-whole.png`: open squares are the darkest field (holes),
others' squares are a lighter grey with a letter, so the raised-looking ones are the ones you can't take; tapping one does nothing at
all (the button's disabled), against the human guard "every tap answers at once". Fix: others' squares lose their fill (the letter on
the dark field), open squares carry the secondary fill as the tappable tile; a tap on a taken one answers quietly ("Sam's square").

**P2. "score hidden" under YOU over a shown live score.** riley `page-S5-live.png`: "4 playing · score hidden" sits right above "Live ·
Eagles 7 · Jets 3" and a board saying whose square it's on. It predates this part (game-page.tsx:532, BACKLOG 471's held line, firing
for a viewer who shows scores), but the board now contradicts it on the same screen. Fix: for a shown game the line says the board's
standing ("4 playing · on Sam's square"), or nothing.

**P3. The final lead and kicker.** riley `page-S5-final.png`: "No pays for you" over "Final", with "FINAL" already on the green tag,
the scorebug's "Final" and the last tile. The shape asked for "Sam won · 3 points" when you won none; the header already says "Sam won
· you T3 of 4". Fix: lead "Sam won 3 points · none for you"; drop the "Final" kicker on a finished game.

**P3. Small things.** riley final's Q3 tile reads "7–0  0" (the unpaid 0 sits beside the score's 0: drop it or say "1 pt unpaid");
a paid square on the grid shows its tag and loses its holder's initial ("Q1" not "S", so the grid alone can't say whose it was: put
the initial under the tag); who-has-what repeats "22 squares" four times with an unlabelled points column (a "pts" head once anything
pays) and puts You last at "0 squares" before kickoff (You first while you have none); 20 "?" axis marks before the draw (one "digits
drawn at kickoff" in the corner would do). The detector's one finding, `border-accent-on-rounded` at squares.tsx:188 (the pay tile's
`border-t-2` on `rounded-[4px]`), is the brief's white rule, so on purpose; square the tile's top corners so the rule sits flat. No
frame shows a tile you won (alex's final is held, Riley won nothing): shoot alex shown, Half his, before calling the rule done.

Known and out of scope (pre-existing): the kicker "NFL WEEK 3/12/13" (a team's game count said as the league's week) and How it plays'
"Game 3"/"Game 12"; "First game Wed 1:00 PM" on a one-game matchup. Left for later by the shape: the live squares glance on the Games
row (riley `games.png` "Eagles at Jets · 6 picks · Eagles lead by 4" says nothing of the squares on it). Cells are about 31px at 390,
under 44, named and accepted in the shape.

## Persona red flags

- **Grandma (Joanna, forgets):** opens Cowboys at Giants from the yellow dot and meets a yellow "Watch along" she can't use yet; taps a
  grey "S" square and nothing happens; at the final compares "4–7" with 27–24 and decides the app is wrong.
- **Data lover (Conor, tinkers):** reads "3–7" as Jets 7; can't see whose square paid Q1 on the grid without the tile; the rules tell
  him the rows are the first team's.

Questions skipped: run as the main session's design-round check; the user's review of the story follows.
