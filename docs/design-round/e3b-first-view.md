# Round e3b: the first phone view (390 × 844)

The surfaces in docs/design-round/e3b-spec.md: the betting pool's game page (bets due, bets placed, a week missed, a bank at zero, the
finale played by some, the end on the couch and alone), the bet sheet (Tonight's strip › the sheet, or the game page's My bets), the
night row and the reveal's game beat, Final's season graph.

## The problem

Before an episode a player decides how much of one bank to put on up to three guesses. To decide they need one number, what they have
to bet with, and to see it shrink as they stake. After the episode they need to know what the bets did to the bank. Today the first view
gives four different "bank" numbers on one sheet, a "left in your bank" that's wrong, a night told as "0 pts", and nothing at all when
the bank is empty or a week went by without a bet.

## The derivation

**Foundation (attention is scarce, the phone is glanced at).** Constraint: the game page and the strip are visited in passing (Andrew)
or after a reminder (Joanna); a glance holds about one item. Violation: the first view spends its top on the title, "Questions ·
points" and a line whose number is the wrong one; on a bank at zero it shows the rule's "500 to bet with". **R1: the seat's bank, as
one true number, and its one state (bets due · bets placed · empty · done) lead the first view, above any list.**
Citations: Cowan (2001) for the ~4-chunk working-memory limit under a glance; Itti & Koch (2001) for salience deciding the first fixation.

**L1 (perception: what's seen as one thing).** Constraint: numbers next to each other are read as the same kind of number. Violation:
"Stake · bank 440", "bank 420", "bank 400", "bank 380" on one sheet, and "500 pts · 440 left in your bank" on the line: five
numbers called "bank", four of them different. **R2: "bank" names exactly one number on any screen; what's on the line and what's left
are named as their own figures, beside it, and each stake control names its own limit as a limit ("up to 225"), never as a bank.**
Citations: Wertheimer (1923) and Palmer (1992) for grouping by proximity and common region; Few (2006) for one label meaning one measure.

**L2 (cognition: the decision with its consequences in view).** Constraint: a stake is a trade-off against the rest of the bank; it's
judged by comparing, and comparing needs both quantities in view at the moment of choice. Violation: the sheet's head has no bank;
each bet's stake sits screens apart from the others; the ticket reads as a fourth thing owed ("4 questions"). **R3: the sheet opens
with the bank, what's staked so far and what's left, updating live as a stake moves; every stake control shows its effect on what's
left; optional things (the ticket) never count as owed.**
Citations: Payne, Bettman & Johnson (1993) for adaptive decisions needing the trade-off visible; Sweller (1988) for split attention
raising load.

**L3 (affect and trust: losses, emptiness, missed weeks).** Constraint: people weigh a loss about twice a gain and distrust a system
that hides one; a silence after a missed week or an empty bank reads as the app not knowing. Violation: the reveal says "−100 PTS ON
YOUR SHEET" with no bank after; an empty bank gets "Fill in your sheet"; the Drive-by is never told it hasn't bet; the end crowns
"You won" alone at 30 of 500. **R4: every night is told in the bank's terms (net, bank after), a missed week and an empty bank are said
plainly with what they mean and what's next, and nothing asks for a move the seat can't make.**
Citations: Kahneman & Tversky (1979) for loss aversion; Nielsen (1994) heuristic 1, visibility of system status.

**L4 (meaning: the season as a story in its own unit).** Constraint: the end is read as "how did my game go", and a game won on points
is understood through its points over time. Violation: Final draws places (a flat "1st" alone; four tied lines before results);
"Best night Ep 1, 0" for a seat that never bet. **R5: the end leads with the bank against its start (who won with how much; alone,
what you did with your 500) and the season graph plots banks on a points axis, starting at the start, yours over everyone's (the user,
2026-12-11).**
Citations: Tufte (1983) for showing the data's own measure; Bruner (1991) for narrative as how outcomes are made sense of.

## R1–R5

| | Requirement |
|---|---|
| R1 | One true bank and the seat's one state lead the first view, above any list |
| R2 | "Bank" names one number per screen; on the line and left are their own figures; a stake control's number is a limit, "up to N" |
| R3 | The sheet opens with bank · staked · left, live as stakes move; the ticket is optional, never owed |
| R4 | Each night in bank terms (net, after); a missed week and an empty bank said with what they mean; no move asked that can't be made |
| R5 | The end leads with the bank against its start; the season graph plots banks on a points axis from the start |

## What satisfies all five

- **The game page's line** (R1, R2): `2nd of 4 · Bank 405` bold, then the state as the rest: `125 left · 280 on Ep 3` (bets placed),
  `Place your bets for Ep 3` (due), `Bank empty · out of bets` (zero), `No bets yet · 500 in your bank` (never bet). One number named
  "bank".
- **The sheet's head** (R3): a bank bar at the top of the sheet, the same three figures: `Bank 405 · 280 on these bets · 125 left`,
  the "left" figure moving as a stake moves. Each stake control: `Stake · up to 225` with its preset chips (`None`, a quarter, half,
  `All 225`). The ticket's head says `Optional`.
- **The move** (R3, R4): the strip and Your moves say `Place your bets · Bank 405` until a stake is placed, then `Bets placed · 280 on
  Ep 3`; at zero nothing is asked.
- **The night** (R4): the night row `Ep 3 · −55 · bank 405` (or `Ep 4 · no bets · bank 300`); the reveal's game beat `−100 on your
  bets` with `Bank 0` under it, and at zero `Your bank is empty`.
- **A bank at zero** (R4): the bets panel is one card: `Your bank is empty` / `With nothing to stake you sit out the rest of the season
  on 0.` No faces, no stake controls.
- **The end** (R5): Final's line `Drive-by won with 500 · you finished 3rd on 40`; alone `Final · 30 of your 500`. The season graph:
  banks on a points axis, the start (500) as a dashed reference, yours in your colour over everyone's faint lines, best and worst
  nights marked, the end value labelled.

**Must not be in the first view:** the rule picture ("500 to bet with, all season") once results are in; "Questions · points" as the
only subtitle; any second number called "bank"; a stake control for a seat at zero; "You won" alone.

**The order the eye takes:** the line (place · bank · state) → the move or its state (the bets panel's head with bank · staked ·
left, or the one card for empty / done) → the bets (who goes home first, then immunity, then the idol, then the optional ticket) → the
night rows below.

## Existing proposals against R1–R5

| Today | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| `500 pts · 440 left in your bank` + per-bet `Stake · bank N` | fails (wrong number) | fails (5 "banks") | fails (no head) | — | — |
| `Fill in your sheet (4 questions)` / `Ep 2 · 1 questions` | — | — | fails (ticket owed) | fails (asked at zero) | — |
| Night row `Ep 2: 0 pts`; reveal `−100 PTS ON YOUR SHEET` | — | — | — | fails (no bank) | — |
| Final's place graph; `You won` alone | — | — | — | — | fails |

## The gap

No surface today satisfies R2 or R5; R4's missed week and empty bank have no words anywhere. The economy (even money on a 1-in-14
guess, so never betting wins) and a seat behind at strict that can't bet at all are rules, not perception: they go to the user as named
choices (e3b-spec.md, "The user's calls").

## The new rules against R1–R5 (2026-12-11: a bank plus bonus bets each episode)

The decision changed: no longer "how much of one bank on three guesses" but "where do tonight's 100 bonus bets go, and do I add any of
my bank". R1–R5 hold; what satisfies them moves.

- **R1 (one number, one state):** on the game page the bank still leads (`2nd of 4 · Bank 620`); the state beside it is tonight's
  bonus bets (`100 bonus bets for Ep 4`, `40 still to place`, `Bets placed on Ep 4`). On the sheet the leading number is the one the
  decision is about: the **bonus bets left**, large; the bank is a quiet figure at the head's edge.
- **R2 (one name, one number):** three names, each one number: `Bank` (the balance), `bonus bets` (tonight's, counted down), `from your
  bank` (tonight's draw, counted up to its limit). A stake control still says its own limit as a limit (`up to 200`). Never "chips",
  "free bets", "credits" and "bonus" for the same thing: `bonus bets` everywhere.
- **R3 (the trade-off in view):** the head is one meter in two parts on one track: the bonus bets filling first, then the bank's part
  to its limit, a mark where the bank begins. Beside it the whole night's downside in one line: `Nothing at risk: your bonus bets cover
  these`, or `50 of your bank at risk`. A bet says what it wins (`pays ×3 · right wins +120`), never a per-bet loss (the loss is the
  night's, not the bet's). Drawing on the bank is off until asked for (`Add from your bank`), so a slider dragged too far can't spend
  it. The ticket stays optional.
- **R4 (losses, silence, what can't be done):** a night told as net and bank after; a night the bonus bets covered says so
  (`Nothing lost: your bonus bets covered 100`); a week with no bets says the bonus bets lapsed; an empty bank says the bonus bets still
  play; a strict seat behind is told why it can't bet and when the week locks, before it locks.
- **R5 (the end in its own unit):** unchanged: the bank against its start, the season graph in points from the start.

**Must not be in the first view:** two meters; a per-bet "wrong: −N"; the word "free"; a bank control for a seat whose bank is empty;
a bet button for a strict seat behind.

**The order the eye takes on the sheet:** bonus bets left (the big figure and its track) → the night's risk line → `Add from your bank` (a quiet switch, off, in the head with the meter it changes) → the first bet (who goes home, its payout on its
head) → its stake → the next bets → the optional ticket → the button.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
