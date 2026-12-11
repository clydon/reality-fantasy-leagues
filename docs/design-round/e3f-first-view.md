# Round e3f: first-view requirements (Perception-First Design, Mode 2)

On [e3f-spec.md](e3f-spec.md), before building. Phone at 390 × 844. Readers: Joanna (forgets), Andrew (drive-by), Conor (tinkers).
One yellow a screen; grey lifts, never white plates.

## The problem

Someone glancing at a game played at their own pace can't tell from what the screen shows first whether the season is really over,
which scores can still move, and what they have to do next, because the screens show a settled result while a seat behind still
has episodes to play, and the reveal ends on another reveal while a move is due.

## The layers, bottom up

**Foundation (what's processed before reading).** *Constraint:* a crown, a podium and a filled square are read as "settled" before
any word; a word that qualifies them ("still to play") lands only if nothing pre-attentive contradicts it. *Violation:* `Final ·
Drive-by won` with the podium beside a row still to play; the Fan's Ep 12 and 13 squares as solid tiles like every other.
**R1: Nothing pre-attentively final (crown, podium, `Final`, `Won`, a solid result tile) stands for a result that can still change;
a provisional figure is drawn in a different contour (a dashed outline, the number muted), never the same filled tile.**
*Citations:* Treisman & Gelade (1980) for contour and fill read pre-attentively; Wolfe (1994) for one distinguishing feature
guiding search.

**L1 (one signal).** *Constraint:* one yellow a screen, given to the one action. *Violation risk:* the reveal's last beat with a
yellow `Fill your lineup`, a yellow `Reveal Episode 11` and the GIF strip competing; the waiting line coloured as an alert.
**R2: The reveal's last beat has one primary, the move due (or, with none, today's primary); every other way on is secondary in
weight and below it. The waiting line is plain text on the card, no alert colour: it's a state, not a task.** *Citations:* Hick
(1952) for choice time growing with equal options; Duncan & Humphreys (1989) for similar distractors slowing search.

**L2 (the reader's terms).** *Constraint:* the reader asks "who won?" and "what do I do?", in people and episodes, not in states of
the engine. *Violation:* `You're 1st, 8.5 ahead of Fan.` after the last episode; `Done` with two replacements owed. **R3: Each line
answers in the reader's words: who leads and who still has which episodes to play (`Drive-by leads · Fan still to play Ep 12 and
13`); how it ended for you (`Drive-by won · you finished 2nd, 8.5 behind`); the move by its object (`Replace Rick and Cirie`, `Fill
your Ep 11 lineup · 1 spot empty`).** *Citations:* Norman (1988) for mapping the display to the user's model; Sweller (1988) for
extraneous load from translating terms.

**L3 (change and memory).** *Constraint:* a person who leaves a screen without the next step on it forgets the step (Joanna); the
reveal is the moment of attention. *Violation:* the reveal ends on `Reveal Episode 11` while that lineup is short; revealing locks
it, so the loss happens unseen. **R4: The move due is offered at the end of the reveal, before anything that would lock it; a move
skipped is still on Tonight's strip afterwards (the reveal never consumes it).** *Citations:* Einstein & McDaniel (1990) for
prospective memory needing a cue at the moment of action; Gollwitzer (1999) for implementation intentions tied to a situation.

**L4 (trust).** *Constraint:* a screen that crowns someone and later un-crowns them loses both screens' credibility. *Violation:* the
Fan's Ep 11 reads −1 at the eve and +2 at the end in the Tinkerer's grid; `Drive-by won` while Fan can still pass them. **R5: One
rule (an episode is played when its seat plays it) read from one source on every surface: the page line, Tonight, the Games row, the
grid and the reveal agree on who's still to play, and nothing claims a result before it is one.** *Citations:* Fogg (2003) for
credibility lost to inconsistency; Nielsen (1994) for consistency and standards.

## R1 to R5 together

1. Provisional is drawn, not only said: dashed and muted squares; no crown, podium or `Final` while anyone is still to play.
2. One primary at the reveal's end: the move due; the waiting line is a plain state.
3. Lines in people, episodes and moves: who leads, who's still to play which episodes, how it ended for you, the move by its object.
4. The move due before anything that locks it; never consumed by the reveal.
5. One source (`toPlay`, `waitingOn`) behind every surface.

## The solution that satisfies all five

- The game view computes, for a game at its own pace, each seat's episodes still to play and `waitingOn` (who leads, who still has
  which episodes); `over` holds until nobody is still to play. Every surface that reads `over` (the game page, Tonight's card, the
  Games row, the Final tab) then waits without its own rule (R1, R5).
- The grid marks those squares `provisional`: the same number in a dashed outline with muted ink; the key line names whose and why
  (R1, R3).
- The reveal's last beat reads the strip's move for the next episode; when it is due, that move is the primary, named by its object,
  with `Reveal Episode N` second and Back last (R2, R3, R4).
- The finale's table line says the ending (`won by`, `finished 2nd, N behind`), or the waiting line while someone is still to play
  (R3, R5).

## Existing proposals tested

- *The reviewer's "lock every unwatched lineup at the finale":* fails R4's spirit and the game's pace (a seat behind loses the open
  lineup it was promised); rejected.
- *Hiding a behind seat's provisional points:* fails R5 (the totals stop adding up); rejected (the spec's Left out).

## The gap

No surface today knows a lineup game is waiting on someone (only pools do), and the reveal's end doesn't read the strip's move: both
are the round's build.

> *Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
