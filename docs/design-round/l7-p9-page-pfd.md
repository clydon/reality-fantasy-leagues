## Your answers: Perception-First Design, Mode 2 derivation (lane 7, part 9)

`perception-first-design:solve` on the structure in l7-p9-page-intent.md. Frames: .ui-atlas/stories/game-types/l7p9-before/.

### The problem

Someone who played a question game (a Prediction sheet, Weekly Calls, a Betting pool, Season predictions) opens its page mid-season
or once it's over and wants to know how good their calls were and what they paid. The page shows who won and one episode at a time;
the season of their own answers has no picture, so the question takes thirteen taps and arithmetic.

### Foundation: attention and the first view

- **Constraint:** the section sits below the ladder and the season grid; it's reached by scrolling, and gets a glance before a read.
- **Violation (today):** nothing to glance at: the answers live one episode per tab step; Long Game's is a paragraph.
- **R1: the section's head says the whole verdict in one line in the game's own unit** ("31 of 48 right · 36 points"; a bank "Bank
  1,952 from 500 · 34 of 52 bets won"), set as the section's one strong line, before any row.
- **Citations:** Treisman & Gelade (1980) for pre-attentive pop-out of one strong element; Nielsen (2006) for F-pattern scanning that
  stops at the first line of a block.

### L1: perception (marks at 20 px)

- **Constraint:** a strip of thirteen marks is read as a texture (mostly good, mostly bad) before any single mark; marks must differ
  by more than one channel to survive a dark ground and small size.
- **Violation risk:** a cross and an empty cell, both grey, read alike; a ring ("didn't happen") and an empty cell too.
- **R2: right is a filled green cell with a tick; wrong a filled muted cell with a cross; no answer an outlined empty cell; void a
  dashless ring inside an outline; waiting a dot.** Fill carries the texture (right vs everything else), the glyph names it, so the
  strip reads at a squint and each mark at a look. Colour is never the only channel.
- **Citations:** Ware (2012) for redundant coding across luminance and shape; Healey & Enns (2012) for texture segmentation by fill.

### L2: cognition (load per row)

- **Constraint:** each row is a question plus a count plus points plus a strip plus maybe a payoff line: five things; working memory
  holds about four chunks.
- **Violation risk:** a payoff line on every row, and the couch's split open, double the section.
- **R3: a row is two chunks at a glance (the question with its count; the strip) and its points right-aligned as the row's number;
  the payoff line appears only on a question with a rule and is one sentence in the detail size; the couch's split is one tap down.**
  Count leads (the grandma's "how often was I right"); points sit where every number on the page sits (right). A bank row's number is
  its net (what changed the bank), so its count says "won 9 of 13".
- **Citations:** Cowan (2001) for about four chunks; Sweller (1988) for extraneous load from information not needed for the task.

### L3: meaning and memory

- **Constraint:** a payoff rule is understood by what it did to you, not by its name ("only one right scores" is a rule; "alone 2
  times" is a memory of two nights).
- **Violation:** today the rule is said only per night ("It didn't happen · no points"), never as what it did across the season.
- **R4: each payoff line names what happened to you in nights, with the points it paid or didn't** ("You were the only one right 2
  times (+6) · right with others 3 times, which paid nothing"); the boot order shows each exit as the real person's face with your
  call beside it, so memory of the season (who went when) anchors each mark.
- **Citations:** Paivio (1986) for dual coding (faces with names recalled better than names); Tulving (1972) for episodic cues.

### L4: motivation and action

- **Constraint:** a look back is satisfying when it shows where you were good; a data lover wants comparison, a grandma wants not to
  feel graded publicly.
- **R5: rows ordered by what they earned you (your best kind of call first); the couch's comparison is opt-in (tap the row), with you
  in it; a cell opens that night's Answers, so curiosity has one obvious next step.** Nothing scolds (no red; a cross is muted).
- **Citations:** Deci & Ryan (2000) for competence feedback; Festinger (1954) for social comparison sought, not imposed.

### R1 to R5

1. One verdict line in the game's unit, the section's strongest line.
2. Marks coded by fill plus glyph; right filled green, wrong filled muted, none outlined, void ringed, waiting a dot.
3. Two chunks a row at a glance; points right; payoff only where a rule is; the couch one tap down.
4. Payoff said as what it did to you, in nights and points; the order as faces in slots.
5. Best rows first; comparison opt-in; a cell opens its night; nothing red.

### The solution that meets all five

A card "Your answers" under the season grid: the verdict line (R1); a row per question asked each episode, ordered by points (R5):
the question bold with "9 of 13 right" in the detail size beside or under it, its points right in the numerals' face (R3); under it a
strip of cells 20 px square with 3 px gaps (thirteen fit in 299 px), coded per R2, Ep numbers under the first and last; the payoff
sentence under the strip only where a rule applies (R4); a chevron on the row opens the couch's counts in place, best first, you
among them (R5). Season questions follow as today's words, except an order question: its slots in exit order, a face each (the exit),
your call's face small on its corner, the R2 mark under it, wrapping to rows of seven (R4). A watcher sees none.

### Existing proposals tested

- Intent's "count and points": passes R3 when the count leads and points sit right.
- Intent's "first and last episode numbered": passes; every number on each cell would break R3's load.
- Today's paragraph for the boot order: fails R1, R2 and R4.

### The gap

Nothing on the page shows a payoff's season effect (R4) or your answers as a season (R1): both are new reads, from the answers read
of each episode (and the calls read for Weekly Calls).

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
