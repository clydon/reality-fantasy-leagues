# Round e3b: the check (once each), and its one batch

Built pages, real renders at 390 from the confirming looks on the lane's production build (no replay): the first mark (bank-couch-own
look-ep1-moves), mid and the eve (look-ep7, look-ep12), the end (look-ep13), the watch along at Ep 7 (look-ep7-moves/watch), solo's end
(bank-solo-own look-ep13), the strict couch's mid and end, the bots' mid. Against docs/design-round/e3b-first-view.md R1 to R5.

## PFD evaluate

| Frame | R1 bank + state first | R2 one "bank" | R3 bank · staked · left at the decision | R4 nights, empties, misses said | R5 the end in the bank's terms | Layer notes |
|---|---|---|---|---|---|---|
| The game page before Ep 1 (Tinkerer) | pass: `T1 of 4 · Bank 500 · 210 left · 290 on Ep 1` | minor: the rule picture's "500 to bet with" sits above the line before results (two 500s, one labelled as the rule) | pass: the bank bar `500 · 290 · 210` heads the bets | — | — | Foundation 85, L1 80, L2 90 |
| A bank at zero (Fan, mid) | pass: `4th of 4 · Bank 0 · Bank empty` | pass | pass: no stake control | pass: the card says what it means; the night `Ep 5: −100 · bank 0` | — | L3 90 |
| Never bet (Drive-by, mid) | pass: `No bets yet` beside `Bank 500` | pass | — | pass | — | L3 85 |
| The reveal's game beat | — | pass | — | pass: `−10 on your bets · Bank 40`; `Your bets broke even · Bank 300` | — | L3 85 |
| Standings, mid | pass | minor: "160 pts to catch Forgetter" and the grid's "PTS" for a bank | — | pass: no false arrows | — | L2 80 |
| The watch along, Ep 7 | pass: `4th · 50.0` (the bank) | minor: one decimal on a whole bank | — | open: tonight's bets aren't listed in "Tonight" | — | L2 75 |
| Final, alone | pass | pass | — | — | pass: `Final · 30 of your 500`, `Down 470 on the season`, the graph in points from 500 | L4 90 |
| Final, couch (Drive-by) | pass | pass | — | open: the winner never bet, and Final doesn't say so | pass: `Final · Drive-by won with 500` | L4 80 |

## Impeccable critique (one pass)

- **Hierarchy:** the bank bar is the sheet's one figure group; `Left` carries the foreground, `Bank` and `On these` muted: the eye lands on
  what can still be staked (R3). The line keeps its bold-then-quiet grammar. One yellow a screen holds (the reveal button where it shows,
  else the strip).
- **Rough:** "Questions · points" under the title is the engine type's words; `50.0` on the watch along's row; the rule picture's "500"
  above the line before results.
- **States:** an empty bank, never bet, waiting on others after your finale, a seat behind with everything locked: each has its own
  card or line now; none is a blank or a false "first move".

## The batch (once)

From the confirming looks: (1) before the first result the line was the first look's "4 of 4 in · Everyone's in" with 290 on the line:
a bank's line now leads from the start (35/35 at the first mark); (2) strict, the Fan behind at the end saw "Nothing to set yet · Your
first move opens before Ep 1": past the first results the panel says every move so far has locked and the reveals show how it went;
(3) the driver read "broke even" case-sensitively (a driver fix). Confirmed by looks: first 35/35, mid 33/33, eve 32/32, end 28/29,
solo end 4/4, bots mid 33/33, strict mid 31/31, strict end 21/22, the watch along at Ep 7 29/30 (before the driver fix).

## Open (listed, not chased)

- The Drive-by's Final doesn't say it never bet (the end check's one miss, both paces).
- "Questions · points" under the title; "pts" in the standings' chase line and the grid's PTS for a bank; `50.0` on the watch along.
- The watch along's Tonight doesn't list tonight's bets; Start a game's ledger words; pushes for bets (the spec's "Left out").
- The user's three calls (the spec): the economy, at zero, a seat behind playing together.

## The second pass: the new rules (2026-12-12)

The rules changed after the story (e3b-spec.md, "The new rules": a bank plus bonus bets each episode), so the round ran once more on
them: built, six ways, three reviewers, one batch.

**The six-way pass on the build as first tuned** (bank limit 50, the ticket two legs): every mark's checks passed in all six runs
except one rule, "no one night bigger than a third of the winner's gain" (+300 nights against gains of 700 to 820; once it decided a
winner, by 20). The user's answer (2026-12-12): **at most half the bonus bets on any one bet**, so a night is played across its bets.
In the spec it is each bet's own most (`wager: 50`), Start a game's fourth setting, "Most on one bet".

**The three reviewers** (.ui-atlas/review/e3b2/review.md: 288 screen entries; 20 broken, all two defects):

| Found | By | Done in the batch |
|---|---|---|
| Tonight's row and the Games card say "0 pts" whatever the night did (19 screens) | first-mid, eve-end | fixed for every game of questions: the night is its answers' points (game-view.ts); a bank's has no "pts" |
| The sheet is 4.6 screens for three bets: each stake a screen below its question | moves, first-mid | a pick of one person folds to that person with Change, the stake straight under it |
| "pays ×3" beside "wins twice what you stake" beside "+100": three figures | moves | one figure, what a right stake wins: `wins 2×` on the bet's head, `Right wins +100` under the stake |
| The bets read as placed only when the optional ticket was placed too | moves | placed once any stake is saved: a row a bet (who, the stake, what it wins), the bonus bets left, what's at risk |
| A stake at nothing says "Pick a stake to see what it wins" over a slider that can't move | moves, first-mid | one line: where tonight's stakes went and what to lower (or to add from the bank) |
| Strict and behind: three surfaces, three answers to when the bets open | first-mid | said once at the sheet's head ("2 bets open once you've seen Episode 7. The rest is open now."); a leg that waits can't go on a ticket |
| The first look says "500 to bet with, all season" | moves, first-mid | "to start, and 100 bonus bets each episode" |
| "T1 of 4" before any result; "Bank 1120" and "Bank 1,120" on one screen | moves, eve-end | no place before a result; one way to write a bank |
| The season graph's axis runs from 0, not the start; a seat that never bet reads "Best night Ep 1, 0" | eve-end | the axis starts at the lowest bank, the start labelled; "No night moved your bank: it stayed on 500" |
| Alone: "660 of your 500" reads as a fraction; the finale's last screen says "660." | eve-end | "660 from your 500"; "You finish on 660, up 160 from your 500." |
| The reveal's beat is only a net | first-mid, eve-end | a night with a cover always says it ("Your bonus bets covered 100 · bank 250") |
| Start a game: "A guess can take" contradicts the bank's limit; the first control has no label | moves | it is "Most on one bet" now (the user's rule); "Everyone starts with" labelled |

**Listed, not chased (BACKLOG 466):** a seat behind at its own pace is led to Reveal past bets that then lapse (the reveal's button
above the unplaced sheet, Tonight's strip, the reveal's last screen: every game's own-pace move, one design); the reveal's beat as a
row a bet; "What happened" never says whether an idol was found; a "0" in the standings' grid meaning four things; alone still ranked
("1st", "1 first") outside the game page; a seat waiting on others at the end (its page says "still to play" twice, Tonight nothing);
the Games card's chase line once a seat's season is played; the other seats unnamed in the season graph; the sheet's head not pinned
while scrolling; Tonight's strip "All set" with bonus bets unplaced; Manage this game calling it "Prediction Sheet"; Start a game's bet
rows not saying what each pays, and no "typical season" line in the example (no honest number for it yet); the Saved toast over Your
moves' row; the watch along's bar still showing after its episode in the test frames.
