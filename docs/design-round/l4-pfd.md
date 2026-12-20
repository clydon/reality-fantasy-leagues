# Lane 4: Perception-First Design (solve), 2026-12-20

The second step for lane 4 (pools and survival: W2 Pool Party, W7 Nine Lives, W6 Pick Two, W16 Together), after
[l4-intent.md](l4-intent.md), before [l4-shape.md](l4-shape.md). Mode 2, the derivation: each layer's constraint, the violation in
today's frames (.ui-atlas/stories/game-types/l4-before/mid-alex/), the requirement. Rule Zero kept: no solution before the last layer.

## The problem

A pool player comes back for two things: to make this week's pick before Wed 8:00 PM, and to see whether they're still alive and how
long their run is. What stops them: the move reads as done ("Your pick · locks Wed 8:00 PM" on three rows alike), the watch along's
row ends at "No pick this episode" with no way to pick, the lives game leads with a streak and "9 pts", the rules are explained in
paragraphs where a picture would do, and two views disagree on whether Sam's pick is sealed.

## The layers

**Foundation (attention is scarce; faces, contrast and motion take the first fixation).** Today the brightest things are not
yours: on Nine Lives' My pick, a green-ringed empty dashed slot and a grey disabled button; on the door, two "?" tiles and "NO PICK" in
the broadcast caps; on Standings, red crosses on other people's picks.
- **R1. The first fixation on any view is your own state, as a face or a heart:** your pick's face (or, while due, the move's one
  yellow), and your hearts or your run. Other people's losses never outshine yours; an empty slot is quiet, never ringed.
- **Citations:** Cerf, Harel, Einhäuser & Koch (2008) for faces capturing gaze before text; Itti & Koch (2001) for salience deciding
  the first fixation.

**L1, perception (pre-attentive counts and continuity).** Three hearts are counted at a glance; "3 lives" in numerals has to be
read. A run of filled cells reads as one unbroken object, a gap as a break, without reading a number. Today's grids carry state as
four glyphs (tick, cross, shield, arrow) plus a three-line legend: a conjunction search for each cell.
- **R2. A count of 4 or fewer is drawn, not written:** hearts on the chip, the plate, the ladder and the reveal (above 4, "5 lives" in
  words). A run is a row of filled cells with the break a gap; lives are a row of steps. Each state has one channel: filled or empty
  for a heart, filled or gap for a night, dimmed for used or out. No glyphs, no legend; an event is a word at its cell.
- **Citations:** Trick & Pylyshyn (1994) for subitizing up to about four; Wertheimer (1923) for good continuation grouping a run;
  Treisman & Gelade (1980) for one feature popping out where a conjunction does not.

**L2, cognition (about four chunks; read once).** Nine Lives' My pick puts about 95 words before the first face (four rule lines, a
42-word paragraph, a sort's name); Pool Standings' first view was 87 words against a 70 budget (BACKLOG 575.4); hearts appear three
times on one page; Pick Two's Castaways says 0.0 where My picks says 0.9.
- **R3. A load budget a view, one number a fact:** G 6 words and one number; C one lead line, one face row, one mark (14 words); E 40
  words of prose; a tab's first view 70 words, My pick 25 above the faces. A fact appears once a page (hearts on the plate, not again
  in My pick's head) and is the same number on every view.
- **Citations:** Cowan (2001) for four chunks; Sweller (1988) for redundant sources as extraneous load.

**L3, meaning (fluency reads as truth; a mismatch reads as error).** "Your pick" reads as done when it's due. "9 in a row" after five
episodes reads as a bug. "×2 EP 1", "0×", "PTS", "DUE", "SET" and a "?" tile are codes. Sam's pick shown on the door and "sealed" on
Picks makes both untrustworthy.
- **R4. Each state has its own words, and one truth across views:** due "Pick who stays · locks Wed 8:00 PM", set "Danny · your
  pick", decided "Ori stayed" or "Carter went home · you lost a life"; "9 right picks in a row"; "Ep 1 and the finale count double";
  sealed is one flag read by every view.
- **Citations:** Reber, Schwarz & Winkielman (2004) for fluency as a truth cue; Alter & Oppenheimer (2009) for disfluency as doubt.

**L4, decision (one move, its stakes, its deadline; social proof sways).** The pick is the season's recurring decision; three pools
share one lock. Seeing others' picks before the lock herds the choice. A lost life is felt as a loss; an extra offered when it can't
help is noise, offered when it can it's relief. The reveal is the peak a week remembers.
- **R5. The move is one tap from every view, with its stakes and lock:** the one yellow on the soonest lock, other due pools the dot;
  the outcome before the tap ("both must stay, or you lose a life"); Undo after. Others' picks sealed until the lock where the game
  says. An extra appears only when it can save you. The reveal gives one event a slide, with the change moving (a heart emptying,
  the run lengthening).
- **R6. The reveal and the push never spoil:** before your reveal, "Episode 6 results are ready · 3 games"; a game's line after it.
- **Citations:** Cialdini (1984) for social proof; Kahneman & Tversky (1979) for loss aversion; Fredrickson & Kahneman (1993) for
  the peak-end rule; Abrams & Christ (2003) for motion onset capturing attention.

## R1 to R6

1. Yours first: your pick's face or the move, then your hearts or run.
2. Counts of four or fewer drawn; a run a row of cells, lives a row of steps; one channel a state; no glyphs or legend.
3. The load budget: G 6 words, C 14, E 40, a first view 70, My pick 25 above the faces; one number a fact.
4. Each state in its own words; one sealed flag; no codes.
5. One tap to the move, its stakes before, Undo after, sealed until the lock, extras only when they help, one event a slide.
6. Nothing spoils before your reveal.

## The load budget, by view (first view at 390)

| View | Noticed first | Then | Budget |
|---|---|---|---|
| Plate (page) | your hearts (W7, W16) or the run's number | place in words, gap | 6 words |
| My pick | the yellow-dotted head and the first row of faces | used dimmed, the cycle line | 25 words above faces |
| Standings | your row (white rule) and its hearts or run | the run chart or lives rows | 70 words |
| Picks, next episode | the faces of who's picked | "Picks show at the lock" | 30 words |
| Tonight's card | your pick's face or the move | the lead line | 14 words |
| WA chip | your place or hearts | nothing else | 1 word + 1 number |
| WA row | the move or your pick's face | the lead line | 14 words |
| WA door | everyone's pick faces tonight | the compact run or hearts | 40 words |
| Games row, Home | the move in yellow, else the lead | the chip's place | 6 words + time |
| Bell, push | the game's name | the change | 10 words |
| Reveal slide | your pick's face, its result | the heart or run moving | 12 words |

## The solution (satisfies all six)

- **The move everywhere (R1, R4, R5):** "Pick who stays · locks Wed 8:00 PM" as the soonest due game's one yellow; the watch along's row
  carries it with your empty slot quiet; a tap opens My pick at that game. Set, your pick's face leads: "Danny · your pick".
- **Nine Lives' plate (R1 to R3):** three hearts, then "Tied 1st with Sam · 1 life ahead of Riley"; no streak, no points.
- **Nine Lives' My pick (R3, R5):** the head ("Pick who stays and a second · locks Wed 8:00 PM"), two slots "Your pick" and "Also
  stays" in plain panels, the faces; after both, "Jenna and Ori · both must stay, or you lose a life". The extras one line at the foot.
- **Standings (R2):** W2 the ladder then the run chart; W7 the ladder with hearts then the lives rows, a row a person, an episode a step,
  "Lost one", "Mulligan", "Back in" at their cells.
- **The door (R2, R4):** a row a person: face, tonight's pick face (or "Picked" sealed), the run's cells or hearts; no "?".
- **The reveal (R5, R6):** your pick's face large, "Ori stayed", the run's new cell filling; W7 a heart emptying, "you lost a life ·
  2 left"; W16 the couch's hearts.

## Existing proposals tested

- **Intent's lives timeline as stepped lines on one chart:** fails R2. Four people on 0 to 3 integer lives overlap (alex and Sam are
  identical at 3 all season), so lines hide each other. PFD wins on legibility (its question): a row a person, the run chart's twin.
- **Intent's "extras only when they can save you":** passes R3 and R5.
- **Intent's W7 "9 right picks in a row":** passes R4 on Standings; PFD adds it never leads a W7 glance view (lives rank it).
- **Today's face grid with glyphs and a legend:** fails R2 and R3; it moves to Picks as "Every pick", names whole, words not glyphs.
- **Hearts as "3 lives" on the chip:** fails R2.

## Disagreements and named choices

- **Settled by the rules:** the lives timeline's form (PFD: rows, not overlapping lines; Intent's place for it, Standings under the
  ladder, stands).
- **Named choice A (the user's): three pools due at one lock.** PFD would chunk them as one move ("3 picks · locks Wed 8:00 PM")
  opening a sheet of the three pickers in turn (one decision of three parts, one yellow); Intent keeps each game's own move and the
  strip's "Pool Party: pick who stays · 2 more" (lane 3's A32 form). Both pass R5; the user picks.
- **Named choice B (the user's): W7's run counted by nights.** An engine change (the second pick would stop adding to the run) would
  make "5 in a row" true; without it, the words carry it. Intent and PFD both keep the words for now.

## The gap

No view today draws a run or a lives history, no view says what a night cost (a life, a mulligan, a buyback), the watch along has no
pick to make, and co-op shows nobody's answers: build work. Two reads: co-op's nights need everyone's answer and the save; the used
faces need cutting at the game's own first episode.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
