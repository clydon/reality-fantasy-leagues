## The finished lineup game's page: PFD Mode 2 (lane 7, part 7 (2))

`perception-first-design:solve` on the structure in l7-p7-page-intent.md, at 390 in Prime Time's dark ground.

### The problem

Once a lineup game ends, a player wants to know how their season went and why: who carried them, who they wasted, what it cost.
The page shows who won and everyone's totals, but the person's own team, the unit of every decision they made all season, is gone,
and the one regret the game has (points left on the bench) is hidden at the end.

### Foundation: what the eye meets first

**Constraint.** The first view at the end is the end card (who won, your finish) and the tabs; everything under them is reached by a
scroll. Attention at a scroll's landing goes to the first strong shape (a heading, a face, a big number).
**Violation.** Under the ladder the next strong shape is the season grid: 24 numbers in a block, nobody's in particular.
**R1.** Under the ladder, the next thing the eye lands on is about *you*: a heading in the page's label voice and your castaways'
faces, before any all-couch grid.
**Citations:** Itti & Koch (2001) for salience driving the first fixation; Nielsen (2006) for the F-pattern landing on headings and
left-edge anchors.

### L1: perception (can it be read)

**Constraint.** Faces are recognised pre-attentively; numbers are read serially. A column of numbers is comparable only when aligned
on one edge and in one unit.
**Violation.** Today the only per-castaway numbers at the end are the Castaways tab's (season points for everyone, not points for
you), and that tab opens on one row.
**R2.** One aligned right column, one unit ("points while you started them", said once in the heading), faces at the left edge, out
castaways dimmed but present; the Castaways tab opens on everyone.
**Citations:** Treisman & Gelade (1980) for faces and colour pop-out against serial number reading; Cleveland & McGill (1984) for
position on a common scale as the most accurate comparison.

### L2: cognition (load)

**Constraint.** Working memory holds about four chunks; each row must be one chunk: who, how much, why.
**Violation.** A row that says starts, season points, bench points, holders and reasons is five facts; "Started 9 of 13" plus
"Immunity ×3" plus three holder faces plus a number is already at the limit.
**R3.** A row carries at most three things beside the face: one line of play ("Started 9 of 13"), the one reason that scored most,
the number. Who else had them is said only when it differs from the couch's norm (only you, or one or two others), never as a face
per holder on every row.
**Citations:** Cowan (2001) for the four-chunk limit; Sweller (1988) for extraneous load from redundant elements.

### L3: meaning (does it answer the question)

**Constraint.** "Why" is answered by an event in the show's words, not by a stat label; regret is felt as "could have had".
**Violation.** "Carried · Ori scored 25 of Jordan's 62" answers why for the winner only; the bench section disappears at the end; the
waivers page at the end says "Nothing to do this week", a false present tense.
**R4.** Each castaway's reason is the show's event ("Immunity ×3", "Voted out"); the bench says "Could have had 6 points more"; a
finished game's waivers speak in the past and name the moves that happened.
**Citations:** Kahneman & Tversky (1982) for counterfactual regret ("could have") being the felt cost of a decision; Grice (1975) for
the maxim of quality (never a false "this week").

### L4: action and memory (what they do next)

**Constraint.** At the end nothing is due; the actions are look deeper (a castaway's episodes) and play again. A row that looks
tappable must open something.
**Violation.** None of today's end rows open your castaways' episodes.
**R5.** Every Your team row opens that castaway's sheet at this game's split (For, No points, Against), with a chevron as the ladder
rows have; no new yellow (nothing is due); Play again stays the one action at the foot.
**Citations:** Norman (1988) for affordances matching what a control does; Hick (1952) for one action, not several, at the end.

### R1 to R5

R1 your section next under the ladder · R2 one unit, aligned, faces left, Everyone by default · R3 three things a row, holders only
when unusual · R4 the show's words, "could have", the past tense · R5 every row opens its sheet, no new yellow.

### The solution

A "Your team" section directly under the ladder: a label heading with its aside ("points while you started them"), then a row a
castaway in points-for-you order. Row: 36 px face (dimmed with "Out Ep 9" when gone), whole first name bold, the muted line "Started
9 of 13 · Immunity ×3", and where it's unusual a second muted fragment "Only you" or "Also Jordan's"; the number right-aligned in the
ladder's numeral; a chevron. Benched-all-season rows last, the number muted 0 with "On your bench all season". Then Left on the bench,
as mid-season. Castaways opens on Everyone once over. Waivers once over: "Over · no more moves" and the season's moves in the past
tense.

### Testing the proposals in the intent doc

- Your team: R1-R5 met if holders are said only when unusual (the intent allowed "Also Jordan and Sam's" with faces: drop the faces,
  words only, per R3).
- Keeping the bench at the end: meets R4 ("Could have had").
- Waivers' "Over": meets R4; its list meets R5 only if each row opens the castaway (MovesList's doors already do).
- Head to head's "a tie is half a win": meets R2 (the unit said once).

### The gap

No existing piece of the page says points *for you* per castaway; the table's weeks carry it (started with points and why), so it's a
new read on the page, not a new engine read.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
