# Round e3x: first-view requirements (Perception-First Design, Mode 2)

PFD's step of docs/DESIGN-PROCESS.md on e3x-spec.md. Two screens at 390 × 844: Start a game's setup for a one-game sports draft, and the
game page for one game after the final.

## The problem

A fan wants tonight's game to be the game the couch said out loud ("Patriots only, a receiver and a back, most touchdowns"). Today the
setup opens on a season's machinery (a team-size stepper, three ways to score each week, eight stat steppers) and the three things the
fan actually said are a line that can't be changed, a choice that doesn't exist, and forty steppers. After the game, the page answers
"who won?" with a season's grid and a promise of a Game 2.

## Bottom-up

**Foundation (attention and the five-second read).** Constraint: in the first seconds the eye takes the largest, highest-contrast
thing and the first line of text; anything below the fold is read only by those already committed. Violation: the first view is the
team stepper and "Who scores each week", and the fan's three choices are not in it (Pick from is a grey sentence; What scores is below
the fold). **R1: the three choices the fan says (who from, which positions, what scores) are all in the first view, as controls, in
the order people say them.**
Citations: Treisman & Gelade (1980) for pre-attentive salience of the largest high-contrast element; Nielsen (2006) for F-pattern
reading of the first lines only.

**L1 (load).** Constraint: working memory holds about four chunks; each control shown at once costs one. Violation: 8 steppers + 3
presets + 4 rows + "Make it…" + More rules in one scroll. **R2: each choice shows only its preset answer and its alternatives (a
segment of at most four); detail (the position steppers, the stat list) opens only when its own option is chosen.**
Citations: Cowan (2001) for the ~4-chunk limit; Sweller (1988) for extraneous load from controls not in use.

**L2 (fluency and meaning).** Constraint: words read fastest when they're the user's own; jargon and codes stop the read. Violation:
"Half PPR", "PA0", "castaway", "all season", "each week" for one game. **R3: every label is the couch's word for it ("Both teams",
"Patriots", "Touchdowns", "Yards"), the game's length is never a season's, and stat codes never appear.**
Citations: Reber, Schwarz & Winkielman (2004) for processing fluency and liking; Alter & Oppenheimer (2009) for disfluency slowing
judgement.

**L3 (trust and the decision).** Constraint: people commit when they can preview the outcome; a default is read as the recommended
answer. Violation: the summary sentence says "Everyone drafts 3, all season. Game 1 to the last game." **R4: one sentence above Start
restates the game the choices made ("2 each, Patriots only: a receiver and a running back. Most touchdowns wins."), and each preset
is the likeliest answer, so a fan who changes nothing makes a sensible game.**
Citations: Johnson & Goldstein (2003) for defaults as implied recommendations; Norman (1988) for visibility of system state before
commitment.

**L4 (identity and the social payoff).** Constraint: a casual game's reward is the couch's moment (who won, who you beat); status reads
fastest as a name and a place. Violation: after the final, "2nd of 4 · 28.6 behind" and "Waiting for Game 2"; the winner's name is
missing at the seat that has seen it. **R5: after the final (as far as you've seen it), the first view names the winner and your
place, then the standings with everyone's three players; nothing promises another game.**
Citations: Festinger (1954) for social comparison as the point of a scored game; Kahneman et al. (1993) for the peak-end rule (the
final is what's remembered).

## R1 to R5 (all required)

R1 the three choices in the first view, in saying order · R2 one segment each, detail only on its own option · R3 the couch's words,
never a season's or a code · R4 the sentence restates the game, presets are the likeliest · R5 the final names the winner and your
place first, no next game.

## What satisfies all five

**Start a game, first view (the eye's order):** the title and the game ("Game-night draft · Bills at Patriots, Sun 1:00 PM") → **Pick
from** (Both teams · Patriots · Bills, with the count) → the team as faces with **On a team** → **Positions** (Any that score · Set them)
→ **What scores** (Fantasy points · Touchdowns · Yards · Your own) → the sentence and Start (pinned). Below the fold: the stat list
(only under Fantasy points or Your own), How you get them, Pace, Make it…, More rules. Not in the first view: Who scores (one game where
everyone counts: said in the sentence), How long, Lineups lock.

**The game page after the final, first view:** "Final" → "**Drive-by won** · you 2nd, 35.6 to 64.2" (or "You won", as far as you've
seen it; a seat behind sees "Show the result" and nothing of it) → **Standings**: four rows, each the person, their three faces and their
points, yours marked → your team's players each with their points. Not in it: a season grid, a week column, a next-game strip.

## Testing the spec's proposals

The spec's three segments meet R1 and R2 if they sit above the stat list (today the stat list leads the scroll). Its "Any that score"
meets R3 only if the word is said ("Any position" would draft a linebacker). The sentence (R4) needs the stat choice's own ending
("Most touchdowns wins", "Most yards wins", "Most points wins"). R5 is met by the hero and Standings verdicts; the strip's repaint must
drop the strip entirely after the final, not only change its words.

## The gap

Nothing in today's sheet meets R1 (two of the three choices don't exist); the build adds them. Live points during the game (the hero's
"On now") aren't covered by any proposal: open, as the spec says.

> *Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
