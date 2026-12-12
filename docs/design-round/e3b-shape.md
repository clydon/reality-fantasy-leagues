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

## The new rules' shape (2026-12-11: a bank plus bonus bets each episode; airy, the user)

Same world (Lower Third, Operate mode). "Airy" here means: one decision a block, generous vertical rhythm between blocks (24px, where
the sheet used 12), one large figure a block, captions in sentence case at 14px, nothing boxed that doesn't group. No new colours: the
foreground fills what's placed, the muted tone what's the bank's, yellow stays the one action's.

### One set of numbers (the answers read's `bank`, widened)

`{ start, balance, onLine, left, bonus: { each, episode, staked, left } | null, most, fromBank, nights[{ episode, staked, net,
covered, lapsed, after }] }`. `onLine` is the bank's chips at risk (stakes past the bonus bets on nights still to settle). A game with
no bonus bets reads `bonus: null` and keeps the three-figure bar as built; everything below is the bonus-bets branch.

### The sheet's head: tonight's budget (replaces the three-figure bar)

- **Title row:** `Ep 4 · your bets` left; `Bank 620` right, muted, `type-num` (the one "bank" on the sheet).
- **The figure:** the bonus bets left to place, 44px `type-num`, with `bonus bets left` beside its baseline at 16px. All placed: `All
  100 bonus bets placed` (the figure gives way to the sentence at 20px bold).
- **The track:** one 6px bar, two parts on one line: the bonus bets' part (its width their share of the night's most) filling in the
  foreground as stakes go on; then, after a 2px gap (the mark where the bank begins), the bank's part filling in the muted tone. With
  `Add from your bank` off the bank's part is an outline only. `aria-hidden`; the sentence below carries it.
- **The night's risk, one sentence (14px, muted):** `Nothing at risk: your bonus bets cover these.` → past the bonus bets: `50 of your
  bank at risk.` in the foreground. Nothing staked yet: `Use them by Wed 8:00 PM or they're gone.`
- **`Add from your bank`** (a switch row, 48px, quiet, off): on, its label becomes `From your bank · 0 of 100` and every stake's most
  grows by the bank's room. Hidden when the bank is empty (`Bank empty: your bonus bets still play`, one muted line in its place) and
  when the game has no limit and no bank. Already on, and not switchable off, while saved stakes pass the bonus bets.

### Each bet

- **Its head:** the question, and at the right its payout as a quiet tag: `pays ×3` (`pays ×2` for a yes or no; the ticket `pays ×4`
  two legs, `×5` three).
- **Its stake** (the control as built, its words changed): caption `Stake · up to 100` (the bonus bets left for it; with the bank on,
  bonus plus the bank's room); the figure; the slider; presets `None` · a quarter · half · `All N`. Under it one line: `Right wins
  +120` (stake × (payout − 1)); nothing staked: `Pick a stake to see what it wins`. No per-bet loss line.
- **Spacing:** 24px between bets, a hairline between them, no card around each (the sheet is the group).

### The button and the leftovers

- `Place my bets` (the one yellow). With bonus bets still unplaced it stays enabled and a line above it says `40 bonus bets not placed
  yet: they're gone when Ep 4 locks`. Saved: `Bets placed`.

### The game page's line, the strip, Your moves

- **Line, bold:** `2nd of 4 · Bank 620`. **Rest, by state:** due `100 bonus bets for Ep 4` · some placed `40 bonus bets still to place`
  · all placed `Bets placed on Ep 4` · with the bank `Bets placed · 50 of your bank on Ep 4` · empty bank, due `Bank empty · 100 bonus
  bets for Ep 4` · strict and behind `Watch Ep 5 to bet on Ep 6 · locks Wed 8:00 PM`.
- **Strip / Your moves:** `Place your bets · 100 bonus bets` (due) → `Bets placed` (done once any stake is on; leftovers are the line's
  to say, never a second "due"). Strict and behind: no bet row; the watch row carries `to bet on Ep 6`.

### The nights and the reveal

- **Night row:** `Ep 4 · +150 · bank 770`; covered `Ep 4 · bonus bets covered 100 · bank 620`; past them `Ep 4 · −20 · bank 600`; none
  `Ep 4 · no bets, bonus bets lapsed · bank 620`; strict lock `Ep 6 · locked before you'd seen Ep 5 · bank 620`.
- **The reveal's game beat:** title `+150 on your bets` / `Nothing lost` / `−20 on your bets` / `No bets this time`; the line under it
  `Bank 770` / `Your bonus bets covered 100 · bank 620` / `Bank 600` / `100 bonus bets lapsed · bank 620`.
- **Bets (the tab):** each bet's line keeps what it did on its own (`+120`, `−60`); the night's foot adds `Bonus bets covered 60` where
  they did, so the lines add up to the night.

### Start a game (the betting pool's group)

Three rows in one connected panel, each a label, its chips, one sub-line: `Everyone starts with` · `Bonus bets each episode` (`Lost if
unused`) · `Most from your bank each episode`. Under the panel the worked example in the panel's quiet edge, three short lines that
move with the chips: `A great night: +400` · `Never bet: stay at 500` · `An empty bank still gets its bonus bets`. Bonus bets Off:
`Never bet: stay at 500, and you might win`, and `At zero` comes back as the fourth row.

### Must not

A second meter; the word "free" or "chips"; a per-bet "wrong: −N"; a bank switch for an empty bank; "due" for leftover bonus bets; a
bet control for a strict seat behind.
