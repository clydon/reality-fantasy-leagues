# Lane 3: Perception-First Design (solve), 2026-12-20

The second step for lane 3, part 1 (W3 Outlast), after [l3-intent.md](l3-intent.md), before [l3-shape.md](l3-shape.md). Mode 2,
the derivation: each layer's constraint, the violation in today's frames, the requirement. Rule Zero kept: no solution before R5.

## The problem

An Outlast player made every decision at the draft and now only watches. They come back to learn whether their faces are still in,
where that leaves them, and whether they drafted well; at the finale, to make one call. What stops them: the numbers disagree
(+6 on Scores, 2 on the grid, a row summing to 10 beside its 21), the rule is said four ways, the draft is gone once it ends, and the
watch along shows a traded-away face and season totals as tonight's points.

## The layers

**Foundation (attention is scarce; the eye goes to contrast, faces and motion first).** Today the first thing seen on Standings is a
grey photo strip ("Carter WENT HOME" in red), not the race; on the watch along's row the brightest marks are "+6" numerals.
- **R1. The first fixation is the player's own state:** their faces lit or dimmed, and one place in words. The brightest element
  on any view is yours (the white rule), never another's exit or a total dressed as a delta.
- **Citations:** Itti & Koch (2001) for salience driving the first fixation; Cerf, Harel, Einhäuser & Koch (2008) for faces capturing
  gaze before text.

**L1, perception (pre-attentive grouping: position, similarity, common region).** The board is a grid of 12 faces: without strong
columns, faces group by row (a round) as easily as by person; dimming is the one channel for "out", and today red text also means it.
- **R2. A column is a person, held by common region** (each column under its owner's face and name, one lifted panel for yours), and
  out is one channel only (the face greyed to 40% with "Out Ep 5" in muted text), never red, never folded.
- **Citations:** Palmer (1992) for common region beating proximity; Treisman & Gelade (1980) for one feature popping out where a
  conjunction does not.

**L2, cognition (working memory holds about four chunks; a number must be read once).** Four phrasings of one rule, and two numbers
for one episode, force the reader to hold and reconcile them: a load with no payoff, and a trust leak.
- **R3. One rule sentence and one number per fact, everywhere:** "+2 each time someone goes home" wherever the count shows; an
  episode's change is one value on every view; a grid's row sums to its total (the leftovers a named column).
- **Citations:** Cowan (2001) for four chunks; Sweller (1988) for extraneous load from split or redundant sources.

**L3, meaning (fluency is read as truth; a mismatch is read as error).** A "+6" beside a face reads as earned tonight; "Dropped" and
"Out" mean different things to the player (one is their choice). "Who drafted best" is the season's story only if it's said.
- **R4. Every mark says what it means in its own words:** "6 points" (a season), "+1" only for a live step, "Out Ep 5" for an exit,
  "Dropped Ep 1" for a trade; the board's head line says the verdict ("Riley drafted best · 18 points from their picks").
- **Citations:** Reber, Schwarz & Winkielman (2004) for fluency as a truth cue; Alter & Oppenheimer (2009) for disfluency as doubt.

**L4, decision (one move, framed by its stakes and deadline, then out of the way).** The finale call is the season's only decision
after the draft; hidden, it's missed; nagging all season, it's noise (the user dropped the early version for that).
- **R5. The call appears only when due, as the view's one yellow move with its lock time,** and once made shrinks to a mark ("Your
  winner: Jenna · still in"); its result is said once, after your reveal.
- **Citations:** Hick (1952) for decision time with options; Thaler & Sunstein (2008) for the default and the single salient choice.

## R1 to R5

1. Yours first: your faces and one place in words are the brightest thing.
2. A column a person by common region; out is grey, never red, never folded.
3. One rule sentence, one number a fact, rows that sum.
4. Each mark in its own words (points, +1, Out, Dropped, the verdict).
5. The call only when due, the one yellow, then a mark.

## The solution (satisfies all five)

- **Standings:** the race first (yours the white line, R1), then the rows ("2 still in · +2 each time someone goes home", R3), the
  grid with a "Bets" column so each row sums (R3), then **the draft board**: four columns under four faces, yours lifted (R2), rounds
  down the left as "1st", "2nd", "3rd" in muted label type, each cell a 44 px face with "6 points" or "Out Ep 5" (R4), the column's
  sum at its foot, and one head line naming who drafted best (R4). The best pick carries a quiet "Best pick" label under its name,
  not a coloured ring (one accent a screen).
- **The watch along's row:** your held faces, out ones grey with "Out Ep 5", the still-in count "2 of 3" (R1, R2, R4); no totals.
- **The finale:** Tonight, the strip, Home, the Games row and the bell carry "Who wins? · locks Wed 8:00 PM" as the one yellow (R5);
  once set, the finale card's line "Your winner: Jenna · still in"; at the end "You called it · +3" in the end card's words.

## Existing proposals tested

- **Intent's board on Standings:** passes R1 (under the race and rows, never above yours), R2 (columns), R4 (the verdict line).
- **A fifth tab:** fails R1 at 390 (the strip scrolls and hides a tab).
- **Today's "+2 each vote they outlast":** fails R3 (one of four phrasings) and R4 ("vote" is one show's exit).

## The gap

No view today says "who drafted best", and no number links an episode's change across Scores, the grid and the plate: both are
build work (an episode's step from the engine's line, not each view's own sum).

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
