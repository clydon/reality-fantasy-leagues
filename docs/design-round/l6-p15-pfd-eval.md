# Lane 6 part 15: Perception-First Design evaluation (a season week in the bell, Squares live and finished), 2026-12-20

Frames at 390 (`.ui-atlas/stories/game-types-sports/`), against the shape's first-view requirements (`l6-p15-week-push-shape.md`,
R1-R5). Judged as a grandma's first view ("did I win this week? which squares are mine, did one win?") and a data lover's whole
("by how much, what score, which quarter, who had it"). Riley shows scores, Alex holds them. Fixture words ("active-roster", "ZT …",
NFL week numbers) aren't findings. (A) marks an assumption no frame settles.

## Score: 80 / 100 (part 14: 75)

Foundation 84 · first impression 80 · fluency 80 · meaning and bias 72 · decision 80.
Part 14 for comparison: 80 · 72 · 76 · 66 · 78. The gains are the before-kickoff page (the ask is now the 2nd stop, ~150 px higher)
and the shown final (verdict and tiles inside the first view, digits in the card's order). The losses are words: "open square" on
Home, roto's title that isn't a verdict, and a kickoff time that went from three mentions to none.

## The requirements, checked

| Req | Verdict | Evidence |
|---|---|---|
| R1 title is the verdict | Head to head passes; roto fails | `h2h-bo/bell`: "Week 4 · Beat Cy". `roto-bo/bell`: "Week 4 is in", the standing only in the body |
| R2 body: name, number pair, place | Passes | "active-roster · you took 8 of 9 categories · you're 2nd"; it wraps, leaving "2nd" alone on a line |
| R3 held: no verdict, no place | The bell passes; the row behind it is unclear | `h2h-ann/bell`: "Week 4's result is ready" / "your result is hidden" under the eye-slash. Home's row behind it reads "1st · lost to the middle · …" next to Show all, with no week named |
| R4 Squares in the page's words | Passes on the page | "You won the final · 2 points", "+2", "Points"; never "pays". The pushes themselves aren't in these frames |
| R5 glance says only your own square | Fails on Home | `riley/games`: "5 picks · Eagles lead by 4 · open square", the exact word R5 rules out |

## Frames

| Frame | Noticed first | Verdict |
|---|---|---|
| bell h2h shown | Trophy, "Week 4 · Beat Cy" | Strong: verdict, then the name, the count and the place, all of it readable from the lock screen |
| bell h2h held | Eye-slash, "Week 4's result is ready" | Holds. The row behind it says "lost to the middle" without a week (fix 3) |
| bell roto | Trophy, "Week 4 is in" | Says nothing until the body. The trophy also sits on a 3rd place |
| S5 before, after vs part 14 | SQUARES, the rule in a line, faces, then "Take your squares" | Much better: the ask is the 2nd stop (was the 5th), the tiles wait with their points, open cells lift, "Tap the open ones". Kickoff has no time anywhere in view |
| S5 final shown | SQUARES, faces, "You won the final · 2 points", the four tiles | Good: the result is the 3rd stop. Tiles read "7–3 Jordan", "Half Not won", "Final 7–4 You" and agree with the grid. The score itself (27–24) has left the first view |
| S5 final held | Two blocks (held score card, yellow WATCH ALONG), then "Your 22 squares" | Holds (no points, no digits). Yellow still outranks the move (Show the score). The hold is said 5 times (was 7). Nothing tells you the game is over |
| S5 live shown | The 7–3 card, yellow WATCH ALONG, then "On an open square · 7–3" | Good: the score's order and the lead's agree. "Live" is said twice (the card, the lead's kicker) |
| S5 live held | The same as the held final, pixel for pixel above the board | Holds. Live and final can't be told apart (fix 5) |
| Home's Games sheet | "Eagles at Jets · 5 picks · Eagles lead by 4 · open square" | Picks counted right (no longer 6). "Open square" is the banned word, and it says something about nobody's square |

## Part 14's fixes, followed up

Done: 1 (digits in the card's order), 2 (no "score hidden" for someone who shows it), 4 (the tiles before kickoff), 5 (open cells
lift), 8 (a paid square keeps its holder; a square nobody holds has no outline), 9 ("T3" gone). Partly done: 3 (the yellow is gone
before kickoff; held pages still lead with it), 7 (the hold said 5 times, was 7). Overcorrected: 10 (the time is now said nowhere).
Still open: 12 (no tagline on the shown final). Not in these frames: 6 (How it plays' sides), 11 (people order before a pay).

## Fixes, ranked

### Critical
None.

### Major
1. **Home says "open square"** (`p15-after2/riley/games`), which R5 rules out. A grandma reads it as "there's a square I can still
   take"; a data lover wonders whose. When the score is on your square: "on your square"; otherwise nothing ("5 picks · Eagles lead
   by 4"). The page can keep "On an open square · 7–3", where the board explains it.
2. **Roto's title isn't a verdict** (`roto-bo/bell`): "Week 4 is in" breaks R1 and the glance grammar every other line keeps:
   someone has to read the body to learn anything. Put the standing in the title: "Week 4 · 3rd, 4 behind Cy" over
   "active-roster · up from 5th" (or the week's own roto points). Give a place a neutral icon; keep the trophy for a win or 1st.
3. **The held row next to a held bell doesn't name its week** (`h2h-ann/bell`, the row behind the sheet): "1st · lost to the middle
   · …" sits under "Week 4's result is hidden". If it's week 3 through Alex's mark (part 13's choice, (A)), say so: "1st through
   Week 3". As shown, it reads as week 4's result leaking past the hold.
4. **Before kickoff, no time at all** (`p15-after/alex/page-S5-before`): "Locks at kickoff" and "Digits drawn at kickoff", but
   kickoff is never given a time in view (part 14 had it three times). Say it once, in the lead's kicker: "Locks at kickoff · Wed
   1:00 PM".
5. **Held pages: the yellow block outranks the move, and live looks like final** (`alex/page-S5-live`, `alex/page-S5-final`): the
   yellow WATCH ALONG is the loudest thing on the page, while the held viewer's move is Show the score (the shape: "its Show is the
   move"), and "the score stays held" says the hold a 3rd time. Make Watch Along a quiet row under the card while the score is held.
   The held card's head can say the state without the score ("Live · score held", "Final · score held") so live and final differ.
   A finished game's status isn't a spoiler, the clock already tells it (A).

### Minor
6. **The shown final loses its score** (`riley/page-S5-final`): with the board first, 27–24 is below the fold; only the last
   digits show. Add it to the lead's kicker ("Bills 27, Chiefs 24"); the tagline that's missing here (part 14 fix 12) can share the
   line.
7. **The bell body wraps one word** (`h2h-bo/bell`: "you're / 2nd"). At 390, "8 of 9 categories · 2nd" (or drop "you took") keeps
   it to one line.
8. **"Live" said twice** on the shown live page (the card's dot, then "Live · a square wins at the end of the 1st quarter"). The
   kicker can say "Q1 pays 1 point · the next square that wins". The Q1 tile's red dot already marks it.
9. **"4 playing" before you've taken a square** (`alex/page-S5-before`): Alex's face is ringed first with none taken. "3 playing ·
   you haven't taken any" until the first tap (part 14 fix 10's second half).
10. **"the middle"** ("lost to the middle", "Beat the others' middle") is jargon for grandma; "lost to the league's average" or
    "beat half the league" (A: which median the engine uses).
11. **Type rule:** the score card's team names (BILLS, CHIEFS, EAGLES, JETS) and the yellow block's WATCH ALONG are condensed caps
    inside a card. Sentence-case semibold there; the tiles' Q1/HALF/FINAL are tags, so they stay.
12. Noticed, left alone: the pushes for a Squares pay/final aren't in this set (no frame of "Your square won the half"), so R4's
    push half is unjudged. How much a person may take before kickoff isn't said (A: no limit).

## For grandma and the data lover
- **Grandma:** "did I win this week" lands in one line for head to head; for roto she has to read the body. On Squares, "take your
  squares" now comes before anything else, and the free ones look tappable. She stumbles on "open square" at Home, on when kickoff is,
  and on a yellow block that isn't the move when held.
- **Data lover:** the tiles give quarter, digits, holder and points, and now agree with the score card and the grid. He misses the
  final score on the shown final, can't tell live from final when held, and wants the held row's week named.

Not done: the skill's HTML rebuild and insight log (this round writes only this file, as part 14 did).

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
