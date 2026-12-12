# Round e3b, the reveal: the check

Built on lane `rfl-bank` (branch `e3-bank`), looked at on the betting pool's couch run at own pace, mark mid (the Fan, through Ep 5,
Ep 6 and 7 out), with the driver's new flow `pace-ask` (`e2e-play.js look --open=behind`): the card, the ask, Not yet, Tonight's
ask, and the move made through the API (the look puts every row back).

| Situation | Seen | Against R1-R5 |
| --- | --- | --- |
| A. About to watch, bets undone | `Place your bets for Ep 6` (yellow), `Open until you start watching`, `I've watched Ep 6 · Reveal` (plain) | R1, R2, R5 met. R3: the card's hold line (`This game holds at Ep 5 until you've watched · results for this game, at your own pace`) still sits above the move: two muted lines before the decision. Listed, not changed this round. |
| The ask (game page and Tonight) | `Have you started Ep 6?` · `Your bets for Ep 6 are open until you do. Reveal without them and Ep 6's 100 bonus bets are lost.` · `Not yet · Place my bets` · `Yes · Reveal Ep 6` | R4 met; the same sheet from both places. |
| Not yet | the sheet in place below the card | Met (the sheet was already in view; on another page the link lands on it with `?to=move`). |
| C. Bets in | `Your bets for Ep 6 are in · Change`, the reveal yellow again | R5 met. |
| Tonight's strip | `EP 6 · Place your bets · Until you start watching` (it said `Pick who stays` once sheet games reached that branch: fixed in the same batch) | Met. |
| The show's reveal end | `Ep 6 · Place your bets` before `Reveal Episode 6` (already so) | Met. |
| The reveal's last screen at own pace | the next move in the game's words (`Place your bets for Ep 7`, `Make your pick for Episode 6`) | Built; check-own-pace.js's expectation updated; not shot in this look. |

**Not run as separate passes.** The process asks for PFD `evaluate` and Impeccable `critique` once each on the built page; this
check is mine against the round's R1-R5 and the spec, from the frames above.

**What it reaches beyond the betting pool.** `movedIn` now reads every game of questions' sheet, so any own-pace game of questions
(a prediction sheet, Weekly Calls' own-pace games) gets the same order and ask. Only the betting pool's runs exist in this lane;
those bases' runs weren't played again.

**Left for later.** The card's hold line above the move (R3); the old game page (sports, one-episode games) keeps the reveal as its
only button, though its reveal asks first too.
