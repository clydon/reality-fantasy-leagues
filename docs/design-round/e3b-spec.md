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

1. **The economy.** Every bet pays even money, but "who goes home" is about a 1 in 14 guess, so betting loses on average and the seat
   that never bets wins (the couch's Drive-by won on 500; the Tinkerer, the Fan and the computer player went broke). Options: (a) pay
   by the odds the couch makes (the engine's pool odds, `odds: "pool"`: the wrong stakes split among the right ones, so a long shot few
   picked pays more); (b) fixed odds by how many are left (who goes home pays ×N for N still in, roughly fair); (c) leave even money and
   say so at Start. **Recommended: (a)**, already in the engine and fair by construction; one spec change to the base (an engine rule
   every bank game reads: extra high).
2. **At zero.** "Keep playing" (the default) with bets worth 0 points leaves an empty bank on 0 for good. Options: (a) default to
   "You're out" at zero (the game's own rule: out, its place kept); (b) a top-up (back to a floor, say 50, once); (c) keep it and say so
   at Start (what's built: the empty card says it). **Recommended: (a)**, honest and already a Start a game option.
3. **A seat behind, playing together (strict).** Every bet waits until it has seen the episode before, so the Fan can't bet at all on
   Ep 6, 8 and 9 and the weeks lock unbet; reviewers also saw "DUE" on a locked week and "All set" for a week never bet. Lineups and
   picks got "without spoilers, with backups"; bets haven't. Options: (a) open the yes/no bets to a seat behind (an idol found names
   nobody), person bets later with backups; (b) say plainly that the week locked while you were behind. **Recommended: (a) then (b)**,
   an engine read rule (extra high).

## Left out, and why

- **Pushes for bets** ("bets open", "bets lock soon"): every reviewer noticed none reach a seat; the notification rules are a
  cross-game step (BACKLOG, with the reminder job).
- **Start a game's ledger words** (even money, what a ticket pays, what "Keep playing" at zero means; "Most points" → "Biggest bank";
  Parlay beside Build a ticket): waits on calls 1 and 2, whose answers change the words.
- **Tonight after the finale** ("GAME · EP 14", the finalists tagged OUT): BACKLOG 465's open list, every game's.
- **A slip under the line and folding answered bets** (the reviewers' bigger restructure): the bank bar and the line carry the numbers
  now; folding the face grid once picked is a sheet change for every game of questions, its own round.
- **The ticket's legs named by the answer, "to win N" on each stake:** the stake control already says "Right: +60 · wrong: −60"; the
  legs' words go with the ticket's next look.
