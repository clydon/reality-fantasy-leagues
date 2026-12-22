# The Games tab, one card a game (Impeccable shape, 2026-12-21)

Part 3 of docs/PLAN-tonight-a2.md, on a show's `/show/<id>/games`. The look is the lab's approved Games frames
(src/new/dev/tonight-lab/a2-games.tsx; .ui-atlas/ti/a2/*-games*.png). This brief gives everything today's tab carries a place in that
card. Mode: Operate. No interview: this runs in the session loop, so assumptions are marked (**A**) for the main session to overturn.

**Job.** Someone taps Games to answer "how am I doing, and is anything mine to do?", game by game, in one pass down the page. A game
is on the page once. The rest (last night's points, everyone's standing) is one tap inside its card; the game's own page is one tap
on its head.

## The card, top to bottom

1. **The head, a door to the game's page.** The name; your place at the row's numeral size on the right ("2nd", "Tied 3rd", over:
   "Won" in green or "Finished 2nd"); a chevron. Under it one line: your total and one gap ("35 points · 1 behind Riley"). The unit is
   said once. Tied: the chip says it, the line names who ("5 episodes survived · with Jordan"), never "tied" twice.
2. **Your people, whole names.** Your team as 36 px faces, names under them, never cut ("Sharonda"). Who went home is greyed and
   sorts last; who left in your last episode wears the red foot the season strip uses. Nobody is labelled "Out Ep 4" four episodes
   on: greyed says it, the screen reader's label says when. Six, then "and 3 more". A game with no team shows its own thing: the
   couch's hearts, your sheet's marks, your card.
3. **Your move**, only when there's one: what it is, until when, and its way in on the right ("Replace Danny · Claims close Tue 8 PM ·
   Claim"). Due reads bold in the ink; set reads quiet with a tick ("Starting Devin, Eric and Mike · Change until Wed 8 PM · Edit").
   At most one due and one optional (the add/drop window).
4. **The night, one tap open**: "Ep 8: +5 points · Riley +6 best" with a chevron. Open, in place: who's set for the next episode, the
   standings, everyone's plays, and the way into the game. Over: the season on a line, its bests, the final standings.

## No yellow on a card

The strip above holds the tab's one yellow and says what's due first. A due move on a card is ink on the raised fill, so five games
can be due without five yellows (BACKLOG 623's four yellow dots). A finished game's way in is its head, so the white See the final
buttons go; the opened card ends on See the final as a row.

## Every state, one card

| State | Head's right | The line | Then |
|---|---|---|---|
| Playing | place | total · gap | team, move, night |
| Draft (waiting, live, private) | nothing | whose turn, or when it starts | team so far; the move opens the draft room |
| Own pace: draft together, pick your team, waivers together | place if any | the ask in a sentence | the move, its own button (Start the draft, Pick, Waivers) |
| Not started | nothing | "Starts Ep 11 · 4 playing" | the people in it |
| Over | Won / Finished 2nd | how it was won, and who by | team; "Hidden from Riley until they finish"; the season one tap open |
| Archived | your finish, quiet | "Archived · scores stopped" | Bring it back for whoever runs it |
| In stages | the overall place | "Merge stage · total · gap" | the stage's team, move and night |
| A watcher's (the couch's) | nothing | "Riley leads · 1 point ahead of Alex" | everyone's face at their total; Join where a move would be; the night |
| One episode | nothing | "You're in · 3 to answer · locks Wed 8 PM" | who's in; Answer or Change |

## The tab's order

1. **Your games** ("5 games", and "early results" while they are): one-episode games for the next episode first (the smallest step),
   then a draft or a team waiting on you, then the season's games soonest to end first, then starting later, finished, archived.
   Five, or four and a fold; a due one never folds.
2. **Last episode's one-episode games**, a row each led by who won, and Again.
3. **The couch's games to join** (a watcher: The couch's games, first on the page).
4. **Start a game**, one row (the approved frame's; today's two rows opened the same wizard at two lengths). A season over: at your own
   pace, and Run it back.
5. **Each episode**: bingo, trivia, calls and polls, folded (open for a watcher). Finished games. How it works.

**A:** Your games leads the page where "For Ep 9" did. The approved frame has it first, and with no one-episode game on, that block was
only a way to start one, above five games you're already in.
**A:** the couch's faces at their values on a line (today's card) become the opened standings, except where the line shows something a
list can't: a cut, a finish or the playoffs. There it stays, inside the opened card.

## On Tonight

- **The add/drop windows** (four rows on the pre evening, one a game): each is its card's optional move; Tonight keeps one row,
  "Add/drop windows open · 4 games", into Waivers. One game open: today's row with its name.
- **Due** says an own-pace game's draft, team or waivers (its plate was on Tonight until part 2, and the strip left it out because
  of the plate): the tap lands on its card.

## Untouched

A sport's Games tab and Tonight; the game's own page; every sheet a move opens; Join's sheets; the read-only table.
