# Round e3m: first-view requirements (Perception-First Design, Mode 2)

On [e3m-spec.md](e3m-spec.md), before building. Phone at 390 × 844. Readers: Joanna (forgets, technologically shaky, has usually
watched already, skips tours), Andrew (in and out, acts only when something pulls him). One yellow a screen (DESIGN.md).

## The problem

A seat has a waiver move whose window closes on a clock, and the screens it opens don't make the move, its deadline or its cost
noticeable before the clock runs out; afterwards nothing says the clock ran.

## The layers, bottom up

**Foundation (attention is spent on what's already the subject).** *Constraint:* a glance at Tonight lands on the top card and the
yellow; anything outside those two is read only by someone already looking for it. *Violation today:* behind, the only mention of
Waivers is a grey sub-line under an empty slot on another page, below the fold; the top card (Seen it?) carries nothing about it.
**R1: The move's existence and its deadline ride on the element the eye already goes to on each surface: the Seen-it ask on
Tonight, the first card on the game page, the wall's headline block on Waivers; never a new card competing with them.**
*Citations:* Treisman & Gelade (1980) for preattentive capture going to the most distinct element only; Rensink (2000) for change
and content outside the attended object being missed.

**L1 (perception: one signal, one place).** *Constraint:* one yellow a screen; a second urgent colour splits the glance.
*Violation risk:* the behind card adding a yellow button beside Tonight's strip or the lineup's Set. **R2: Behind, the
replacement card's button is the ink (secondary) tone and the reveal stays the one yellow where Tonight already gives it; caught up,
the card keeps e3r's rule (the yellow goes to whichever move can be made now, the lineup first). The deadline is said in words
and the weekday-time form, never a coloured badge.** *Citations:* Wolfe (1994) Guided Search for a single salient feature guiding
search; Duncan & Humphreys (1989) for similarity between distractors and target slowing search.

**L2 (cognition: say it in the reader's terms, at its least load).** *Constraint:* Joanna reads one line, in plain words; the
engine's terms (whenShort, a loss, a claim pair) are not hers. *Violation today:* `Replace Ana` for a spot that opened ten weeks ago
while Thien just left; `Reveal Episode 12 first` with no reason to want to. **R3: One sentence a fact, in the order want → when →
cost: what's hers to do (`1 spot to fill`), when it closes (`Tue 8:00 PM`), what silence costs (`No claim by then? The spot stays
empty.`); spots counted, not historic names, under whenShort.** *Citations:* Sweller (1988) for extraneous load from translating
terms; Kahneman & Tversky (1979) for a stated loss ("stays empty") weighing more than an equal unstated one.

**L3 (memory and time: a gap needs closure).** *Constraint:* someone who missed something and isn't told keeps the old model
(nothing happened); an open item with a clear end is remembered better than one without. *Violation today:* the missed week is
silent everywhere. **R4: A missed week is said once, at the top of the surfaces that hold the move (the strip's due line, the game
page's card, Waivers), as what happened plus what's open now in one line; then it gives way to the open move.** *Citations:*
Zeigarnik (1927) for unfinished tasks held in memory when marked as unfinished; Norman (1988) for the gulf of evaluation when the
system's state change isn't shown.

**L4 (trust and decision: no pressure, no guess).** *Constraint:* Joanna has usually watched and hasn't said so; guessing either
way is wrong, and alarm reads as nagging. *Violation risk:* a red "missed!" or a countdown. **R5: The ask stays two equal answers
(Seen it / Not yet); the missed line is neutral (`ran without a claim from you`), never red or blaming; nothing ahead of the seat's
mark is named (owed "so far", the week's time only).** *Citations:* Fogg (2003) for credibility lost to perceived manipulation;
Brehm (1966) for reactance against pressure cues.

## R1 to R5

1. The move rides on the surface's existing first element (Seen it ask; the first card; the wall's block).
2. One yellow: behind, the card's button is ink; the deadline in words.
3. want → when → cost, one sentence each, spots not historic names under whenShort.
4. A missed week said once, at the top, joined to what's open now.
5. Two equal answers; neutral words; nothing past the mark.

## The solution that meets all five

- **Tonight, behind:** the Seen-it card gains a third line under its question, in the card's muted size but with the time bold:
  `Weekly Start/Bench · waivers run **Tue 8:00 PM** · 1 spot to fill so far`. No new card (R1); the card's buttons unchanged (R5);
  the yellow stays the strip's or the ask's as today (R2).
- **Game page, behind:** the replacement card above the lineup in its calm (grey-lift) frame: headline `1 spot to fill so far`,
  second line `Waivers run **Tue 8:00 PM** · watch Ep 12 first: who went home decides who's free`, an ink `Seen Ep 12` button (R2).
  First phone view: the header, the tabs and this card's headline fit above the lineup's title at 390 (R1).
- **Game page, caught up (whenShort):** `2 spots to fill` / `You're down to 1 of 3 starters`, faces of the two latest out, the
  e3r button rule, then `Claims run Tue 8:00 PM · in for Ep 13. No claim by then? The spots stay empty.` (R3).
- **Missed:** the card's headline is the missed line for that week (`Ep 11's waivers ran without a claim from you`) with `the spot
  stayed empty` beneath, then the open move's button and time (R4, R5); the strip's due line leads with it the same way.
- **Waivers wall, behind:** heading `Reveal Ep 12 first` kept; under the reason, two lines in the body size: `From what you've seen:
  **1 spot** of yours to fill.` and `Claims run **Tue 8:00 PM**. No claim by then? The spot stays empty.`; the yellow `Reveal Ep 12`
  (the only yellow on the page) (R1 to R3).

## The spec's own proposals, tested

| Proposal | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| Seen-it line | ✓ on the first card | ✓ no new yellow | ✓ when + what so far | n/a | ✓ |
| Behind replacement card | ✓ only if above the lineup | ✓ ink button | ✓ | n/a | ✓ "so far" |
| Spots under whenShort | ✓ | ✓ | ✓ the fix | n/a | ✓ |
| Missed line in the card, strip and Waivers | ✓ | ✓ | ✓ | ✓ once, at the top | ✓ neutral |
| Lineup empty row as a link | ✗ alone: it's below the fold; it's a second door, fine as that | ✓ | ✓ | n/a | ✓ |
| Reminder row "slipped by" for a missed week | ✓ where it already is | ✓ | ✓ | ✓ | ✓ |

## The gap

None of the proposals helps a seat that never opens the app in the week (Andrew most weeks): only a push does, and it reaches only a
phone with notifications on. The in-app words can't close that gap; whether Joanna's and Andrew's phones get pushes is the user's
question to answer (and the reminder row's job to fix when they don't).

> *Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
