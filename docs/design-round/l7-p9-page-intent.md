## A question game's page, through the season and once it's over: the structure (lane 7, part 9)

Intent (`intent:wireframe`, a markdown structure spec: the loop has no one to ask for a board, and earlier parts wrote theirs so).
Evidence: the witness world (`game-types-world.js up --state=<s> --pairwise --pools --predict --real`: Survivor 51 as it happened,
from the Tonight round's local snapshot, so the real faces carry the real season: the main session's 12:55 PM note), at archived, end,
final and mid. W8 Called It (Prediction sheet: who goes home, who wins immunity where only the only one right scores, an idol yes or
no, "Who will most of us say goes home?" settled by the majority), W9 Long Game (Season predictions: the winner, the final three and
the boot order, asked once), W10 Weekly Calls (two calls an episode, its own calls read), W12 Bank Night (the Betting pool: a bank
of 500, bonus bets, split bets, a ticket, a pot that rolls over). Frames .ui-atlas/stories/game-types/l7p9-before/<state>-<who>/.

A question game's page answers **"How good were my calls, and what did they pay?"** Today it answers who won (the end card, the
ladder, a grid of the last six episodes' points) and, one episode at a time, who said what (Answers, Calls, Bets). Your own answers
as a season are nowhere; Long Game's season picks are a paragraph (the boot order as eighteen names); a payoff rule (only one right,
the majority, a pot that rolls over) is said only on the night it settled.

### Screen inventory

| Screen | Rung | Change |
|---|---|---|
| Final tab (end, archived): W8, W10, W12, every game of questions asked each episode | structure | adds **Your answers** (Your calls, Your bets) under the season grid |
| Standings tab (mid, final): the same games | structure | the same section, "so far", under the grid |
| Final / Standings: W9 and any game with an order question | structure | the boot order as slots, each the real exit beside your call, not a paragraph |
| Final: every once-asked question | words | unchanged words, the order question taken out of the paragraph |

### What fails today

| Where | Today | Failure |
|---|---|---|
| Final, W8/W10/W12 | podium, ladder, six episodes of points | You can't see which questions you're good at, or any episode before Ep 8 |
| Answers tab | one episode at a time, 13 steps | A season is thirteen taps; the payoff rule's result is a line in one episode |
| W8 "Who wins immunity?" | "It didn't happen · no points", per night | Only-one-right never says what it paid you across the season (alone twice, shared three times) |
| W12 Final | bank and a grid of nights | Which bets made the bank (who goes home +340, immunity 0) is nowhere; the pot's rollovers unsaid |
| W9 Final | "The boot order Aaliyah, Ana, Patt … 18 right, +36" | A paragraph: where the order went right and wrong can't be seen; mid-season, where it stands isn't drawn |
| W9 grid | thirteen columns of 0 | A once-asked game's per-episode grid is all zeros (noted; the grid is shared: left) |

### Zones of Your answers (one card, under the season grid)

1. **Head:** "Your answers" (Your calls; Your bets), then one line in the game's terms: "31 of 48 right · 36 points"; calls "17 of
   26 right"; a bank "Bank 1,952 from 500 · 34 of 52 bets won". Mid-season "so far" is the head's own word ("Your answers so far").
2. **A row a question asked each episode**, most points for you first:
   - the question (its own words, one line, never cut: it wraps);
   - "9 of 13 right" and, right-aligned, the points it earned you (a bank: its net, "+340");
   - a strip of marks, a cell an episode from the game's first: a tick (right), a cross (wrong), empty (no answer), a ring
     ("it didn't happen", void), a dot (still to settle); the first and last episode numbered under the strip, every cell its number
     on tap;
   - **the payoff line**, only on a question with a rule: only-one-right "You were the only one right 2 times · right with others 3
     times, which paid nothing"; the majority "You named most of the couch's pick 8 of 13 times"; a pot that rolls over "Rolled over 4
     times · you took it in Ep 7 (+40)"; a split pot "Your shares came to 7".
3. **The couch, one tap down:** a row opens in place to everyone's count for that question, best first ("Riley 10 · You 9 · Sam 6 ·
   Jordan 4"): the data lover's "who calls best" and the hardest question (the row with the fewest right across the couch is the
   last, said "the hardest").
4. **The order question (live-line):** the slots in exit order, each the real exit's face with your call's face small on its corner
   and the mark; before the end, the slots still to come show your calls alone, undimmed (still alive). Its row's count is "18 of 21
   in place".
5. **A cell opens that episode's Answers** (the tab at that episode), as My answers' row does today.

### Hierarchy

The head's line is the read (a grandma's "how did I do"); each row's count is the second read; the strip is a picture, read at a
squint (mostly ticks or crosses); the payoff line and the couch are quiet. A watcher sees none of it. Nothing about another person's
answers shows before the lock (it's all settled nights).

### Considered and rejected

- A season tab of its own (a fourth tab): the Answers tab already steps episodes; the look-back belongs where the season is told.
- The couch's split always open: four rows of names under every question doubles the section for the grandma.
- One strip for all questions (a night's score): that's the season grid's job; the question is which kind of call you're good at.

### Open questions (for PFD and the shape)

- Does a row's count lead, or its points? (A bank's net matters more than how many bets won.)
- Whether the cross and the empty cell read apart at 20 px.
