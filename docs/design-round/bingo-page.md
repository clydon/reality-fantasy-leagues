# The bingo card on the league page: an episode's Scores

## The job

Who got lines, and how. Each person plays their own three-by-three card of the episode's moments, ticking squares as they happen; a
line (a row, a column or a diagonal) of squares that happened scores. An episode's Scores answers: who got a line first, how many each
got, and what their cards looked like; mine first, since it's the one I played. Today it says "Nothing this episode" for everyone
(the box score of a lineup game), though Standings counts their lines.

## The numbers the page draws

| Number | What it is | Where it comes from |
| --- | --- | --- |
| My card | The nine squares, what I ticked, what happened (truth) | the bingo route's episode card (`useEpisodeBingo`) |
| My lines | Lines that count, waiting, off | the same (`lines`) |
| Who got a line first | The first line that still stands | the same (`first`) |
| Everyone's night | Each person's lines, waiting and ticks; their card a tap away | the same (`people`, `?of=`) |

## Scores (an episode)

1. Who got a line first, as the night's headline.
2. My card, read-only: the nine squares, ticked and happened (the bingo sheet's own square), my lines beside it.
3. Everyone else, a row each: lines, waiting, ticks; tapping opens their card (the bingo sheet's "their card").
4. Before I've seen the episode: what to catch up on, nothing of how it went (the route sends no truth).

## First-view requirements (Perception-First Design)

- R1: the headline is the night's result in a line (who got a line first, or nobody did).
- R2: on my card, happened or not is a colour contrast on each square, ticked or not a fill (the sheet's own marks).
- R3: everyone's rows hold the same parts in the same places: face, name, lines (the number that ranks), ticks.
- R4: one card in the first view (mine); theirs a tap away.
- R5: lines as the stake: "1 line · 4 ticked", the leader's count beside mine.
