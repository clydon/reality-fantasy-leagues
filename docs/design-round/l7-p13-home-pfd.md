## Home's plate, the rows and the season's end: requirements (lane 7, part 13)

perception-first-design:solve (Mode 2), on the l7p13-before frames at 390 and l7-p13-home-intent.md.

**The problem.** Someone opens Home for a few seconds between episodes to learn how their three to five games stand. Some rows make
them read twice (a life said twice, "1st · Tied"), some name nobody (whose team, who shares the place), and at the season's end the
faces, their tags and the lines say the same games in two places while the title's own game never says how it was won.

### Foundation: attention
- **Constraint:** one glance settles on the first group that answers the question; the rest is skimmed.
- **Violation:** the champion plate opens on a title, then a band of faces with tags in 10 px caps, then the lines. The band repeats
  the lines' names and pushes them down by about 85 px. Before the start, "3 games start Ep 6" is all there is.
- **R1.** Each game appears once on a plate: its face, its name and its fact together. What every row shares is said once, above them.
- **Citations:** Sweller (1988) for split attention between two sources of one thing; Treisman & Gelade (1980) for the cost of joining a face to its name elsewhere.

### L1: perception
- **Constraint:** things in one box, on one left edge, read as one item; a wrapped line breaks the edge the eye runs down.
- **Violation:** a row holding three facts wraps at 390, so rows differ in height; the champion's name and line run on together, so the
  names have no column.
- **R2.** A row is the name on one line and its fact under it, on one left edge; the fact holds to one line for the usual names, and
  what is cut to get there is the second fact, never a name.
- **Citations:** Wertheimer (1923) for alignment and proximity; Palmer (1992) for common region.

### L2: cognition
- **Constraint:** a reader checks a statement against the one beside it; a contradiction or an unexplained word stops them.
- **Violation:** "1st · Tied with Alex" is a place and last week's score; "Tied 1st" and "Tied 2nd" name one pair of finalists;
  "Last life · 1 life left" says it twice; "2nd" in a game of stages could be either table.
- **R3.** Beside a place, a tie means the place. A result says which episode it was. A place in a game of stages says it's the overall's.
- **Citations:** Reber, Schwarz & Winkielman (2004) for fluency as truth; Grice (1975) for quantity and manner.

### L3: emotion and trust
- **Constraint:** a result told and then changed costs more trust than one told late; a win is worth more than its number.
- **Violation:** Home names Bingo's winner while someone's card can still move it, where the bell waits. A game won in Episode 5 leaves
  Home that night without a word. A win you share reads as a tie with three others.
- **R4.** Home crowns nobody the bell wouldn't. A game that ends is told on Home until the next episode. A win with others is said as a win.
- **Citations:** Kahneman (2011) for the peak and the end; Lewicki & Bunker (1996) for trust lost by revision.

### L4: decision
- **Constraint:** with no move to make, the only choice is which game to open; colour that isn't a move or a danger costs a look.
- **Violation:** none in colour. The finale's eve of a season-long call offers nothing to follow.
- **R5.** Each row is one tap into its game, with nothing yellow; red marks only what can still be lost; a call that waits all season
  says who it's on and whether they're still in.
- **Citations:** Hick (1952) for choices; Zeigarnik (1927) for the open thread.

### What satisfies all five
- **One row form for both plates:** name, then fact, at one left edge. On the champion plate the winner's face leads the row (36 px),
  which is where the season's end needs a face; the separate band goes.
- **The title's game is the first row**, so its how is said. Three rows, then "and N more games".
- **Before the start** the head carries "3 games start Ep 6" and the rows carry only what differs.
- **A game that just ended** is a row above your running games, in the same quiet style, for that one episode.
- **The words** of the copy deck, each a general rule in the shared reading.

### Tested
| Proposal | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| As built | no: faces and lines | wraps | no | no | no |
| Faces kept, lines two-line | no | yes | yes | yes | yes, 30 px taller |
| The copy deck in one row form | yes | yes | yes | yes | yes |

**The gap:** the plate still names three games. Someone in five reads two of them a tap away. More rows would push On TV off the first
view, so the order (danger, just ended, standing) carries it.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
