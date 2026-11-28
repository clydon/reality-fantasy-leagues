# Round 2, the live view: first-view requirements (PFD, Mode 2)

On [casual-r2-spec.md](casual-r2-spec.md), at 390 × 844, craft B.

## The problem

The person is watching television. Their eyes are on the TV; the phone gets a glance between scenes, or a tap the moment something
happens. Today the watch-along is a reaction feed; nothing tells them where they stand, and scoring what they just saw isn't
possible. Every glance that costs more than a second, and every tap that needs aiming, takes them away from the show.

## The layers

**L0, load.** A glance holds one or two chunks, not four. **R1. At a glance the screen says one thing: where you stand (your
place and its change).** Scoring is one fixed row at the thumb; the feed is secondary; tabs hold the rest. A covered result is one
line, never a card. *Citations:* Cowan (2001); Hassin et al. (2009).

**L1, first impression.** Each return to the phone is a new first impression. **R2. The dominant element is your place in the
draft standings**, largest type on screen; a change since your last look is marked (▲1, a fresh result's line lit) so a glance
answers "what happened while I watched?". *Citations:* Lindgaard et al. (2006); Leder et al. (2004).

**L2, fluency.** Provisional and official must never look alike, or the draft reads as true. **R3. Everything from tonight wears
the Draft mark in one way** (a dashed edge and the word, never colour alone); a friend's result wears the community mark; research's
results, when they come, are solid. *Citations:* Reber & Schwarz (1999); Spence (2011).

**L3, prediction.** Fans expect a live fantasy screen (Sleeper's ticking matchup) and a spoiler tag (tap to reveal). **R4. Match
both: points tick and rows swap like a live leaderboard; a covered result looks like a spoiler bar.** The surprise is only the
two-tap score. *Citations:* Clark (2013); Seckler et al. (2015).

**L4, decision.** Scoring happens in the second after the moment, often without looking long. **R5. Two taps, large targets,
fixed position:** the segment (in the episode's order, the likely next one first), then who (faces with names, tribes as coloured
tiles); undo on the landed line; a different answer from a friend's asks once, then gets out of the way. *Citations:* Hertwig &
Erev (2009); Trope & Liberman (2010).

## Motion (B)

- **The landing:** your tap's face flies into the feed line at its time (320 ms), and the standings re-rank: rows slide past each
  other (FLIP, 320 ms), points tick up (600 ms), your ▲ pops. This is the authored moment.
- **A covered result** arrives with a soft sweep across its bar (once), then holds still.
- **At rest nothing moves** but the clock's seconds (the episode is the motion).
- Reduced motion: end states, the ▲ and the line still appear.

## First views

| View | Must | Must not |
| --- | --- | --- |
| Tonight | Start watching, the episode, who's watching | Lock in and Watch along as separate buttons |
| The start sheet | Your picks that will lock, Start | More than one decision |
| Live | Your place and change, Score it at the thumb, the newest line | Reactions' feed in the first view; anything past your clock |
| Score it, open | The segment's choices as large faces or tribe tiles | A search, a list longer than the screen for a tribe question |
| Which is right? | Both answers with faces and who gave them | Text-only choices |

**Five-second test:** "I'm 2nd in the lineup, up one, and I can tap Immunity to add who won."

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
