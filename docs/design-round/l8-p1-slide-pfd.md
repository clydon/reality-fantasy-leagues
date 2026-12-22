# The reveal's game slide, every kind of game: PFD derivation (lane 8 part 1, perception-first-design:solve)

Input: l8-p1-slide-intent.md and the before frames (mid, the finale next, the end).

## The problem

Someone taps through a slide a game, about three seconds each, up to twenty in a row. On each they need what happened to them in that
game and where it left them. Today four different layouts answer that, one per kind of game; several answer with a place alone, some in
the wrong colour or the wrong words, and the games of questions, stages and calls show only a table.

## The layers

**L0, cognitive load.** Constraint: a three-second slide affords one or two chunks, and twenty slides in a row afford one layout to
learn. Violation: four anatomies (rows, 56 px answers, a face strip, a 120 px portrait), each re-read from scratch. **R1: one anatomy for
every game: news, meaning, your rows, one line, everyone; the same thing sits in the same place on every slide, and a number that
belongs to a row is always at the same right edge.** **Citations:** Sweller (1988) for extraneous load from re-learning a layout;
Cowan (2001) for the chunk ceiling.

**L1, first impression.** Constraint: size and colour are read before words. Violation: "YOU BEAT RILEY" in Live Red reads as a loss;
"SHARONDA STAYED" in red over an emptied heart; the finale greys out the winner you called. **R2: red only where the big words say a
loss, green only on a tick or a win, grey only on someone who left or a miss: the colour can be read alone and be right.**
**Citations:** Lindgaard et al. (2006) for the 50 ms judgment; Itti & Koch (2001) for salience.

**L2, processing fluency.** Constraint: a claim needs its reason beside it, or the reader builds a wrong one. Violation: "STILL 1ST"
under a sheet you got two right on; +2 in stages with nobody named; "Same lineup" over a captain's doubled points; "8 points" for $8.
**R3: every point on a slide traces to a row on it, in the game's own unit, and the bell says the same news.** **Citations:** Reber &
Schwarz (1999) for fluency as truth; Alter & Oppenheimer (2009) for trust.

**L3, perception bias.** Constraint: people read their own result against someone else's; alone, "+2" is neither good nor bad.
Violation: only lineups say who else had yours. **R4: each of your rows says who else chose it, by face, in one column named once; each
person's row in the ladder says their night when a number can't.** **Citations:** Festinger (1954) for social comparison; Nisbett &
Wilson (1977) for stated against revealed interest.

**L4, decision architecture.** Constraint: a reveal is passive; a rule that acted is news once and noise after. Violation: a mulligan
left, a bounty paid, a stage begun are nowhere, or are buried in "Everything else +2". **R5: what the game did or still holds for you is
one line, only when it happened or can still save you, said as a fact with its number; never a button.** **Citations:** Thaler &
Sunstein (2008); Trope & Liberman (2010) for concrete words near an action.

## The solution

Three weights, top to bottom, the same on every slide:

1. **Loud:** the news at 40 px. Under it the meaning at 15 px, muted.
2. **Medium:** your rows. A 40 px tile at the left (a face, a tribe's colour, "Yes"), its mark on its corner; the name bold; the reason
   under it, muted; the couch's faces; the number at the right edge the ladder's numbers share.
3. **Medium, once:** the one line, in the foreground colour, above the rows when it is owed or spent, under them when it explains a sum.
4. **Quiet:** the ladder, with a few words a person in the change's place.

The portrait stays on a pool (one pick is the whole night) and the hearts stay on Together: each is the news's picture, over the same
five parts.

| | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| Before | fails | fails | fails | lineups only | the claim only |
| The solution | passes | passes | passes | passes | passes |

## The gap

Twenty slides is the witness world, never a couch: nobody's deck here says whether four slides want this much on each. Judge density on
a three-game deck.

> *Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
