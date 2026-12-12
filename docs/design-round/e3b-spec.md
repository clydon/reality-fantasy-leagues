# Round e3b: the betting pool in its own terms (page spec)

E3's betting pool playthrough (the coverage map's row 14: base `bank`, a bank of 500 and three even-money bets each episode staked
from it, plus an optional ticket of two or three of them), on Survivor 50's tape, six ways (the couch, solo and with a computer player;
own pace and strict). The driver's new checks (`e2e-play.js --base=bank`): every bank on the standings, the seat's bank and what's left
to bet on its line, one bank on the sheet, the bets due, a week never bet on said, the night's stakes settled in the reveal, a bank at
zero said and never asked to bet, the end in the bank's terms. Situations: before the first result, a bet placed (the bank after it),
mid-season, a week forgotten (the Forgetter, Ep 4), a seat that never bets (the Drive-by), a bank that runs out (the Fan, all in from
Ep 5), the finale's eve, the finale while others still play (own pace), the end, alone. Archetypes: Joanna forgets, Andrew drives by,
Conor tinkers. Phone first, 390.

## The game's loop and its ledger

**Loop:** everyone starts with a bank of 500. Before each episode, three bets: who goes home, who wins immunity, is an idol found;
each is a pick and a stake from the bank, right pays the stake (even money), wrong loses it, and a bet that doesn't count (no
individual immunity that night) gives the stake back. A ticket puts two or three of tonight's bets on one stake and pays more if every
leg hits. Bets lock when the episode starts (at your own pace, when you start watching). The biggest bank at the end wins.

| Resource | Balance shown | Earned | Spent | At zero | Decisions that use it |
|---|---|---|---|---|---|
| The bank | the line (`Bank 405`), the standings, the reveal's game beat, Final | a right bet pays its stake; a ticket pays its stake × its legs' multiplier | a stake, the seat's choice, held when placed, lost on a wrong bet | Start a game's "At zero": **Keep playing** (default) or **You're out**. Keep playing with bets worth 0 points: it can never stake or earn again (it sits on 0) | every stake |
| On the line | `280 on Ep 3's bets` (the line and the sheet's head) | — | each stake placed for an episode not yet settled for you | nothing on the line | how much is left to stake |
| Left to bet | `125 left` (the line, the sheet's head) | the bank less what's on the line | each new stake | 0 left: every stake control reads "Nothing left to bet" | each stake's most |
| A bet's own most | `up to 225` on its stake control | what's left plus what that bet already holds | — | — | that one stake |

Every surface below is checked against this ledger: a stake never shows without the bank beside it; "bank" means one number on a
screen; an empty bank is said with what it means.

**The economy (the user's call, below).** Every bet pays even money, but "who goes home" is about a 1 in 14 guess and "who wins
immunity" about 1 in 10. Betting loses on average, so the seat that never bets wins: on the couch at own pace the Drive-by (never a
bet) won on 500; the Tinkerer (a quarter of the bank a bet) and the Fan (all in) went broke, and so did the computer player.

## The new rules (the user, 2026-12-11): a bank plus bonus bets each episode

Decided in conversation after the story, replacing calls 1 and 2 below. The round above was played under the old rules (even money, a
bank only); everything in this section is to build.

**Why.** Under the old rules, betting loses on average, so a seat that never bets wins on 500. Pool odds (the first recommendation) fail
a couch of 2 to 4: if most pick the same castaway the bet barely pays, a 2-person game is zero-sum, and at your own pace a caught-up
seat can't be paid until the slowest seat has bet. Fixed odds by the field fail the other way: 100 on a ×12 first boot is a season in
one night. The user's hybrid keeps the bank and makes not betting cost something, with limits so no one night decides it.

**Loop.** Everyone starts with a bank. Before each episode everyone also gets **bonus bets**, that episode's only: used on tonight's bets
or lost when the episode locks. A stake is drawn from the bonus bets first, then from the bank, up to the episode's limit from the bank.
Winnings go into the bank. The biggest bank at the end wins.

**Settings (Start a game, one group under the betting pool, preset to the defaults; three, not four).**

| Setting (its words) | Default | Choices | What it changes |
|---|---|---|---|
| Starting bank | 500 | 0 · 250 · 500 · 1,000 · Other | how much cushion there is for risk; 0 is the pure use-or-lose game |
| Bonus bets each episode (lost if unused) | 100 | 0 · 50 · 100 · 200 · Other | the free play each week; what makes a seat that never bets fall behind. **On by default** (the user: casual first) |
| Most from your bank each episode | 100 | 50 · 100 · 250 · No limit | how big one night's swing can be |

Not settings: a most per bet (the per-episode limit already does that job, and a per-bet limit would forbid putting everything on one
call); the payouts (where a number that breaks the game is easiest to pick); "Long shots pay more" (the user: excluded).

**Payouts (fixed, the same for everyone, known before staking, never depending on anyone else's bets).**

- A yes/no bet (is an idol found): ×2.
- A "who" bet (who goes home, who wins immunity): ×3, however many are left.
- The ticket: its legs multiplied, ×5 at most.
- **A right bet wins stake × (payout − 1)**, bank chips and bonus bets alike (100 at ×3 → +200: a bank chip comes back with it, a
  bonus bet pays the profit only, the sportsbook rule, which is the same number).
- **A wrong bet loses its stake, and the night's bonus bets cover the night's losing stakes first.** A night's net is its winnings less
  whatever its losing stakes come to past the bonus bets (100 bonus, 150 staked, 120 of it lost: −20). Settled this way (2026-12-11,
  building it) because "which bet was the bonus one" must not depend on the order bets were typed in: one stake a bet, one rule a
  night, whole numbers, and nobody has to assign chips. On the screens: `Nothing at risk: your bonus bets cover these` until the
  night's stakes pass the bonus bets, then `50 of your bank at risk`.
- A bet that doesn't count (no individual immunity that night): its stake comes back; it is neither won nor lost.

**Numbers with the defaults (estimates; the playthrough measures them).** An engaged seat spreading its 100 bonus bets gains about +50 a
night, so a season ends around 1,100. Never bet: 500. The best night without a ticket: +400 (100 bonus and 100 bank on a who-bet that
hits). With a ticket that hits every leg: up to +800, rare (a two-leg ticket of who-bets is about a 1 in 50 to 100 guess).

**Ledger (replaces the one above when built).**

| Resource | Balance shown | Earned | Spent | At zero | Decisions that use it |
|---|---|---|---|---|---|
| The bank | the line (`Bank 620`), standings, the reveal's beat, Final | right bets (bank chips: stake × payout; bonus bets: the profit) | bank chips on a wrong bet | still gets bonus bets each episode: `Bank empty · your 100 bonus bets still play`. No "out" | every stake past the bonus bets |
| Bonus bets | `100 bonus bets for Ep 4` (the line, the sheet's head) | each episode, the setting's amount | each stake first; the rest lapses at the lock | `Bonus bets used` | how much to put on tonight's bets |
| From your bank this episode | `Add from your bank · up to 100` (the sheet) | the setting, each episode | stakes past the bonus bets | `Bank limit reached for Ep 4` | the risk taken tonight |
| A bet's own most | `up to 200` on its stake control | the bonus bets left plus the bank's room tonight plus what the bet holds | — | — | that one stake |

**Words on the screens (to design and build).**

- The line: `Bank 620 · 100 bonus bets for Ep 4`; placed: `Bank 620 · bets placed on Ep 4`; empty: `Bank empty · 100 bonus bets for Ep 4`.
- The sheet's head: the bonus bets and what's left of them; below the bets, optional (as the ticket is): `Add from your bank · up to
  100`, its total climbing as it fills, the limit visible before it's reached. Each stake says what it wins (`to win 200`).
- The strip and Your moves: `Place your bets · 100 bonus bets`; a seat that hasn't bet is reminded that unused bonus bets lapse.
- A night never bet: `Ep 4 · no bets · 100 bonus bets lapsed · bank 500`.
- The reveal's beat and the night row: the night's net and the bank after (`+150 on your bets · bank 770`).
- Final: `Biggest bank`; alone, the bank against its start (`1,150 from your 500`).
- Start a game: the three settings and an example worked through with the settings as they stand: "A great night: +400 · A typical
  season: about 1,100 · Never bet: stay at 500". With bonus bets at 0 its last line says the old game's truth: "Never bet: stay at 500,
  and you might win". "At zero" is shown only when bonus bets are 0 (otherwise no bank is ever out of play).

**Goes away when built:** the empty-bank card ("you sit out the rest of the season on 0"), the "At zero" choice while bonus bets are on,
call 2.

**Tuned after the first six-way playthrough (2026-12-12), as the plan above said.** With the bank's limit at 100 the biggest night was
+400 (100 bonus bets and 100 from the bank on a who-bet that hit) against a winner's gain of 700 over the season, in four of the six
runs: over a third. No season's winner changed because of it (the nearest: a seat 80 short of winning after a +400 night at Ep 12).
The defaults are now **Most from your bank each episode: 50** and **the ticket: two legs, ×4**. The best night without a ticket is
+300; with the bonus bets alone, +200. Whether +300 is still too big is the user's call (the choices: keep 50; bonus bets only, no
bank on a who-bet; who-bets at ×2.5).

**Most on one bet (the user, 2026-12-12).** The tuned pass still had +300 nights (150 on one who-bet), over a third of the winner's
gain in four runs, and once the difference between first and second. The user: "go with half the bonus bets max on any one bet …
forces people to play the game instead of just yolo their bonus bets all the time. Just has to be clear, but not verbally overstated in
the UI." So each bet takes 50 at most (its own `wager: 50`; no engine change: a question's own most was always there). In Start a
game it is the fourth setting, **Most on one bet** (25 · 50 · 100 · No limit). On the sheet it is only each stake's own caption,
`Stake · up to 50`, and its presets; nothing else says it. A great night with every bet right is +250.

**Loosened (the user, 2026-12-12, after seeing it): "maybe the big nights are part of the fun. If it's a grind it won't be fun, it'll
just be safe betting. Let's loosen up."** The 50 now holds only the **bonus bets** on one bet: a bet uses at most 50 of them, and the
rest of it comes from the bank, up to **100 from the bank each episode**. So one bet can be 150 (50 bonus bets and 100 of your own),
and a hunch can pay +300; the bonus bets still have to be spread, so the free half of the night can't all ride on one call. The
night's bonus bets cover its losing stakes first, each bet's share held to its 50 (150 on the boot, lost: 50 covered, the bank loses
100). The bets have no most of their own (`wager: "total"`); the spec's `score.bank` gains `one` (the most bonus bets on one bet,
below `bonus`), the wallet's `share`. In Start a game the fourth setting is **Most bonus bets on one bet** (a quarter, half, No limit;
"More comes from your bank"); **Most on one bet** in all stays for a bank without bonus bets. The "no night bigger than a third of the
winner's gain" check is gone (the biggest night is noted, no limit). A great night without a ticket: +400.

**Open by default (the user, 2026-12-12, the same evening): "These settings are technically possible but the straight forward
nonrestrictive approach is the default."** The betting pool's base is a bank of 500 and 100 bonus bets each episode, nothing else:
**no most on one bet and no most from the bank each episode**. Both limits stay as Start a game's settings (Most from your bank each
episode: 50 · 100 · 250 · No limit; Most bonus bets on one bet: a quarter, half, No limit), the engine and the driver's checks
reading them when set. A bet can be the bonus bets and the whole bank (600 on one boot, +1,200 when right); the sheet's "Add from
your bank" switch stays off until asked for, so the bank is never spent by a slider dragged too far.
The six-way pass showed a seat that never bets (500) can finish above seats that bet their bank and lost; the user, asked: "That's
okay."

**Split bets (the user, 2026-12-12; my recommendation, framed casual first, easy to understand and show, fun: "winning bets is
fun"; the user: "Yes").** "Can't decide? Pick two." On who goes home and who wins immunity, a second face joins the first and the
stake is shared evenly. Each pick pays **1½× on its share** (a single pick 2×), so one pick is always worth more on average. **Two
picks at most**: with two, a right pick always beats the other half lost, so a split that hits is a winning night (three at 1½×
each would "win" and lose points). **At least 10 on each** (the user's floor: never a win under 10), the stake in **20s** (10s on
each, so a share wins a whole number: 15 on each would win 22.50). The losing half counts as a lost stake, so the night's bonus bets
cover it: 100 split, one right, is +75 on bonus bets (+25 on the bank). Not on the idol (a yes and a no is a sure thing) or a
ticket's legs. **On by default**; Start a game's **Split bets: On · Off** (a who-bet's split pays half a times under its own). The
sheet: under a pick, "Can't decide? Pick two"; two faces folded "Ozzy + Angelina"; the tag "wins 1½× each"; under the stake "50 each
· the right one wins +75"; placed, "Ozzy + Angelina · 50 each to win +75". Spec: `ask[].split: { most: 2, odds: 2.5 }` (schema.js
**Said plainly (the user, 2026-12-12).** "Ozzy + Angelina" read as both, and "50 each to win +75" made people do sums. A split now reads
like any bet: placed, "Ozzy or Angelina · 100 to win +75"; under the stake "Either one wins +75" (as a single's "Right wins +150") with "50 on each" beneath; the
tag "wins ¾×" (the whole stake's, as a single's "wins 2×").
splitBet; answers.js stakeLines, splitLost).

**One payout figure (the review of 2026-12-12).** A payout is said as what a right stake wins, times: `wins 2×` on who goes home and
who wins immunity, `wins 1×` on the idol, `wins 3×` on the ticket (what this spec calls ×3, ×2 and ×4, the stake counted in: a bonus
bet's stake isn't won back, so the figure a person can check is the win: 50 wins 100).

**Engine.** Bonus bets per episode, their profit-only payout and lapse, the per-episode bank limit and the fixed payouts are new rules
every bank game reads: the brief's extra high. The spec's `score.bank` gains `bonus`, `bankMost` and the fixed payouts; even money and
`odds: "pool"` stay in the engine for existing specs and the general controls, but the betting pool's base no longer uses them.

**Driver checks to add (`--base=bank`).** Each seat's bonus bets each episode and what lapsed; a stake drawn bonus first, then bank, never
past the limit (a stake over it refused with words); bonus bets paying profit only; a seat that never bets ends below every seat that
used its bonus bets; an empty bank still betting; and **no single night bigger than a third of the winner's gain over the season**
across the six runs. If that fails, lower "Most from your bank" to 50 and the ticket's top to ×4, and run it again. (Dropped when the user loosened the rules, 2026-12-12: big nights are part of the fun.)

## Works first (each broken item, its change)

1. **What's left to bet is wrong.** The line's "N left in your bank" is the first bet's own room (the bank less the other bets'
   stakes), not the bank less everything on the line: 405 in the bank with 280 staked says "225 left" (125). Change: the answers read
   carries the bank (balance, on the line, left); the line and the sheet read it.
2. **"Bank" means four numbers on one sheet.** Each stake control says "Stake · bank N" with its own room (440, 420, 400, 380). Change:
   the sheet's head says the bank once (`Bank 405 · 280 on these · 125 left`); each stake control says its most as `up to 225`.
3. **The optional ticket counts as owed.** A seat that bet on all three is told "Finish your sheet", "Ep 2 · 1 questions", "4
   questions" to do. Change: a bank's sheet is a set of bets, all optional: the move is `Place your bets` until a stake is placed,
   then set (`280 on Ep 3`), and the ticket never counts.
4. **A bank at zero isn't said.** The broke seat gets the rule picture ("500 to bet with, all season", "Everyone's in"), four bets at
   "Stake · bank 0", "Answer first, then stake", and the strip's "Fill in your sheet". Change: the line says `Bank empty`; the
   sheet is replaced by one panel saying what it means under the game's rule ("Your bank is empty: with nothing to stake you sit out the
   rest of the season on 0"); the strip and Your moves stop asking.
5. **The first-look header for a seat whose bank is 0** (game-page.tsx `firstVisit` read a total of 0 as "first visit"). Change: a
   first visit is a seat with no results seen.
6. **A week never bet on is never said.** The Drive-by never bet through the season and the Forgetter forgot Ep 4: nothing anywhere
   says so. Change: the night row `Ep 4 · no bets · bank 300`; the Drive-by's line while it has never bet `No bets yet · 500 in your bank`.
7. **The night says the bets' points, not the bank's move.** The night row says "Ep 2: 0 pts"; the reveal's game beat "−100 PTS ON YOUR
   SHEET · 0 of 1 right". Change: both in the bank's terms (`Ep 2 · −55 · bank 405`; the beat `−100 on your bets · bank 0`).
8. **Own pace, the finale played by some: everyone "leads".** "You, Fan, Drive-by and Forgetter lead" with banks 40, 0, 500, 400
   (game-view.ts waitingOf ranks with computeScores, which has no graded answers); the bets panel says "Nothing to set yet · Your first
   move opens before Ep 1". Change: rank by the game's own table; after your last episode the panel says your season is done, with
   your bank and who's still to play.
9. **Alone, "Final · You won" at 30 of 500** on a podium of one, "Led from the first episode to the end". Change: alone the end is the
   bank against its start (`Final · 30 of your 500`), no podium of one.
10. **The season graph shows places where points decide** (the user, 2026-12-11: "When points decide a winner the graph should show
    points"). Final's "Your season" draws each seat's place after each episode: alone a flat "1st" line while the bank fell from 500
    to 30. Change: every game ranked by points draws running totals on a points axis (yours over everyone's, best and worst nights
    marked); a bank's lines start at its start. A general change: the Fantasy league's and a sheet's Final take it too.

## What the three reviewers added (.ui-atlas/review/e3b/review.md: 3 groups, about 760 screen entries)

11. **The ▲/▼ arrows are false** (all three groups; standings, the game page's night row, Tonight's row, the Games card, the reveal's
    "Down to 3rd"): a game of questions' places before an episode were ranked on the view before without its graded answers, so every
    seat read level at 0 and every arrow pointed down. Change: the places before from the season rows' running totals (game-view.ts
    placesFromPlays).
12. **The watch along's game row reads "Betting pool · 1st · 0.0"** every week (the moves group: broken): the live read ranked a game
    of questions with nothing graded. Change: live-games.ts grades the game's answers as the page does.
13. **Words from another game:** the sheet titled "PREDICTION SHEET" (the engine's type, not the game's name), "Save my answers", the
    tabs "My answers" and "Answers". Change: the game's own name on the sheet; `Place my bets`, `Bets placed`; tabs `My bets`, `Bets`.

## The drill tree, with verdicts

| Level | Today | Verdict |
|---|---|---|
| The game page's line | place · "500 pts" · a wrong "left" | **restructure**: place · Bank N · the state |
| The bets panel | the sheet, a 24-face grid a bet, "Ep 2 · 1 questions" | **restructure**: the bank bar first, "Ep 3 · your bets", the ticket optional; the face grid kept (the pick needs the faces and its stats) |
| A bank at zero / your season done | the sheet asking; "Nothing to set yet" | **new display**: one card each |
| The night row | "Ep 2: 0 pts" | **repaint** in the bank's terms |
| Bets (the Answers tab) | each person's pick, stake and what it did | **keep**: already the ledger (the reviewers' "reuse it") |
| The reveal's game beat | "−100 PTS ON YOUR SHEET" | **repaint**: the night's net and the bank after |
| Final | a podium; alone a podium of one; a place graph | **restructure**: the end in the bank's terms, alone no podium, the season graph in points (the user's rule) |
| The watch along's game row | "1st · 0.0" | **repaint** with the graded bank |

## The user's calls (named choices, not settled by another pass)

1. **The economy. Decided (the user, 2026-12-11): see "The new rules" above.** Was: every bet pays even money, but "who goes home" is about a 1 in 14 guess, so betting loses on average and the seat
   that never bets wins (the couch's Drive-by won on 500; the Tinkerer, the Fan and the computer player went broke). Options: (a) pay
   by the odds the couch makes (the engine's pool odds, `odds: "pool"`: the wrong stakes split among the right ones, so a long shot few
   picked pays more); (b) fixed odds by how many are left (who goes home pays ×N for N still in, roughly fair); (c) leave even money and
   say so at Start. **Recommended: (a)**, already in the engine and fair by construction; one spec change to the base (an engine rule
   every bank game reads: extra high).
2. **At zero. Decided: bonus bets each episode mean no bank is ever out of play (see "The new rules").** Was: "Keep playing" (the default) with bets worth 0 points leaves an empty bank on 0 for good. Options: (a) default to
   "You're out" at zero (the game's own rule: out, its place kept); (b) a top-up (back to a floor, say 50, once); (c) keep it and say so
   at Start (what's built: the empty card says it). **Recommended: (a)**, honest and already a Start a game option.
3. **A seat behind, playing together (strict). Decided (the user, 2026-12-11): keep it strict and lock it.** A strict game is played
   together; a bet that names who's still in (who goes home, who wins immunity) waits until the seat has seen the episode before, and
   the week locks at its time as for everyone. No backups. **Corrected 2026-12-12, from the playthrough:** this section first said a
   seat behind "can't bet at all". It can: a yes or no (is an idol found) names nobody, so the engine has always left it open to a
   seat behind, and its bonus bets can go there. Nothing in the engine was changed for this call; locking the yes/no bet too would be
   a new read rule, the user's to ask for. What was built is the words, so it's a move nobody misses:
   - **Before the lock, behind:** each bet that waits says `This bet opens once you've seen Episode 5. It locks Fri 5:11 PM.` (and,
     only when no other bet is open, that the bonus bets go with it); with no bet open at all the line says `Watch Ep 5 to bet on
     Ep 6 · locks …`.
   - **After the lock:** a night with no bets reads `no bets, bonus bets lapsed · bank 500` (why it locked is said before the lock
     only: there's no record of where a seat's mark was when a week locked).
   - **Never** "DUE" on a locked week, never "All set" or "Bets placed" for a week never bet (both seen by the reviewers).
   - **Driver checks (strict, the Fan behind on Ep 6, 8, 9):** the reason and the lock time said before the lock; the lock said after
     it; the bonus bets lapsed; no DUE, no All set. Own pace is unchanged (a seat bets at its own pace, before it starts watching).

## Left out, and why

- **Pushes for bets** ("bets open", "bets lock soon"): every reviewer noticed none reach a seat; the notification rules are a
  cross-game step (BACKLOG, with the reminder job).
- **Start a game's ledger words:** now in "The new rules" (the three settings and their example); built with them.
- **Tonight after the finale** ("GAME · EP 14", the finalists tagged OUT): BACKLOG 465's open list, every game's.
- **A slip under the line and folding answered bets** (the reviewers' bigger restructure): the bank bar and the line carry the numbers
  now; folding the face grid once picked is a sheet change for every game of questions, its own round.
- **The ticket's legs named by the answer, "to win N" on each stake:** the stake control already says "Right: +60 · wrong: −60"; the
  legs' words go with the ticket's next look.
