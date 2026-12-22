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

## Sunday's 15 games (Week 15 of 2026)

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
