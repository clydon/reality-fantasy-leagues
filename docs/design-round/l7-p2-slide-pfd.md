# The reveal's game slide for the team games: PFD derivation (lane 7 part 2, perception-first-design:solve)

Input: l7-p2-slide-intent.md (the words) and the before frames (.ui-atlas/stories/game-types/l7p2-before/mid-alex/beats-*.png).

## The problem

A person taps through the reveal, one game a slide, about three seconds each. On each slide they want to know what happened to them in
that game and where it left them. Today the slide answers with a place ("STILL TIED 2ND") that often isn't the game's own measure
(a race's distance, episodes won, dollars, a team's place), misses the night's news (one of yours went home in best ball; the cut),
and leaves the person who wants to know why with nothing but a face and a number while half the screen is empty.

## The layers

**L0, cognitive load.** Constraint: three to five chunks at a glance; a three-second slide gets one or two. Violation: the before slide
already spends chunks on a repeat (the tie in the big words and again in the fact) and on numbers that contradict the order (Weeks
Won's 22/21 points ranked by episodes). **R1: the slide's glance holds two chunks, the news and the standing, and nothing on the slide
contradicts or repeats them; the detail below is grouped into units (a starter's row is one chunk), never loose numbers.**
**Citations:** Cowan (2001) for the 3-5 chunk ceiling; Sweller (1988) for extraneous load from redundancy.

**L1, first impression.** Constraint: the first fixation goes to the largest, highest-contrast shape, inside 50 ms. Violation: on Best
Ball Bash the largest shape says "STILL 1ST" when the night's event was Carter going home; the first read is wrong. **R2: the big
words are the night's single most consequential fact for this person, ordered cut > went home > the match > the move in place; Live
Red only on a loss of one of yours or a cut, so the colour itself means "it cost you".** **Citations:** Lindgaard et al. (2006) for the
50 ms judgment; Itti & Koch (2001) for salience driving first fixation.

**L2, processing fluency.** Constraint: one thing said one way reads as true; two phrasings of the same event read as two events.
Violation: the bell says "Carter went home", the slide "You lost Carter"; head to head's "You lost to Riley" sits on the next slide.
**R3: the slide and the bell say the night in the same words from one source, each game in its own unit (points, episodes won,
dollars, the finish), the ladder's numbers in that unit too.** **Citations:** Reber & Schwarz (1999) for fluency as truth; Alter &
Oppenheimer (2009) for fluency generalizing to trust.

**L3, perception bias.** Constraint: people say they want every number, then look at their own name and the gap above them. The data
lover's attention is for why: which of their people did it. Violation: the before slide gives the faces' points but not the why, and
nothing about the bench or who else started the same person, so "why did I not move?" has no answer. **R4: the detail is about
the person's own decisions (their starters, their bench, who shared them), in rows they can scan in order, quieter than the glance
(smaller, muted) so it never competes for the first fixation.** **Citations:** Nisbett & Wilson (1977) for stated vs revealed
interest; Clark (2013) for attention firing on prediction error (the surprise is "why").

**L4, decision architecture.** Constraint: a reveal is passive until a move is owed; then the next move should be the easiest thing
seen. Violation: Best Ball Bash owes "replace Carter" and the slide doesn't say so; the move only appears on the last beat, among five
others. Knockouts' danger (the next cut) is invisible. **R5: where the night creates a move or a danger, the slide names it once,
concretely and with its time ("Replace Carter by Wed 8:00 PM"; the cut drawn as a line on the ladder), as a fact, not a button (the
slide's tap advances).** **Citations:** Thaler & Sunstein (2008) for the environment shaping the choice; Trope & Liberman (2010) for
concrete wording for a near action.

## R1-R5

- R1: two chunks at a glance (news, standing); no repeats or contradictions; detail grouped by row.
- R2: the big words are the most consequential fact; Live Red only for a cost.
- R3: one source for the bell and the slide; each game's own unit throughout, the ladder included.
- R4: detail about the person's own decisions, quiet, scannable rows.
- R5: a move or danger named once, concretely, with its time; the cut drawn.

## The solution

Top to bottom, in three weights:

1. **Glance (loud):** kicker; the head big (40 px display caps, Live Red for a cost); the body under it (15 px, muted, two facts at
   most). For a claim, one more line in the foreground colour (not yellow, not a button): "Replace Carter by Wed 8:00 PM".
2. **Yours (medium):** a row a starter, 40 px face, full name in 15 px semibold, the why under it in 13 px muted ("Found an idol +3"
   with against items after, "Voted out −2"), the night's points right in the number face; others who started them as 16 px faces
   just left of the points. The bench as one more row, at 55% opacity, labelled by its line ("Starting Ori would've passed Jordan").
   At most five starter rows on the slide (a sixth and more: "+2 more" is not shown; a lineup of six or more shows faces as today).
3. **Everyone (quiet):** the ladder, as today, in the game's unit; teams as team rows; Knockouts' cut as a 1 px Live Red rule under
   the last safe seat with "Cut after Ep 6" right-aligned in 11 px.

"Carter went home" stays Live Red on the slide: the slide has colour and the bell doesn't, and the colour carries R2's "it cost you"
with no extra word. The words match the bell's (R3).

## Tested against the before slide

| | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| Before | fails (tie said twice; Weeks Won's points against its order) | fails (best ball's STILL 1ST over Carter) | fails ("You lost Carter"; $ and episodes as points) | fails (no why, no bench) | fails (the claim hidden to the last beat) |
| The solution | passes | passes | passes | passes | passes |

## The gap

Ownership (who else started yours) is the one detail no view shows on the night; it explains a night where you scored and didn't
move ("they all started Eric too"). It costs 16 px faces in a row that already has room.

> *Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
