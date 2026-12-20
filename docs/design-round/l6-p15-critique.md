# Lane 6 part 15: the check (Impeccable critique), 2026-12-20

DEGRADED: single-context (a frames-only critique the main session asked for, run inside one lane agent; the design read came first,
then the detector ran on `src/new/sports/squares.tsx` and `src/new/hub/notes.tsx`, not in a page).
Frames: `.ui-atlas/stories/game-types-sports/{p15-s4bell,p15-after,p15-after2,p14-batch}` at 390, 2x. Each was judged twice: as a
grandma's first view and as a sports data lover one tap down. They were read against DESIGN.md's Prime Time,
`l6-p15-week-push-shape.md` and `l6-p14-critique.md`. Configurations:
- **S4 bell:** the cats world's head to head by categories, Bo shows scores and Ann holds them, plus a roto game for Bo. The league is
  named "active-roster" in the fixture.
- **S5:** the redesign world's football Squares with four seats. Alex holds scores (the default) and Riley shows them. Cowboys at
  Giants is before kickoff, Eagles at Jets is live in the 1st quarter, and Bills at Chiefs is final.

Fixture words such as "ZT Bench c00af096" and the five "New league members" rows were not counted. Afterwards I read the frames against
the source: `game-glance.ts:243` already drops "open square" beside picks, so `p15-after2/riley/games.png` is stale (see P2 below).

## Score: 28/40 (Good; p14 was 27)

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | Every push says its verdict or that it's held. But the open board lost its kickoff time, and the finished board pushed 27–24 to the page's foot |
| 2 | Match with the real world | 3 | The digits now read away first everywhere. "The others' middle" and "lost to the middle" are league jargon; "open square" means two things |
| 3 | User control and freedom | 3 | Tap to take, tap to give back, Show the score on a held page; a push opens its game |
| 4 | Consistency and standards | 2 | A trophy on every week result (a loss too) where sports finals use a flag; "Week 4 is in" breaks the week grammar; the Squares push titles don't lead with the game |
| 5 | Error prevention | 3 | Held pushes say no verdict or place, and a pay goes only to a winner who sees the score. The held row behind Ann's push reads like the result it hides |
| 6 | Recognition over recall | 3 | The faces row has no names until who-has-what; the hub row says no week |
| 7 | Flexibility and efficiency | 3 | Four tiles tell the game; who-has-what has its Points head. Roto gives the place but not the move |
| 8 | Aesthetic and minimalist | 3 | The plate is one line and one row of faces, and the board comes first when over. The held page still stacks two plates and the yellow above the board |
| 9 | Error recovery | 3 | Unchanged from p14 and sound |
| 10 | Help and documentation | 2 | How it plays still says "first, second, third period" against the Q1, Half and Q3 tiles |

## What works

- **The week's verdict is in the bell.** In `p15-s4bell/h2h-bo/bell.png`, "Week 4 · Beat Cy" over "active-roster · you took 8 of 9
  categories · you're 2nd" answers "did I win this week?" on the lock screen. The hub row behind it agrees ("2nd · beat Cy · took 8 of
  9"). The week comes first, so two weeks' lines never read alike.
- **The held push gives nothing away.** In `h2h-ann/bell.png`, "Week 4's result is ready" over "active-roster · your result is hidden"
  carries the eye-off icon and no verdict or place. In `p15-after/alex/bell.png`, "Bills at Chiefs is over · Squares · your result is
  hidden" works the same way. An end of game is no spoiler, and the person still learns that something waits for them.
- **The whole board fits on the first screen before kickoff.** p14-batch `alex/page-S5-before.png` showed seven grid rows under an 80 px
  YOU block, and its count and "Tap" footer sat below the fold. p15-after `alex/page-S5-before.png` shows the rule in one line, four
  faces, all ten rows and "34 squares open · Tap the open ones" on one screen. The open squares are now the lighter tappable tiles (p14's
  P2 is fixed).
- **A finished game leads with its result.** p15-after2 `riley/page-S5-final.png` shows "You won the final · 2 points", the four tiles
  and the full grid on one screen. In p15-after the lead sat under the scorebug and the yellow Watch along, at about 500 css px.
  The tiles now read in the scoreboard's order (Final 7–4 = Bills 7, Chiefs 4; p14's P1 is fixed). Paid squares keep their initial,
  and Riley's own squares carry the white ring.

## Findings

**P1. The open board lost its deadline.** In p15-after `alex/page-S5-before.png` the card says "Locks at kickoff" and nothing on the
page says when kickoff is. Before this part, the plate said "FIRST GAME WED 1:00 PM". The Games row ("Take your squares · locks Wed
1:00 PM") sends Alex here, and the time disappears when he arrives. Grandma can't tell whether she has an hour or three days.
Fix: put the time on the card's sub-line, "Locks at kickoff, Wed 1:00 PM". Use sentence case, because it sits inside a card. Once the
time is under a day away, say "in 3 hours" in the same place.

**P1. Every week result wears a trophy, a loss included, and roto's title is no verdict.** `notes.tsx` maps the type `finalScores` to
Trophy, and `sportsFinal` to Flag with the comment "never a trophy (it may say you were wrong)". The week and Squares pushes show the
trophy (`h2h-bo`, `roto-bo`, `riley/bell.png`), so "Lost to Cy", "3rd · 4 roto points behind Cy" and "Sam won 3 points · none for you"
would each sit under a trophy. Roto's "Week 4 is in" also breaks R1: the title is meant to be the verdict, and here the verdict is in
the body.
Fix: send the week and Squares results with the flag that sports finals use, and keep the trophy only for a win you can see ("Beat
Cy", "You won 2 points"). For roto, use "Week 4 · you're 3rd" over "active-roster · 4 roto points behind Cy". Add the move when there
is one ("up from 5th"), which the data lover wants and a standing alone can't give.

**P2. The Squares push titles don't follow the week's grammar.** Riley's is "You won 2 points in Squares" over "Bills at Chiefs · the
final". Alex's held one is "Bills at Chiefs is over". The same event puts the game in a different line for each viewer. With three
Squares games in a week, two winners' rows would have the same title. The week push leads with the thing that tells lines apart
("Week 4 · ..."), so Squares should too.
Fix: use "Bills at Chiefs · You won 2 points" over "Squares · the final". The losing version is "Bills at Chiefs · Sam won 3 points"
over "Squares · none for you". A pay is "Bills at Chiefs · Your square won the half" over "Squares · 7–3 · 1 point".

**P2. "The others' middle" is jargon.** In `game-push.ts:165` a game scored against the median says "Beat the others' middle". In
`h2h-ann/bell.png` the hub row reads "lost to the middle". Grandma reads "the middle" as nothing, and a data lover has to guess whether
it means the median or the mean.
Fix: say what the result means. Use "Week 4 · Top half" and "Week 4 · Bottom half" in the title. Put the number in the body:
"active-roster · 112.4, the middle 98.2 · you're 2nd". The hub row then says "2nd · top half".

**P2. The finished board buried the score people talk about.** p15-after2 `riley/page-S5-final-whole.png` now puts "Final · Bills
27 · Chiefs 24" at about 1540 css px, below the grid and who-has-what. The first view gives only last digits (7–4). A data lover checks
the tiles against the real score, and grandma wants "who won the game" next to "who won the squares".
Fix: add one quiet line under the lead, "Final · Bills 27, Chiefs 24". Use sentence case and the away team first, and keep the
scorebug where it is. For a held viewer the line doesn't exist.

**P2. "Open" means two things.** Before kickoff, "Tap the open ones" means a square you can take. Once the game is live, Riley's lead
says "On an open square · 7–3" (`p15-after/riley/page-S5-live.png`), where open means nobody's square. That reads as "you can still
take it", and the board is locked.
Fix: once squares lock, use "On nobody's square · 7–3". Use the same word on the tiles: "Not won" on the Half tile reads as "you
didn't win it", so change it to "Nobody's". Also re-shoot `p15-after2/riley/games.png`. It still shows "5 picks · Eagles lead by 4 ·
open square", the words R5 forbids, although the source already drops them.

**P2. The held page still stacks the board under two plates.** In p15-after2 `alex/page-S5-final.png` and p15-after
`alex/page-S5-live.png`, the "Score held / Show the score" card and the yellow "WATCH ALONG · From where you are: the score stays held"
come before "Your 22 squares" at about 560 css px. One eye icon means three things: "Score held", the Show the score button, and "The
points show with the score". This is p13's open P1 (two yellows, Reveal against Show the score) and not this part's work. It is named
here because the board now comes first on the shown page, so the held page is the odd one out.
Fix: hand it to p13's choice. Meanwhile, when the score is held, put the eye on the button alone and drop it from the "Score held"
label.

**P3. Small things.**
- The held hub row behind Ann's push reads "1st · lost to the middle · ..." with no week. It reads as the answer to the push that
  hides it. If it is the standing through her mark (part 13's choice), say "through Week 3".
- In the S4 world, the hub's Up next says "All set for Game 5" while the push says "Week 4". A game locked by the week should say Week
  everywhere. This predates the part.
- The bell body wraps to "you're / 2nd" at 390, leaving one word on its own line. Shorten it to "8 of 9 categories" (the title already
  says who won), which keeps the place on the line.
- The faces row ("4 playing") has no names, and "4 playing" is the faintest text on the plate. Tapping the row could open
  who-has-what; otherwise give it the plate's secondary text colour.
- Alex's held final keeps the rule line ("Take squares · the score's last digits win") and Riley's finished one drops it. That looks
  deliberate (over for Riley, not yet for Alex), so this is a note, not a fix.
- How it plays still says "the end of the first period … second … third", against the Q1, Half and Q3 tiles. p14's P2 is half done:
  the rows and columns are fixed, the periods are not. Use "1 point after the 1st quarter, the half and the 3rd quarter; 2 at the end".
- The detector's one finding is again `border-accent-on-rounded` at `squares.tsx:196` (the Final tile's `border-t-2`, the brief's
  white rule). It is deliberate. The rule now shows on Riley's winning Final tile, so square that tile's top corners.

## Deterministic scan

`impeccable detect --json src/new/sports/squares.tsx` returned 1 finding: `border-accent-on-rounded` (warning) at line 196, the pay
tile's `border-t-2` on a rounded tile. It is the white rule from the brief, so it is not a bug, but square the top corners. `src/new/hub/notes.tsx` was clean.
The detector cannot see the copy, icon and order findings above; they come from the frames.

## Persona red flags

- **Grandma (Joanna, forgets):** she opens Cowboys at Giants from the yellow dot and reads "Locks at kickoff" without a day. Her bell
  shows a trophy over "Lost to Cy". "Week 4 is in" doesn't tell her whether she did well. Once the game is live, "On an open square"
  sounds like she can still grab it.
- **Data lover (Conor, tinkers):** he scrolls past a 10-row grid and four seats to find 27–24. The roto push has a place but no
  movement. "Beat the others' middle" makes him guess whether it means the median or the mean. Two Squares wins in one week give two
  identical bell titles.
- **Held viewer (Alex):** the pushes and the page keep the result from him. His page still sends the eye past two plates before his
  squares.

Questions skipped: run as the main session's design-round check; the user's review of the story follows.
