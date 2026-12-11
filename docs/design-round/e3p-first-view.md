# Round e3p: first-view requirements (Perception-First Design, Mode 2)

On [e3p-spec.md](e3p-spec.md), before building. Phone at 390 × 844. Readers: Joanna (forgets), Andrew (drive-by), the user's wife
(picture-first: won't read). One yellow a screen.

## The problem

A person glancing at a survival pool can't tell, from what the screen shows first, whether they are still in, how close they are to
out, and who is winning, because the screens lead with a rank and a number (best streak) that measure a different game.

## The layers, bottom up

**Foundation (what's processed before reading).** *Constraint:* a picture-first reader takes shape, count and fill before any word;
a number without a unit is read as the score. *Violation:* the big figure on standings and the podium is the best streak, unlabelled,
while the order is survival (Fan's 10 above two 11s). **R1: The figure that leads each seat's row, card and podium step is the one
the order is by, drawn: hearts (filled/outline) while in, an `Out Ep N` plate once out; numbers come second and carry their unit.**
*Citations:* Treisman & Gelade (1980) for preattentive shape and fill; Larkin & Simon (1987) for diagrams cutting search over
sentences.

**L1 (one signal).** *Constraint:* one yellow a screen; colour reserved for the one action. *Violation risk:* red hearts, a yellow
streak, a yellow rank and a yellow pick ring at once (the review counted four). **R2: The tally is neutral (foreground hearts, muted
outline for lost, a plain token for the buyback); the one yellow is the screen's due move (Pick, Reveal) or, at the end, the
champion's plate only.** *Citations:* Wolfe (1994) for one salient feature guiding search; Duncan & Humphreys (1989) for similar
distractors slowing it.

**L2 (the reader's terms).** *Constraint:* the game is "who lasts"; the reader asks "am I still in, how many lives". *Violation:* "By
-1 pt", "led all season", "T1", "4 PTS". **R3: Every line in the pool says standing → lasted → streak, in words a casual fan uses
(`Still in`, `Out Ep 6`, `lasted 5 of 13`, `Tied 1st`); no points, no ranks before results, no `1st of 1`.** *Citations:* Sweller
(1988) for extraneous load from mismatched terms; Norman (1988) for mapping the display to the reader's model.

**L3 (change and memory).** *Constraint:* a loss not shown as a change isn't remembered as one. *Violation:* the reveal's pool slide
says "streak over" and never shows the life lost. **R4: The reveal shows the change itself once (a heart breaking, `−1 life · 1
left`), and every later surface shows the resulting state in the same picture, so the reveal and the page agree.** *Citations:*
Rensink (2000) for change blindness without a transient; Tversky, Morrison & Bétrancourt (2002) for animation aiding a single state
change.

**L4 (trust).** *Constraint:* a screen that contradicts another loses both. *Violation:* three places for one seat (header 4th,
standings –, reveal 4th); champion crowned before a seat still standing has played. **R5: One place rule, one champion rule, read
from one source on every surface; nothing claims more than the seat has seen.** *Citations:* Fogg (2003) for credibility lost to
inconsistency; Nielsen (1994) for consistency as a heuristic.

## R1 to R5

1. Lead with the drawn figure the order is by (hearts / `Out Ep N`); numbers second, with units.
2. The tally neutral; one yellow, the due move's (or the champion's plate at the end).
3. Standing → lasted → streak, in the fan's words; no points, no ranks before results, no `1st of 1`.
4. The reveal shows the change once; every surface shows the state in the same picture.
5. One place rule, one champion rule, one source.

## The solution that meets all five

- **The tally** (`Tally`): hearts and the buyback token as glyphs at `sm`/`md`/`lg`, the streak as a number with `in a row`; neutral
  colours; one implementation read from the pool's parts (R1, R2, R4).
- **Standings:** each row leads with the tally (or `Out Ep N`), streak second and labelled; groups `Still in` / `Out` (R1, R3, R5).
- **Final:** the champion's plate the one yellow; each podium step captioned by its exit; the how line in the pool's terms (R1 to R3).
- **The out card:** `Out in Ep 6` big, `lasted 5 of 13 · best streak 3` under it, then the Still standing rows with their tallies
  (R1, R3).
- **The pick card:** the saved face first with `Set ✓`; the tally (`md`) beside the lock line; the Pick button the one yellow (R2).
- **Reveal pool slide:** the tally `lg`, a heart breaking when a life is lost, the pips filled (R4).

## The gap

The picture-first reader still needs the rule once (2 lives, a buyback) before any result: the rule picture (PicLives) stays on the
game page until the first result, then gives way to the seat's own tally. Nothing in this round tests whether she reads hearts as
lives without the rule picture; the review's next pass should look.

> *Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
