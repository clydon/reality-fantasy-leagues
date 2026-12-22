# The reveal's game slide, every kind of game: the brief (lane 8 part 1, impeccable shape)

Inputs: l8-p1-slide-intent.md (the words), l8-p1-slide-pfd.md (R1 to R5). No answer round (the session loop): assumptions are marked.

- **Job and audience.** Experience mode inside the reveal (full screen, Night, a tap a slide). Grandma reads the news and the meaning in
  three seconds; the data lover stays to read why and what the others did.
- **Outcome.** One anatomy for every game. A new kind of game gets it by filling rows, never by a layout of its own.
- **Scope.** `GameSlide` for every module, and the winners' slides' units. The bell keeps its layout. Deck order, motion and the end beat
  stay as they are.

## Decisions

- **A1. One row** (`NightRow`), for a starter, a pick, an answer, a goal, a call, a person's answer: a 40 px tile, then the name
  (`type-row`) over its reason (`type-small`, muted), the couch's faces in one column, the number (`type-num text-num-row`) at the
  ladder's right edge. 56 px answers and the 64 px face strip go, except a whole team of four or more and "Same lineup".
- **A2. The tile** is a face; a word ("Yes"); a tribe's colour with its initial; or a person of the couch. Its mark sits on its corner: a
  green tick, a quiet cross. Grey only on someone who left tonight or a miss. Three faces for a call of three, 40 px each, in the
  name's place.
- **A3. The question over the answer** in the small line; the answer the name; a rule that decided the pay under it. The question
  wraps, never cut.
- **A4. Reasons wrap whole.** For first, then against, then what counted for nothing without a number. A label and its points never part
  at a line's end; a minus has the ink of a plus (the check: DESIGN.md's "red is for leaving" wins).
- **A5. The couch's faces** under one caps head a list: "Also started", "Also picked", "Also said"; 18 px, overlapping.
- **A6. The news and the meaning** come from one read a game, the bell's words where the bell has them. Red only when the news is the
  loss: never over a win, never over "stayed".
- **A7. A last night** says how you finished, what you did first in the line under it. Together says "The couch won".
- **A8. The one line** (`type-body`, 600, foreground): owed, spent, left. It takes the claim's place and look. A bounty and a role are
  rows, since they carry points: every number on the slide adds up to the night.
- **A9. A pool's portrait** stays 120 px; two picks are two portraits, the one who went home greyed, and the news names that one. Its
  hearts, then the extras left.
- **A10. Together:** hearts, the news, then a row a person with who they said and its mark, yours lifted.
- **A11. In stages:** a track of the stages (a 4 px bar each, done full, the one on lit, to come faint; its name under it), then your
  team in the stage played tonight as rows, then the overall, each seat's place in that stage beside its name.
- **A12. Beside a name in the ladder:** a pool's pick that went home, a mulligan spent, a life lost, bought back in; a place in the
  stage. `text-detail`, muted, in the change's place.
- **A13. A game over before tonight has no slide.** (Assumed: its end was its own slide and its winner's.)
- **A14. Winners' slides in the game's unit:** dollars, episodes won, right calls, lines; couch teams by team; Together "The couch won".

## States

Mid, the finale next, the last night; a night of nothing ("No points"); a question that didn't count (its reason, no mark); no answer
given ("No answer", no number); a solo player (no faces column); six starters or more (faces); long names (wrap); 200% text (rows grow).

## Constraints

No yellow. Names and tags never cut. The ladder keeps six rows; rows keep five. The slide never scrolls at 390 by 844 with three
starters, a bounty, and five seats; past that the reasons keep the three biggest and "and N more".
