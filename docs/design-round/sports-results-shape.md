# A sports league's results and your picks record: the shape

## Job and audience

Operate mode. A person on the league's Games tab after a game, phone in hand: Joanna wants a yes or no per game, Andrew one glance at
one row, Conor the breakdowns. The visual world is the committed one (DESIGN.md, "Lower Third", Night first); nothing here is new
art.

## Outcome and proof

Each finished game says how it went without a tap; the record says how often you're right, by week, kind and team; every number opens
the results it counts. Proof is the story's real renders on the results world (`scripts/dev-test/results-world.js`): three past weeks
and tonight's two games made, answered and played through the real routes.

## The direction

- **The mark is the system.** One pair, everywhere a pick's outcome shows: right is a Check in Safe Teal on a 15% teal tile, wrong an X
  in muted ink in a hairline box (DESIGN.md's Red Is For Leaving: a wrong pick isn't an elimination, and PFD's R4: a bad day stays
  calm). Held is an Eye, settling a Clock, a push or a missed pick a Minus, all muted and boxless. The same pair colours every bar:
  teal from the base, the control edge (`--edge`, 3:1 on the ground) above it.
- **A row reads like a settled slip.** The kind in the row's caps (as the tab's rows already are), then one line: the answer with its
  team's mark (`[KC] Chiefs · +1`, `Under 44.5 · +1`), the place first when the couch played (`You won ·`, `Riley won · you 2nd ·`),
  then the mark in a fixed trailing column before the chevron. A right answer is in ink with its points in teal; a wrong one muted,
  no points. A game of many picks says `4 of 6 right` in words and carries no mark (the words are the mark).
- **The matchup head carries the final.** `23 – 20 FINAL` in tabular condensed numbers, the loser's score muted. Held, a word and a
  Show: `Not seen` (a final you haven't watched) or `Hidden` (Hide sports scores), then an outlined `Show` (the one door every held game
  has, scores.tsx showScore).
- **The record line** is the tab's first element: a panel row (`bg-card`, 8px corners, as the tab's tiles) with `Your picks` in 16px
  semibold, `3 of 4 right this week · 69% this season` (the count in ink), the last six weeks as 7px bars, a chevron. A season of one
  week says it once. Absent while nothing open to you is settled.
- **Your picks** (PushedPage, back `Games`): the rate in 56px condensed numbers with `right · 11 of 15` on its baseline, a quiet line
  under it (a run of 3 or more, missed, held). Then By week (a bar a week, 88px tall, the count over it, `Wk 12` under it, a tap
  narrows), By kind and Your teams (one SplitRow each: the label, a split bar on the section's scale, `7–3` over `70%`), With the couch
  (only with a shared game), and the results by week, four weeks then `Earlier weeks`. A tapped row or bar takes the grey lift (No White
  Blocks); the results head names the filter with an X to clear it, and each week's count follows the filter.
- **Points aren't totalled.** A game's points mean different things (a Pick'em's 1, a pool's stakes), so the record counts picks, and
  each row keeps its own points.

## Scope and boundaries

In: the Games tab's finished rows and heads, the record line, the Your picks page, the This week foot's mark, and the game page's
over/under result (it read "It was undefined … 0" on a +1). Out: the hub, past seasons, notifications, a show's Finished games.
Untouched: Live now, Coming up, the start tiles, Rivals.

## States and ranges

| State | Row | Head | Record |
|---|---|---|---|
| Right / wrong | answer, points / answer muted; ✓ / ✗ | final score | counted |
| Not seen yet, Hide sports scores, behind live, a recording | `Result held`, Eye | `Not seen` or `Hidden`, Show | left out; the page says why when everything is |
| Push, called off | answer `· Push` / `· Called off`, Minus | final | not counted |
| Settling | answer `· Settling`, Clock | final | not counted |
| No pick | `No pick`, Minus | final | counted as missed |
| Many picks | `4 of 6 right · +9`; running `2 of 2 right so far` on its longer-game row | — | each pick counted |
| Shared | place first (`You won`, teal; `Riley won · you 2nd`) | — | With the couch |
| 0 to 60+ results | newest game day on the tab, `All results` beside Results | — | four weeks a page |

## Constraints

Phone first at 390, 44px targets (the Show button's hit area is the row's height, its outline 32px), tabular numbers in every column,
the One Chyron Rule (no yellow here), text and marks at 4.5:1 and 3:1. The results read is one route
(`GET /api/sports/results?league=`); the hold is the client's, by the same test as every score (scores.tsx `useGameScores`).
