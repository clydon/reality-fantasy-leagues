# Lane 2: Perception-First Design (solve), 2026-12-20

The second step, on [l2-intent.md](l2-intent.md): what's noticed first, how much is at once, and the order the eye takes on Standings,
Scores, My team's rows, the person's sheet, head to head's views and the waiver pages. Then [l2-shape.md](l2-shape.md) builds it.

## The problem

A lineup player opens the game between episodes to answer two things: how they're doing over the season against the others, and
whether their starting calls were good. Today the season is four grey bars of equal length (22 and 21 from 0), the calls' payback is a
season total and an unlabelled spark, everyone else's bench is a sheet away, and head to head speaks in records ("0–2–2", "2-0-2 VS
0-1-3"). Waivers answer "is it open" in a sentence and leave "can I replace" and "is he free" to be worked out. The person decodes
before they know.

## The layers, bottom up

**Foundation: the reading situation.** *Constraint:* a phone at arm's length on a couch, often in the dark, between episodes or during
an ad; attention in short bursts, with the show competing for it. *Violation:* the answers are spread over taps (another's bench in a
sheet) and over rows that must be compared in the head (records, bars of equal length). **R1: each tab's first view answers its own
question without a tap or a comparison held in memory: Standings the gap and the trend, Scores who scored and who sat, My team who's
earning and who's costing, Matchup who you play and whether you won, Waivers whether it's open, until when, and what you may do.**
**Citations:** Cowan (2001) for the three-to-five chunk limit; Sweller (1988) for split-attention load when information must be
integrated across places.

**L1, load.** *Constraint:* working memory holds a few chunks, and every code (W-L-T order, "pts for", a "-" for a bye) costs one to
decode. *Violation:* "0–2–2 · 5th" is three numbers whose order must be known; the W/T/L grid with "-" and a dashed rule; "Optional:
up to 1 add/drop, one of yours dropped for anyone free" packs a rule into a clause. **R2: words before codes at the first view ("0
wins, 2 losses, 2 ties", "You sit out", "Lost by 2"); a code (W, L, T in the grid, "+4") only where the words sit one glance away
(the row says it, the grid repeats it); one verb per idea (a window "closes"; claims "run").**
**Citations:** Miller (1956) for chunking; Nielsen (1994) for match between system and the real world.

**L2, first impression.** *Constraint:* the eye goes first to the largest, highest-contrast, most saturated thing and to motion; a
graph's single distinct line is read before the field. *Violation:* bars from 0 make the field look level; a spark of green blocks
reads as "good" whatever its numbers; the white face plate is the brightest thing on the head-to-head page while the result ("You lost
it") is mid-grey. **R3: the one distinct mark is yours (the white line, the white rule, your row) and it sits where the answer is
(the line's end at your total; the result in the ink beside the score); plus and minus are told apart by position as well as hue
(above and below a baseline; red never alone).**
**Citations:** Treisman & Gelade (1980) for pop-out of a single feature; Cleveland & McGill (1984) for position on a common scale read
more accurately than length or colour.

**L3, meaning.** *Constraint:* a graph is read through the reader's question, and position against a common scale answers "who's
ahead and by how much" better than length from an arbitrary 0; a minus is a loss, felt more than a gain of the same size. *Violation:*
the bars' zero baseline answers "how much has each scored", a question nobody asks; a moment's sign is guessed from its name. **R4:
the season is drawn as running totals against a shared axis (the line graph), with the gap in words beside it; a player's points split
by their sign in this game's own scoring (for, nothing, against), totals first, moments second.**
**Citations:** Cleveland & McGill (1984) for position along a common scale; Kahneman & Tversky (1979) for loss weighing more than gain.

**L4, action.** *Constraint:* a decision is made where its evidence is; a move offered away from its evidence is either skipped or
made blind. *Violation:* who to start is decided on My team, but whether a player costs points lives in another sheet; the waiver
claim is made on a page that doesn't show which players are taken. **R5: the evidence sits on the row where the decision is made
(the split and its chart on the lineup row; taken players greyed with the owner's face on the claim list); the depth is one tap from
that row (the person's sheet), and returns to it.**
**Citations:** Norman (1988) for the gulf of evaluation; Kirsh (1995) for putting information where the action happens.

## R1 to R5, together

- **R1:** each tab's first view answers its own question without a tap or a remembered comparison.
- **R2:** words before codes at first view; codes only beside their words; one verb per idea.
- **R3:** the one distinct mark is yours, placed where the answer is; plus and minus by position and hue.
- **R4:** running totals on a common axis with the gap in words; a player's points split by sign in this game's scoring.
- **R5:** the evidence on the row of the decision; the depth one tap from it, returning to it.

## What satisfies all five

- **Standings:** the race graph first (R4), yours the white line with its end at your total (R3), the gap in words in the plate (R1),
  the rows under it with their line's swatch, the bar gone (R4: no zero-based length), the cut a labelled solid line (R2). In head to
  head the same graph in wins, the record in words on each row (R2).
- **Scores:** each row's bench line in muted words under its starters, only when it scored (R1: who sat and scored without a sheet;
  silence where nothing did).
- **My team's row:** "7.5 points · Ep 5: +4 −1" (R5, R2), the spark replaced by bars above and below a hairline baseline (R3, R4).
- **The person's sheet:** the season's "+12 for · −3 against" first, then each episode's total and its three groups (R4).
- **Head to head:** the plate "5th · Riley next" (R1, R2); Matchup's result in the ink ("Riley won by 2"); Schedule a row a week in
  words; "and" for "VS" (R2).
- **Waivers:** the window on the episode timeline with "Open until Tue 8:00 PM" (R1), the owed replacement as the card's first line
  only when true (R1), the players list with owners' faces (R5).

## Today's proposals against R1 to R5

| Proposal | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| The plan's "bars stay under the graph as now" | ✓ | ✓ | ✗ two marks for one answer, the bar's length the louder | ✗ zero-based length | ✓ |
| Everyone's bench "one tap down in You and them" (piece 6) | ✗ | ✓ | ✓ | ✓ | ✗ |
| The spark kept, the split as words only | ✓ | ✓ | ✗ a minus can't show | ✗ | ✓ |
| The record as "0–2–2" with a legend in Rules | ✗ | ✗ | ✓ | ✓ | ✓ |

## The gap

No view today draws a minus. The bars-under-the-graph rule in the plan fails R3 and R4, so lane 2 removes the bar where the graph
leads and lets the swatch tie a row to its line (decisions.md records it as the user's to overturn).

> *Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
