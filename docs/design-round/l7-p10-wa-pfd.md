## A lineup game's night on the watch along, the row and the door: PFD solve (lane 7, part 10)

Mode 2 derivation on Intent's spec (l7-p10-wa-intent.md) and the frames l7p10-scored/mid-alex (chip-W1, door-W1-whole) and
mid-riley (door-W4). PFD owns what's noticed first, how much is at once and the order the eye takes; Intent's structure and words
stand except where a verdict below names a perceptual reason.

**The problem.** Mid-episode a person glances from the TV to learn how their lineup is doing tonight and looks back. Today the row
puts their bench off the right edge ("BENC"), its numbers never say why, and the door spends two of three compared pairs on the same
face twice, prints "0.5 · Immunity" for a castaway who won immunity (+1) and sat out (−0.5), and cuts moment names ("Went on a j…").

**The measured budget** (watch-overview.tsx, line 865): the row is `h-[52px]` for every game, held across chips, and its content is
314 px wide at 390 (the 44 px door takes the rest). 52 px holds the kicker and one band of 28 px faces with two text lines beside
each; nothing more. Three starters at "name / +1 Immunity" measure about 3 × 105 + gaps ≈ 330 px on the frames' own night: just over.

### Foundation (L0): load
- **Constraint:** a glance between beats holds about four chunks; unattended clutter still costs memory.
- **Violation:** the row carries the fact, three faces, three numbers, a Bench label and more faces, half off screen; the door asks the
  reader to check Brady against Brady and Danny against Danny before finding the one pair that differs.
- **R1. The row is at most four chunks, all in view at 390 (the fact, your three as one group, the bench as one line), with no word
  cut and nothing scrolled; the door never shows a comparison whose two sides are the same, and shows one opened pair at a time.**
  **Citations:** Cowan (2001) for the four-chunk limit; Hassin et al. (2009) for unattended noise spending working memory.

### L1: the first fixation
- **Constraint:** the first fixation goes top-left and to the largest, highest-contrast element; what it lands on frames the rest.
- **Violation:** in the door, nothing marks the difference: the three pairs are equal weight, so the eye reads them in order and
  reaches Maggie against Sharonda last.
- **R2. The row's first fixation is the fact, then your faces, the bench last and quiet unless it scored. The door's first fixation is
  its lead (Lineup League: the ladder; Rivals: the two totals), the second the pair that differs; the fold line, ownership and the
  bench table never outweigh those.**
  **Citations:** Lindgaard et al. (2006) for judgments formed in the first glance; Leder et al. (2004) for perception preceding
  classification.

### L2: fluency
- **Constraint:** what is easy to process reads as true; a number's sign and its neighbour are read before its digits.
- **Violation:** unsigned numbers ("1", "0.5") make a loss invisible; the cell's one reason word sits beside a net it doesn't explain;
  a hyphen-minus at 13 px is nearly invisible; two read-across cells of unequal height break the line the eye follows.
- **R3. Every tonight number is signed, sign first, with the true minus (U+2212), in `type-num`; plus in the ink, 0 and minus in the
  muted ink, never red (DESIGN.md: losing points isn't leaving) and never green (a number isn't a win, and the bench isn't yours); a
  pair's two cells hold one height, their numbers meet at the seam; the row's height is held across every chip, so the chat's seam
  never moves when you change games.**
  **Citations:** Reber & Schwarz (1999) for ease read as truth; Forster, Leder & Ansorge (2013) for felt over measured fluency.

### L3: prediction
- **Constraint:** the brain predicts from proximity: a number beside a word is read as that word's worth; only a broken prediction
  draws attention.
- **Violation:** "0.5 · Immunity" predicts immunity was worth 0.5 here; "Everyone started Brady" would be read as news when it isn't.
- **R4. A number sits beside only the words it is the sum of; a mixed night looks different from a single moment at a glance;
  ownership is said only where it breaks the expectation (only you, or one or two others), never where everyone has them.**
  **Citations:** Clark (2013) for prediction error drawing attention; Wertheimer (1923) for grouping by proximity.

### L4: the decision trail
- **Constraint:** a loss frame weighs about twice a gain; a counterfactual loss that isn't true is a false signal.
- **Violation:** the catalog's "Riley left 6" says points were lost that starting Ori could not have kept (he'd bench someone else).
- **R5. The glance compresses, one tap explains: the row says what happened, the door's opened pair says why, the castaway's card a
  link inside it; the bench is said as a fact, never as points lost, and a game already over isn't reopened as regret.**
  **Citations:** Kahneman & Tversky (1979) for loss weighting; Hertwig & Erev (2009) for experience over description.

### The row (C), its hierarchy
1. **The fact** (the kicker, as Intent words it), top-left: the first fixation.
2. **Your starters,** a face each in the cast's order (stable all night): line 1 the first name, line 2 the signed number then one
   reason word ("+1 Immunity"), the cell sized to its content. Zero: "0" muted, no word. **A mixed night: "+1 −0.5"** (each sign's
   part, the bigger first, no word; N2 below). When the three don't fit 314 px whole, the word goes from the face with the fewest
   points first, then the next; the signed number never goes.
3. **Your bench,** one line under the faces at the kicker's left edge, in the small line's muted ink; a bench castaway's number in
   the ink (never green), so the line is furniture on a quiet night and noticed only when the bench scored.
4. **The height:** the line needs about 16 px: the row goes from 52 to about 68 px **for every game** (held; the third line empty where
   a game has none), so a chip change never moves the chat's seam (R3). Impeccable sets the exact figure. This is the cost of N1.

### The door (E), its hierarchy
- **Lineup League:** (1) the ladder, the first fixation and the anchor that says who "Jordan" is; (2) the two heads' totals, the gap;
  (3) the pairs that differ, the second fixation; (4) "On both lineups", one muted line spanning both columns between the heads and
  the pairs (it belongs to both: common region), 20 px faces with names and signed points; (5) the bench table.
- **Rivals:** (1) the two totals as the card's lead numbers (`text-num-lead`), (2) the differing pair, (3) the fold, (4) the bench,
  (5) the ladder by record.
- **Folding "On both lineups" works** perceptually: identical pairs cost a check each and say nothing (R1); one line keeps them
  countable so the heads' totals still reconcile (shared points + the pair = the total). It must stay one line, quieter than a pair
  cell, never a panel.
- **The pairs:** numbers at the inner edges (they meet across the seam, so the comparison is one fixation); the number in the cell is
  the net, away from the words, so "+0.5" beside "Immunity, sat out" in the door is safe (Intent's N2 holds there: the door cell has
  the width). Pair the differing castaways by points, bigger with bigger, ties in the cast's order (a fair read-across; W1 has no
  slots to pair by).
- **The opened pair:** sign-first number column, right-aligned so the decimals line up; runs (for, nothing, against) split by a gap
  alone; 0 and minus muted; a whole moment name may wrap, never cut; both columns open as one region; the foot lines
  ("Only you started Maggie" / "Also started by Riley") aligned across, then each card's link.
- **Ownership at rest:** not on the cell (PFD's own question, given by the main session). A third line on one cell breaks the pair's
  one height (R3), and "only yours" is news against the couch, which the opened pair's foot says beside the other side's. At rest
  ownership is never noticed; opened, it's the last line read: noticed only when you went looking for why.
- **The bench table:** the totals column at the right is the scan target (ladder-like, right-aligned `type-num`); a seat whose bench
  scored nothing in the muted ink, so the eye lands on the benches that did.
- **The finale night:** the door is mid-season's (agree). **A game over:** the final ladder, then "On the bench this season" (agree).

### Intent's named choices
- **N1 (bench on the row): agree, with its cost named.** A line under the faces reads in rank order, as words, quiet until it scores;
  the end cell ("Bench +2.5") would take the width the reason words need. But it fits only if the held row grows for every game, 52 to
  about 68 px. If the user won't spend those 16 px of the chat, the other side holds: the end cell, and the reason words go to the door.
- **N2 (a mixed night): differ on the row, agree in the door.** "+0.5 Immunity, sat out" is about 150 px against a cell's 70 to 90: it
  can't fit at 390. The net alone hides the minus (today's bug). "+1 −0.5" fits (about 45 px), shows two signs before a word is read,
  and looks unlike a single moment (R4). In the door, the net and both words (the cell has the width).
- **N3 (ownership on the row): agree,** not on the row: it means something only against a rival, and the row has no rival in view.
- **N4 (the over game's row): differ.** Part 5's end line alone. A season's bench total on the row has no anchor (21.5 against what?)
  and reopens a closed game as regret (R5); the door's "On the bench this season" gives every seat's as the anchor.
- **N5 (a tap on a compared cell): agree.** The why is the most-wanted next level from a number; the card stays a link inside. The
  tap target is the whole pair, and the pair at rest keeps its panel's button look so the tap is guessable.
- **N6 (the bench's verb): agree.** "Left 6" is a false loss frame, weighed double (R5); "on your bench" is true.

### The gap
No current form meets R1 and R3 together: the 52 px row can't hold reasons and the bench in view. The non-obvious part is that the
fix is the row's held height for all games (one cross-game change), not anything in the lineup row itself.
