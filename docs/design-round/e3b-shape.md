# Round e3b: the shape (Impeccable, in the committed world)

Operate mode: an app screen a player glances at before an episode. UX direction A ("Lower Third"): one chyron yellow a screen, no white
blocks (the seat's own standings row excepted), connected groups, the type steps as DESIGN.md names them. Every number is `type-num`.
Everything below reuses a component the page already draws; one small new part, the bank bar, is three figures in the existing
`[data-your-line]` grammar.

## One set of numbers (the answers read's `bank`: answers.ts BankView)

`{ start, balance, onLine, left, nights[] }`, read once and passed down: the line, the sheet's head, the stake controls' limits, the
night rows and the reveal all read it, so no two can disagree (R2).

## The game page's line (`league-page.tsx` YourLine, a bank's branch)

- **Bold:** `2nd of 4 · Bank 405` (the place where there's a field; alone `Bank 405`). "pts" never beside a bank.
- **Rest, by state:**
  - bets due, none placed: `Place your bets for Ep 3`
  - placed: `125 left · 280 on Ep 3`
  - never bet, results seen: `No bets yet` (the bank's 500 is in the bold)
  - at zero, nothing on the line: `Bank empty`
- **Must not:** say `left in your bank` (two numbers called bank); a second "bank".

## The bet sheet (`questions.tsx` the sheet; `answer-controls.tsx` StakeControl)

- **The bank bar,** the sheet's first row under its title (`Ep 3 · your bets`, the count dropped): three figures in one connected
  group, `Bank 405` · `On these 280` · `Left 125`, each a `type-num` figure over a 12px uppercase caption, `Left` in the foreground, the
  others muted. `Left` moves as a stake moves (the sheet already holds the stakes typed: `stakeRoom` less what's typed elsewhere).
- **Each stake control:** caption `Stake · up to 225` (its own limit: left plus what this bet holds), the shown figure and presets
  unchanged (`None`, a quarter, half, `All 225`).
- **The ticket:** its title row gets `Optional` as a quiet tag; it never counts toward "to do".
- **The note under the sheet:** unchanged ("nobody sees an answer until it locks").

## The move (`answers.ts` sheetMoveText for a bank; the strip and Your moves read it)

- Nothing staked: `Place your bets · Bank 405` (the strip's title, its line the lock as today).
- Staked: the move is done (`answered === of`): Your moves' row reads `Bets placed · 280 on Ep 3`, `Set`.
- At zero with nothing on the line: no move at all (null), so nothing asks.
- A bank's sheet counts as one move, done once any stake is placed; the ticket is never counted.

## A bank at zero (the bets panel, in place of the sheet)

One card in the panel's own shape (`Panel`, the quiet edge, no yellow): title `Your bank is empty`, line `With nothing to stake you sit
out the rest of the season on 0.` (or, where the game's rule is "You're out" at zero, `You're out: your bank ran dry on Ep 5.`).

## The night row (`league-page.tsx` the row under the panel: `Ep 2: 0 pts · 2nd ▼1`)

- A bank's: `Ep 2 · −55 · bank 405 · 2nd ▼1`; a week with no bets: `Ep 4 · no bets · bank 300`; the bank's net signed (`+5`, `−100`),
  losses in the muted tone (red is for going home).

## The reveal's game beat (`seen-it.tsx` / the questions beat: `−100 PTS ON YOUR SHEET · 0 of 1 right`)

- Title: `−100 on your bets` (`+5`, `No bets this time`); the line under it: `Bank 0` (or `Bank 405`), then `Your bank is empty` where
  it's 0.

## Final (`league-moments.tsx` FinalLine and the Final tab)

- Couch: the line `Drive-by won with 500 · you finished 3rd on 40` (from endingWords, in the bank's terms where the game has one).
- Alone: no podium of one; the line `Final · 30 of your 500`.
- The season graph (`YourSeason`, the user's rule): running totals on a points axis, the start as a dashed rule, yours in your colour
  over everyone's faint lines, best and worst nights marked, the end value labelled; alone the story `500 to start · 30 at the end`.

## Own pace, waiting on others after the finale

- The line: the leaders by the game's own table (`Drive-by leads · still to play: Fan Ep 12 and 13`).
- The bets panel: `Your season's done` / `Bank 40 · the end waits on Fan and Drive-by` in place of "Nothing to set yet".

## Must not (any surface)

- A second number called "bank"; "pts on your sheet" for a bank; a stake control or "Fill in your sheet" for a bank at zero; the rule
  picture ("500 to bet with") once results are in; "You won" alone; a place graph where points decide.
