# Mid-game calls: the build (2026-12-21)

The design is [midgame-calls.md](midgame-calls.md) (on redesign-sports; the user's pick: the graphic to ask, the Calls row to watch, about
12 a game, each answer with how likely it is). This is what was built on `midgame-v1`, the numbers behind it, and what's left.

## Where it lives

| What | File |
|---|---|
| What's asked, and when (the only picker; the game button deals from it) | `src/lib/sports/call-prompt.ts` |
| How likely each answer is | `src/lib/sports/call-odds.ts`, fitted by `scripts/dev-test/call-odds.js` |
| How one reads, stands and settles, and the night's one count | `src/lib/sports/call-view.ts` |
| What a call's window waits for (a score, a number reached, who has more) | `src/lib/sports/window.ts` `PlayAsk` |
| Kept, answered, settled | `src/lib/server/sports/midgame.ts`, migration 0491, `/api/sports/midgame` |
| What's up and for how long | `src/new/sports/midgame/use-midgame.ts` |
| The graphic, the row, the chip | `src/new/sports/midgame/midgame.tsx`, `parts.tsx` |

**The app's calls aren't games any more.** The first version made a game of each one: a league, a seat, a follow and a "joined" push per
answer, twelve times a game. Now a break's call is one row (`midgame_calls`) and an answer another (`midgame_call_answers`), so nothing of
it can reach the couch's feed, the bell, a push, the games lists or couch points, and an answer is one small write. A call a person makes
from the game button is a game as before, with its line in the chat.

**One call a break.** The first answer makes it, under a lock; everyone else at that break, live or behind, answers that one. The server
says who has answered but never what until yours is in or it's too late to give one at your moment.

## Which odds were kept

Both models fitted on 2025's weeks 1 to 9, scored on the same asks in weeks 10 to 18 and in Week 15 of 2026 (log loss, lower is better;
0.693 is saying even every time on two answers).

| Question | v1.1's (`call-odds.ts`) | the lab's (`chances.ts`) | Kept |
|---|---|---|---|
| How a drive ends, four ways: weeks 10 to 18 (2,513 asks) | **1.280** | 1.294 | v1.1's |
| the same, Week 15 of 2026 (283) | **1.257** | 1.279 | v1.1's |
| Whether it scores: weeks 10 to 18 (2,737) | **0.608** | 0.611 | v1.1's, refitted with a try made, a try missed and the clock running out apart |
| the same, Week 15 of 2026 (310) | 0.625 | **0.610** | level over both (0.610 and 0.611), so the one model does both |
| A player's number, reached or not (339) | 0.693 (an even line) | **0.677** | the lab's |
| Both teams' points, reached or not (318) | 0.693 | **0.688** | the lab's |
| Who scores more in the 2nd half (77, then 11) | **0.683**, then 0.748 | 0.693 (always even) | v1.1's (the game's line); level overall, too few to say more |
| Who scores next, again, a touchdown before the half | none | the lab's | the lab's |
| One player against another (257) | none | none | new: every way a season's went for one against every way for the other. 0.688 |

The four endings, from the rest of the season: said 16%, came true 18%; 24%, 23%; 35%, 33%; 44%, 42%; 54%, 58%. The two-answer calls: said
37%, came true 43%; 44%, 44%; 55%, 55%; 63%, 58%. "Scores again" is the weakest: 55 asks, said 61% from half a season and came true 42%;
fitted on the whole of 2025 it now says about even.

**These stood until 2026-12-22,** when points began to ride on them. What was wrong with them, and what they are now, is the next section.

## The odds by the part of the game (2026-12-22)

A 1st quarter was asked about as if it were as rich as a 2nd: what was to come of a number was spread evenly over the clock, and one table of
how uneven that is did for every length of window. Overall it looked right, because the 2nd quarter's error is the other way. Measured over
2025's 272 regular-season games, each half of the season at odds fitted on the other, on every call asked and on every one that could have been
at each break (`node scripts/dev-test/call-odds.js --by=window`). In each cell: said, came, and how many calls.

| | Asked, before | Could have been, before | Asked, now | Could have been, now |
|---|---|---|---|---|
| **Both teams' points** by the 1st quarter's end | 51, **36** (45) | 50, **28** (518) | 50, 54 (48) | 48, 51 (484) |
| in the 2nd | 52, **61** (178) | 51, **57** (1,147) | 51, 52 (178) | 50, 53 (1,151) |
| by the 3rd's end | 50, **31** (59) | 51, **39** (971) | 50, 46 (78) | 48, 49 (971) |
| asked at a quarter's end | 52, **66** (119) | 51, **62** (544) | 51, 46 (97) | 51, 49 (544) |
| after a score | 51, 50 (200) | 51, **45** (1,413) | 50, 54 (200) | 50, 51 (1,407) |
| 17 or more apart | 50, **36** (76) | 50, **37** (704) | 51, 47 (70) | 50, 51 (703) |
| **A passer's yards** by the 3rd quarter's end | 50, 33 (30) | 50, **37** (1,167) | 47, 48 (27) | 49, 48 (1,045) |
| in the 4th | 48, 45 (71) | 50, **55** (1,354) | 48, 48 (115) | 50, 51 (1,651) |
| **A receiver's yards** by the 3rd quarter's end | 52, 25 (8) | 49, **36** (246) | none | 48, 39 (56) |
| **Two passers**, the likelier, in the 3rd | 59, 80 (5) | 58, **70** (214) | one | 58, 58 (163) |
| **Two receivers**, the likelier, in the 4th | 58, 42 (40) | 59, **47** (392) | 59, 53 (49) | 59, 54 (509) |

In bold: more than five in a hundred off, and more than chance would leave with a game's calls taken as one. The calls asked are few in any one row
(give or take 8 to 15 in a hundred); those that could have been are many, but overlap. A runner's yards, a drive scoring, who scores next and the
2nd half weren't off anywhere by more than chance. A player's catches and touchdowns aren't asked about.

Three more were right on average and wrong for anyone looking at the field:

| | It said | The season had |
|---|---|---|
| A touchdown before the half, at two minutes | 36%, always | 72% from inside the 10, 57% from the 11 to the 30, 32% from further (25, 63 and 196 times) |
| The side behind scores again, after a score | about even | 61% where it gets the kick, 36% where it's the one that has just scored (41 and 44 times) |
| Who scores next | by the two attacks' projected yards | the book's line says it better: log loss 0.647 against 0.656 |

### What they're worked out from now

A number's in two steps (`call-odds.ts`). **What's to come by then:** its share of the clock between the two moments, learned by the minute from
the tapes and smoothed (`share`: a 1st quarter has 20% of a game's points and a 2nd 30%, nearly 10% in its last two minutes); how the score
stands; and the ball. A side at the goal line adds five points, having to start a drive over takes one away, and a player's side having the ball is
part of a drive more for him. **Then how likely that is to be enough.** On the square root, yards are as uneven over ten minutes as over
thirty, so one spread a stat does for every window. Points land on 7, 10, 13 and 17, so each number asked about has its own two. The rest is a
number or two each: a touchdown by how far there is to go, scoring again by whose ball it is, next and the 2nd half by the line.

Both teams' points no longer move with the score so far: over the season it said next to nothing of the rest that the line hadn't. A receiver's
projection counts as five games beside the one he's playing, a passer's as two, a runner's as one and a half.

`call-odds.json` is 1,990 bytes where it was 4,080. The calls' three files are **1.5 KB smaller** minified in a bundle (0.7 KB zipped).

### Held out

Fitted on weeks 1 to 9. Log loss, lower is better; 0.693 is saying even every time. The two aren't the same calls, since what's asked follows the
odds.

| | Before | Now |
|---|---|---|
| Weeks 10 to 18, every call asked | 0.6872 (1,559) | **0.6806** (1,558) |
| both teams' points | 0.6918 | 0.6909 |
| a passer's, a runner's, a receiver's yards | 0.6882, 0.6494, 0.6947 | 0.6858, 0.6580, 0.6793 |
| two passers, runners, receivers | 0.6689, 0.6866, 0.6972 | 0.6676, 0.6766, 0.6901 |
| a drive scores, who scores next | 0.6822, 0.6936 | 0.6751, 0.6869 |
| a touchdown before the half, scores again | 0.6690, 0.7562 | 0.6479, 0.7013 |
| the 2nd half | 0.6834 | 0.6954 |
| Week 15 of 2026, every call asked | **0.6772** (180) | 0.6847 (178) |
| Weeks 10 to 18 from season averages (`--averages`), as /play asks | 0.6837 (1,552) | 0.6849 (1,551) |

Week 15 of 2026 is 15 games and went the other way. It's too few to read, and it isn't evidence for the change. The 2nd half's is the line
alone now: a little better over the season than with a number for being at home (0.6435 and 0.6449, ten ways), though not on these weeks. Every call
asked over the whole season, each half at the other's odds: 0.6889 before, 0.6815 now.

### What's asked now that wasn't

As many a game (11.3, from 11.0). **By the 1st quarter's end it's 7 more points, not 10 or 13** (38 of 48; it was 6 of 45), and the same by the 3rd's
(63 of 78; it was 18 of 59): "7 points so far. Do they get to 14 by the end of the 1st quarter?" A touchdown before the half isn't asked where it's
likelier than two in three. The very next play settles one question in 400, the next three one in 57 (one in 230 and one in 55 before). A player's
number is never under 10 yards away, as before. Twenty games' questions with their odds and what came: `--list=20`.

### A season of one habit

20 on every call asked, 272 games at odds that never saw them (`--habits`). Of what was staked; chance alone is worth about 3.6% either way
on the first four, and far more on the rest.

| | Before | Now |
|---|---|---|
| Always yes (or the first named) | -1.6% | -2.8% |
| Always no (or the second named) | +3.6% | +3.4% |
| Always the favourite | -3.0% | -0.4% |
| Always the long shot | +4.2% | +0.9% |
| Yes, then no, where it's a yes or a no | -0.3%, +2.3% | +0.4%, +0.2% |
| No to points by the 1st or the 3rd quarter's end | **+36%** (104) | +2% (126) |
| Yes to points asked at a quarter's end | **+25%** (119) | -8% (97) |
| No to a passer or a receiver by the 3rd quarter's end | **+39%** (38) | -2% (27) |
| **The home side's answer, wherever there are two names** | +6.6% (952) | **+10.7%** (925) |

So the habits that paid are gone, but one: the home side's answer to "who scores next", "who scores more in the 2nd half" and one player against
another. It's what "always no" still makes. It was there before, at +7.3% of every such call that could have been asked, and +6.4% now: about 7
points a game on the calls asked. BACKLOG 674.

**From season averages** (`--averages`: what /play asks from, by the same fit), over the whole season: log loss 0.6854 before and 0.6839 now on the calls
asked, 0.6834 and 0.6822 on those that could have been; level on weeks 10 to 18. The quarters were as far off there: both teams' points by the 1st
quarter's end said 51 and came 30 (of 60), now 50 and 51 (of 63); by the 3rd's 50 and 36 (of 73), now 50 and 44 (of 91). Always yes now makes -0.3%,
always no +1.4%, the favourite -1.3%, the long shot +2.7%. A passer's yards come a little oftener than averages say: 50 said, 54 came, of the
4,128 that could have been asked.

### An answer keeps the odds it was asked at

Read in the code, and nothing here changes it: the first answer keeps the question with its odds (`midgame_calls.make`), nothing rewrites them, and
the server and every phone work the points out from those. /play keeps each question whole on the phone. So a game under way as this goes
live pays what it said. The one thing to know: at a break open at that very moment, a phone on the old page and one on the new can show different
odds, and whoever answers first settles which the couch has, as with any change to the picker.

## Sunday's 15 games (Week 15 of 2026)

As they were asked before 2026-12-22's odds.

`node scripts/dev-test/call-prompts-replay.js --keep=<dir>`: **182 calls, 12.1 a game (10 to 15)**, never two within 5 real minutes (least
5.2, middle 11.8), every one the same from the plays up to its break alone. The next play or drive starts 138 seconds or more after nine in
ten of them.

| Kind | Asked | Came out yes (or the first named) | Said |
|---|---|---|---|
| Do they score on this drive? | 35 | 16 of 35 | 46% |
| Both teams' points | 35 | 20 of 35 | 51% |
| A player's passing, rushing, receiving yards | 18, 13, 7 | 8, 7, 3 | 51%, 47%, 50% |
| One player against another: receiving, passing, rushing | 17, 6, 5 | 5 of 14, 4 of 6, 3 of 5 | 52%, 49%, 46% |
| A touchdown before the half | 15 | 7 of 15 | 36% |
| Who scores next | 15 | 5 of 15 | 49% |
| Who scores more in the 2nd half | 11 | 5 of 11 | 49% |
| Do they score again | 5 | 4 of 5 | 49% |

Every yes or no together: **yes 65 of 128 (51%)**, said 47%.

## What the check changed

A critique (Impeccable), an evaluation (PFD) and a cold read, on the real renders. One batch:

| Found | Now |
|---|---|
| A result came before its touchdown was drawn | It waits 5 seconds, and for the ball to land |
| "Both teams got to 33": 33 each? | "They got to 33 together" |
| 48% beside friends' faces read as votes | "48% likely", and gone once you've answered |
| The let-go question took the row from your running call | Yours keeps it |
| A pair didn't say which one was yours | Your man leads the row and the chip, ringed on the bar |
| "Calls tonight" stood over the input all game, cutting the chat | At the final, and in your calls' card |
| Two faces with no names on a short phone | Names |
| "Closed", put away | "Still in Calls" |

## Decided in the build

- The pace is 2¼ minutes of game clock and 5 real ones.
- The half's call was left out of 4 of the 15 games: the two-minute one came under 5 real minutes before, or one side was too likely.
- Odds show for the NFL only (they're its rates); a college game is asked without them.
- With no couch there's nothing asked: a call is answered with one.
- At the final the graphic brings the night's count once ("Right calls tonight, 8 of 10").

## Left

- **An invitation to make a call** ("Ask Casey and Sam?"), drawn in the round, isn't built: it wasn't in the order.
- A player who leaves the game doesn't call his number off.
- A yes or no the other sports could ask: the design's section 7.
- A pace that knows who's watching: BACKLOG 643. Points on them were built on 2026-12-22: [calls-points.md](calls-points.md).
