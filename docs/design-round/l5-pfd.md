# Lane 5: Perception-First Design (solve), 2026-12-20

The second step for lane 5 (predictions, bets and party: W8 Called It, W9 Long Game, W10 Weekly Calls, W11 Bingo Night, W12 Bank
Night, W13 Sure Thing), after [l5-intent.md](l5-intent.md), before l5-shape.md. Mode 2, the derivation: each layer's constraint, the
violation in today's frames (.ui-atlas/stories/game-types/l5-before/mid-alex/), the requirement. Rule Zero kept: no solution before the
last layer. PFD owns what is noticed first and the load; structure stays Intent's (B1 to B41).

## The problem

A guessing-game player comes back to say this week's answer (and what it's worth) before Thu 8:00 PM, to see whether they were right,
and to see where they stand; during the episode, to tick a card and watch calls land. What stops them: every page opens on someone
else's things (cast faces with "0×", a giant "100", a bar table at 0), last episode's verdict is a footer or missing, a tick means
"answered" on one tab and "right" on the next, a rule is unsaid until it costs you, and a race nobody has started reads "1st".

## The layers

**Foundation (attention is scarce; faces, contrast and size take the first fixation).** page-W8.png's first fixation is a 3 by 3 of
cast photos, none your answer; page-W13.png's thirteen photos in caps; page-W12.png's "100" at display size, a budget, not a result;
door-W8.png and door-W11.png a bar table of other people (four zeros on Bingo); under every chip, the same cast strip whatever the game.
Your own answer, the thing you came to check, is never the most salient object on any view.
- **P1. The first fixation on any view is your own guess and its fate:** your answer's face (or word) wearing its mark once settled,
  or, while due, the move's one yellow. The cast grid appears only inside a picker you opened; display-size numerals are for your
  score (the bank, a place), never a budget or a zero.
- **Citations:** Cerf, Harel, Einhäuser & Koch (2008) for faces capturing gaze before text; Itti & Koch (2001) for salience deciding
  the first fixation.

**L1, perception (one feature pops out; a feature everyone shares carries nothing).** Right and wrong is the one fact these games turn
on, so it must be one pre-attentive feature. Today ✓ is "In" on Standings (tabs-W8-standings.png, with "○", "–", a boxed "+4" in a
legend) and "right" on Answers; Sure Thing marks all four rankings "Right ✓" (tabs-W13-answers.png): a uniform mark pops nothing out,
while what varies (Carter 1st, 2nd, 3rd, 9th) is buried in 13-name chains. Glanceable counts are written ("3 of 4", "0 of 18"); the
bingo card, a 3 by 3 the eye reads as lines by itself, is drawn nowhere (page-W11.png).
- **P2. Right and wrong is one channel, used for nothing else:** a filled ✓ for right, ✗ for wrong, "No points" in plain grey for a
  void; answered is your face filled in its row, never a tick. Where everyone shares a mark, drop it and show what varies: a ranking
  is a row a person with the boot's place as a dot on one 1-to-13 scale.
- **P3. Draw what's countable or spatial:** a sheet's 4 questions and a night's 2 calls as filled-or-empty pips; the bingo card as
  its grid at every size (cells only on the chip's row, words on the door), a square's state by fill alone (untouched plain, your
  tick half-lit, agreed lit) and a line as one stroke through; the boot order as a row of slots filling as boots land.
- **Citations:** Treisman & Gelade (1980) for one feature popping out where a conjunction does not; Trick & Pylyshyn (1994) for
  subitizing up to about four; Cleveland & McGill (1984) for position on a common scale as the most accurate comparison;
  Wertheimer (1923) for good continuation reading a line.

**L2, cognition (about four chunks; read once).** page-W12-whole.png is about 8,900 px: four face grids, four stake sliders, a checkbox
ticket, "Who goes home?" twice, "Bank 1046.7" three times; page-W8-whole.png 6,000 px of grids; Sure Thing says its rule three times,
Bingo the time twice; Bets follows every block with a rule sentence. Numbers disagree: Weekly Calls "Ep 5: 0 points" over Standings'
"+1"; the board's "380 points ahead" for a bank; a decimal bank.
- **P4. A load budget a view, one number a fact, one unit a game:** the sheet is four rows of about 9 words each (question, your
  answer, its payoff), the first view about 60 words; a bet's rule is said once, in its row, never after each block; the bank is a
  whole number shown once a page; the unit (points, right calls, lines, bank) is the same word on the plate, the chip, the row and
  the push.
- **Citations:** Cowan (2001) for four chunks; Sweller (1988) for redundant sources as extraneous load.

**L3, meaning (fluency reads as truth; a mismatch reads as error).** "Questions · points", "0×", "ROLLOVERS", "EARLY" are codes; "It
was a tie: it doesn't count either way: it doesn't count" reads as a bug; a rule met only at its verdict reads as the app cheating.
"Tied 1st" at 0 asserts a lead that doesn't exist; "Nothing open right now" under "2 calls for Episode 6" makes both untrustworthy.
- **P5. The rule before the tap and the verdict after use the same words:** before "6 points · only if you're the only one right",
  after "3 said Kristin · nobody alone · no points"; before "Pot 20 points · split", after "Split 2 ways · 10 each". No place is
  shown until a point exists; no state is shown that another view on the page contradicts.
- **Citations:** Reber, Schwarz & Winkielman (2004) for fluency as a truth cue; Alter & Oppenheimer (2009) for disfluency as doubt.

**L4, decision (stakes, defaults, conjunctions and the herd).** A stake is chosen against its payout, so the payout must show at the
moment of choosing (today "wins 2×" sits far right of a slider at "None"). Expiring bonus bets are a loss frame; a default decides most
stakes; a ticket's "both must hit" is a conjunction people overrate; others' answers seen before the lock herd the majority and
only-right questions, which are about the herd. Ranking 13 from blank is 13 decisions for a score that turns on one face's place.
- **P6. The move is one tap from every view, its outcome said before saving, Undo after:** the soonest lock is the one yellow;
  stakes preset to the bonus bets left with "pays 100 if he goes home" beside them; a ticket reads "both must hit · pays 3×" at
  the moment it's made; others' answers sealed until the lock; a long ranking starts from a sensible order you adjust (named choice).
- **P7. Each answer settles as its own beat, at your moment, and nothing spoils before your reveal:** on the watch along a call or
  a square changes where your eye is when your clock reaches it; the reveal turns your answers one at a time, then the ladder or the
  bank counting up; before your reveal, "Episode 6 results are ready · 6 games", a game's line after it; the feed's bingo line too.
- **Citations:** Kahneman & Tversky (1979) for loss aversion; Johnson & Goldstein (2003) for defaults deciding; Tversky & Kahneman
  (1983) for the conjunction fallacy; Cialdini (1984) for social proof; Fredrickson & Kahneman (1993) for the peak-end rule; Abrams &
  Christ (2003) for motion onset capturing attention.

## P1 to P7

1. Yours first: your answer's face with its mark, or the move; no cast grid or budget numeral leads.
2. Right and wrong one channel and nothing else; where everyone shares a mark, show what varies.
3. Countable and spatial things drawn: pips, the bingo grid, the boot order's slots, a ranking's dot on one scale.
4. The load budget; one number a fact, whole numbers, one unit a game on every view.
5. The rule before and the verdict after in the same words; no place before a point; no contradiction on a page.
6. One tap to the move, the outcome before saving, Undo after, stakes preset, sealed until the lock.
7. Each answer its own beat at your moment; nothing spoils before your reveal.

## The load budget, by view (first view at 390)

| View | Noticed first | Then | Budget |
|---|---|---|---|
| Plate (page) | your place, or W9's winner face "still in", or W12's bank | the gap in words | 6 words |
| My answers / calls / ranking | the yellow head, then your answers' rows | last episode's row: your faces with ✓ ✗ | 60 words, 4 rows |
| My bets | your bank once, your slip | the offers, each with its pay | 70 words |
| My card | the Ep 6 card's grid | Ep 5's mini card | 25 words |
| Answers / Bets / Rankings | the head's verdict line, your face | everyone's faces on each option | 70 words |
| Standings | your row (white rule) | the chart; W9 "Still in play" | 70 words |
| Tonight's card | your answers' faces with marks (≤4), or the move | the lead line | 14 words |
| WA chip | full name, place (W9 "Still in") | nothing else | 2 words + 1 number |
| WA row | your answers tonight, or the mini card | "2 squares from a line" | 14 words |
| WA door | the tickable card, or your answers settling | everyone's, after the lock | 40 words |
| Games row, Home | the move in yellow, else the lead | the place | 6 words + time |
| Bell, push | the game's name | the change | 10 words |
| Reveal slide | your answer's face turning ✓ or ✗ | its payoff, then the ladder or bank | 12 words |

## What it changes or confirms of Intent's decisions

- **Confirmed:** B1; B4, B31 (P4); B6, B33, B11 (P6); B8 with B12, B13, B14, B15, B34, B21 (P5); B10, B36 (P2); B16 to B18 (P5, and
  P1: W9 leads with the winner's face); B24, B25, B30 and the bell row (P7); B32's order (P1: bank and slip before offers); B40.
- **Extended by P2:** B9's result row carries the mark on your answer's face, not a separate glyph row; B39's rankings show the boot
  as a dot on a 1-to-13 scale a person a row ("You: Carter 1st · +13"), so the variation is seen before it's read.
- **Extended by P3:** B22's "Ep 6's two calls" and B5's "3 of 4 answered" as pips; B16's boot order as slots filling; B26's three
  square states drawn by fill, the words "Counts when two of you tick it" once under the head as the only key; B27's mini card is
  cells only.
  P1 adds: the watch along's row under a lane 5 chip shows your answers or the card, not today's cast strip.

## Disagreements and named choices

- **Named choice 3 (B5, the sheet as rows opening a picker):** PFD agrees for a cast question (13 faces need their own sheet) and
  disagrees for a two-way question (idol yes/no, a Weekly Call's Yes/No): inline the two buttons in the row; a sheet for a binary is a
  tap and a context switch that adds load for nothing (Sweller). PFD's lean: rows, with binaries answered in place. The user picks.
- **Named choice 5, widened to Sure Thing (B20, B38):** a ranking from blank is 13 decisions a week, and B38's "0 of 13" frames it as a
  chore. PFD would preset the likeliest order ("Filled for you · move anyone"), so one tap moves the face you disagree about and an
  unranked sheet still scores (defaults: Johnson & Goldstein 2003). The cost: a default herds everyone toward the same order and
  thins the game. The user picks; it settles the unranked boot order at the same time.
- **B3, full names on the chips:** PFD accepts it (a game has one name; "CALLED" is a code), at a cost Intent didn't name: fewer chips
  in the first view (six today, about four with full names). The strip keeps a visible peek of the next chip.
- **Lane 4's named choice A recurs** (four lane 5 games lock Thu 8:00 PM beside Pool Party): the user's answer there applies here.

## Existing proposals tested, and the gap

- **Fail:** today's "0×" grid as the sheet's default (P1, P4); ✓ for "In" with a four-glyph legend (P2); the bar table under "EARLY"
  as every lane 5 door (P1, P3). **Pass:** B25's card as the door; B26's "Agreed" (P5), as the fill's one key, not a label a square;
  Intent's W12 Tonight card of three settled bets (P4; above four, "and 2 more").
- **The gap:** no view draws a bingo card, a ranking's spread, a boot order's progress or a bet slip, none says a rule before it
  costs you, and the watch along has no answer to watch land: build work. Reads: the calls store (B23), the boot question's tally
  (B13), the viewer's mark for every stat and feed line.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
