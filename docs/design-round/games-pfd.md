# A game's page (Weekly Lineup, Survival Pool), step 2 (PFD): what comes first, 2026-12-19

`perception-first-design:solve` once on [games-intent.md](games-intent.md): Intent owns what's on each tab and where, this the first
390 x 844 view, the eye's order and how much at once. Today (`.ui-atlas/stories/games-before/`): tabs end at 297 (the pool 290), content
starts 310-335. "≤ 330" is a y no lower than 330, CSS px, assuming Intent's cuts and 60-72 px rows; (88) is today's walker count.

**The problem.** People open a game with one question ("is my lineup in?", "have I picked?", "am I winning?", "how did last night
go?", "who's safe?") and want it answered in a look, the move made in a tap. Today the answer sits under explanation: My pick opens on
a 19-word rule, a toggle, a sort sentence and "0×" under six faces, its move a grey disabled button at 795-845; Scores on three coloured
tags; Standings repeats the plate and ends on a 16-word legend; My team's biggest button opens the sheet, not the move.

## 1. The layers, bottom up (R1-R5 hold at once; where they conflict, the lower layer wins)
**L0 Cognitive load.** About four chunks; unattended text still spends them; the header alone is four (name, kind line, plate,
tabs), 28 words. **R1.** Header ≤ 30 words, content's first line ≤ 290 (≤ 318 with a row of scoring-twist chips); each view in its
budget (§2); no explaining sentence in a first view (rule, sort, legend, "Tap anyone…"), a state in ≤ 5 words allowed ("Picks show
when it locks"); the kind line ≤ 8 words, one line; the plate one line at 390. **Citations:** Cowan (2001) for four chunks;
Hassin et al. (2009) for unattended text's cost.
**L1 First impression.** In 50 ms the eye takes colour, mass and faces, the page's commonest mass (13 on My pick, 16 on Scores, 24 on
the pool's Standings). Today's rivals: Scores' coloured tags, the grid's yellow "You", white blocks (the Pick toggle, the Points pill,
six "YOU" plates), three outlined Nudges. **R2.** One yellow, only the due move: Lineup's "Start …" fill; the pool's chyron dot on the
card's head (no button to fill); when set, and on other tabs, only the tab's dot. Yours is white in one form (the plate's rule, your
ringed face, your row's rule, "You"/"Your pick" in white caps), never a fill or yellow text. Red only for Went home and ✕. Faces sized
by role: the move's ≥ 56 px, rows' 32-40, a grid's ≤ 28; a view's largest number is the one its five-second answer names.
**Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Hershler & Hochstein (2005) for faces standing out first.
**L2 Processing fluency.** One form, one meaning; nearness reads as belonging. Today the two plates order differently and faces go
unnamed (Scores' starters, Picks' pickers, the pool's grid). **R3.** The plate one order in both: place · number bright, then the
goal or who you're tied with, muted. Every face named (settled), ≥ 12 px condensed caps in a grid. The pick faces one connected panel:
chosen a grey lift plus "Your pick", used dimmed and grey plus "Used Ep 3" (two cues each), no edges. ✓ means came true, only; Set
says itself. One quiet tag on Scores. Nudge quiet, never louder than the number beside it. **Citations:** Wertheimer (1923) for
grouping by nearness and likeness; Treisman & Gelade (1980) for one odd feature popping out.
**L3 Perception bias.** Habits are predictions, and a state shown by an absence isn't seen: today "not picked" is a missing lift, and
the tabs sit at 255, 248 or 243. **R4.** Due is a present mark (the yellow, the dot, "Due Wed 8:00 PM"), set a present word ("Set",
"your pick · Danny"). Within a game the tabs keep one y on every tab and visit; the pool's faces never change places. A move made in
place animates so the eye follows it (Ori and Cristian trade rows); the toast never covers what it confirms. First paint never
guesses: the card holds its height, wordless, until the move's state is in. Targets ≥ 44 px (Swap, Start, Bench, Nudge, Undo).
**Citations:** Treisman & Souther (1985) for presence popping out and absence not; Clark (2013) for habits as predictions.
**L4 Decision architecture.** The easiest path decides; showing beats describing. **R5.** The default is drawn and named before it's
saved ("Start Jelly, Eric and Cristian" saves the starters shown); one tap with Undo; a suggestion never yellow or wider than a row;
the sweat's numbers a tab (Castaways) or a tap (You and them) away, never at the move; nothing past your mark, the plate included.
**Citations:** Thaler & Sunstein (2008) for defaults deciding; Hertwig & Erev (2009) for showing over describing.

## 2. First views (R6-R14); the eye always takes the game's name, then the plate's place, before the order below
**R6 My team, set.** *In:* "Ep 6 · your lineup", "Set · Locks Wed 8:00 PM" ≤ 330; every starter; the bench to three rows, voted-out
dimmed in place; the suggestion row while Best lately differs, ≤ 790; Side bets cut at the foot. *Out:* yellow, "of 3", the sheet's
button, a sentence, a draft chip. *Eye:* 1 Set; 2 the starters' faces and names; 3 their points; 4 the suggestion (sparks quieter
than names). *Five seconds:* "Tied 2nd, a point off Jordan; my lineup's set till Wed 8 PM; it'd start Ori for Cristian." *Words* ≤ 80 (88).
**R7 My team, due.** *In:* the head with "Due Wed 8:00 PM"; the preset starters; the yellow "Start Jelly, Eric and Cristian" directly
under them, its foot ≤ 620 whatever the bench. *Out:* a second yellow, "Set", the suggestion row. *Eye:* 1 the yellow and its names;
2 the starters it names; 3 the due time. *Five seconds:* "My lineup isn't in; the yellow starts these three; due Wed 8 PM." *Words* ≤ 80.
**R8 Lineup Scores.** *In:* ‹ Ep 5 › · Final ≤ 330; the one quiet tag; every row of a couch of 4-6 whole at ≤ 72 px (place, face and
name, three starters with face, name and points, total); your row's white rule, why for each starter who scored, "Bench · Ori +2"; at
7+ rows ≤ 60 px, so yours stays in view. *Out:* coloured tags, "vs you ›", "nothing that scores", the tap sentence, past your mark.
*Eye:* 1 Ep 5 Final; 2 the totals down the right; 3 your row; 4 the tag. *Five seconds:* "Sam won Ep 5, +5.5 (Jenna +4.5); I got +1,
tied 3rd; Ori made +2 on my bench." *Words* ≤ 85 (113), castaways' names included.
**R9 Lineup Standings.** *In:* the ladder whole, 290-540 (place, face and name, "+1 Ep 5 ▲1", total, bar); the grid whole for 4-6, the
next episode's Set/Due, Pts. *Out:* the plate's line again, the legend, the yellow "You", a Nudge louder than a total. *Eye:* 1 the
leader's total; 2 your row and the gap above; 3 the ▲ movers; 4 each column's best square, the one odd square in it. *Five seconds:*
"Jordan leads on 22; I'm tied 2nd on 21 with Riley and Sam; Sam's +5.5 lifted him two." *Words* ≤ 100 (120; mostly the grid's numbers).
**R10 My pick, due.** *In:* "Pick who stays in Ep 6" with the chyron dot and "Due Wed 8:00 PM" ≤ 330; the first group's heading;
faces four across, photos ≥ 64 px, names under, used ones dimmed in place, "Used Ep 3"; ≥ 3 rows in view, every face when ≤ 12 are
still in; no group heading alone at the foot. *Out:* the rule, the toggle, the sort line, a number under a face, "3 more", a disabled
button, "4 used", Your picks so far, a lifted face. *Eye:* 1 the head and its dot; 2 the bright faces as one group against the grey;
3 the due time. *Five seconds:* "I haven't picked for Ep 6; tap who stays; the grey ones I've used; due Wed 8 PM." *Words* ≤ 65 (84).
**R11 My pick, picked.** *In:* "Ep 6 · your pick · Danny" ≤ 330 (his face can sit below the view); his face lifted, "Your pick",
the white rule; the rest as R10, bright. *Out:* yellow, a confirming sentence (the toast says it once). *Eye:* 1 the head's name; 2 his
face; 3 the lock. *Five seconds:* "Danny's my pick; another face changes it till Wed 8 PM." *Words* ≤ 65.
**R12 Picks.** *In:* ‹ Ep 5 › · Final; "The night" (quiet) "Jordan's streak ended: Carter went home"; each picked castaway (face, name,
Stayed ✓ or Went home ✕) with its pickers' faces and first names, yours "You", ringed; › to Ep 6's page (each face and name, "Picked" or
"Not yet", a quiet Nudge). *Out:* red but on Went home ✕, the foot's sentence, an Ep 6 pick before the lock. *Eye:* 1 Ep 5; 2 ✓ and ✕;
3 who rode the ✕; 4 your face. *Five seconds:* "Carter went home, ending Jordan's streak; my Ori stayed." *Words* ≤ 65 (60).
**R13 Pool Standings.** *In:* the ladder whole (place, face and name, the number under "Best streak", a line only where the run
differs, hearts or Out, a quiet Nudge); the grid whole for 4-6, each square a castaway's face and name with ✓ or ✕, Due or –, Streak.
*Out:* the pips, the plate's line, the legend, outlined Nudges. *Eye:* 1 the streaks; 2 your row; 3 "Run ended Ep 5"; 4 the grid's ✕.
*Five seconds:* "Riley, Sam and I share the best streak, 5; Jordan's ended in Ep 5." *Words* ≤ 70 (82; grid names in, pips out).
**R14 Castaways.** *In:* the game's chip first, chosen as the lift (Points; the pool's Picks) ≤ 330; the sorted column in ≤ 2 words
with its arrow; ≥ 7 rows; holders as names. *Out:* a white pill or white "YOU" plates (today its six brightest marks), the show's chip
first. *Eye:* 1 the sorted column's top; 2 your rows; 3 the rows nobody holds. *Five seconds:* "Eric scores most; five are mine;
Kristin down are free" (pool: "Danny's survived the most votes; I used Eric in Ep 3"). *Words* ≤ 90 (89; a table, scanned).
**Casey and the behind.** Join's "Start at Ep 6" her one yellow, the plate the leader, no white rule, ≤ 45 words (42). Behind:
BehindAlert above the card; nothing in any first view past the mark.

## 3. The casual path and the sweat's
**Joanna** (forgets, never spoiled), from Home's dot: zero taps to "is it in?", one to make it, Undo after, nothing to weigh; her
risks are the suggestion read as unfinished and "Used Ep 3" read as gone home (dimmed, never ✕ or red). **Andrew** (glances): the plate
in one line, place first; each tab answered in five seconds. **Conor** (tinkers): every number a step from the move (Castaways, a row's
"Pick Danny for Ep 6", benches in You and them, the pool's grid); a swap in two taps; his loop (lineup, Scores, a bench, Castaways) ≤ 6.

## 4. Where this differs from Intent (advice; Intent wins on structure), and the three choices
1. The lineup's due yellow under the starters, not the card's foot: in view whatever the bench, beside what it saves (R7).
2. The pool's due state needs a present mark and Intent names none: the chyron dot on the head, the dot's meaning everywhere (R4).
3. Once picked, the head names the pick: the lifted face can sit below the view (R11).
4. The plate in one order, "Tied 1st · best streak 5 · with Riley and Sam" (Intent's puts the names first and wraps at 390) (R3).
5. Names beside faces on Scores' starters, Picks' pickers and the pool's grid (settled; Intent silent): about 30 words, budgeted.
6. After a result, Your season's "+1 Ep 5" sits near 900 on My team: a ▲1 beside the plate's place on that visit puts it in view.

**Choice 1, the pool's faces: the first side.** Places that never move keep the habit (R4); a number under a face means nothing
without a sentence ("0×" today; R1); the numbers are a tab away, three taps to a pick. Cost: the first faces get picked more in any
order; group order makes that pull arbitrary but stable. **Choice 2, others' benches: the first side.** Bench faces under every row add
20 faces for four people, mostly zeros, and at five or more push your row out of view (R8); if the second side wins, ≤ 20 px, dimmed,
a number only on who scored. **Choice 3, the suggestion: the first side, quiet**: it names its outcome (R5) and gives Conor the
insight at the move, if a row-height action, never full width or yellow, so Set stays the head's answer; the cold read asks "Is my
lineup in?" with it showing, and a "no" sends it to the second side.

## 5. The solution, both pages tested, the gap, the checks
**What meets R1-R5:** each first view the move's state as a present mark, one yellow only while due, faces sized by role and named,
every number in its own tab. **Intent's spec** passes R2, R5, most of R1 and R3; fails R4 (the pool's due state) and R3 (unnamed faces,
the plate's order). **Today's pages** fail all five. **The gap:** "have I picked?" with 18 still in; a named face in a grid square.
**Checks (step 4, once):** 1 words within §2; 2 one yellow (fill or dot) only while due, no yellow text, no white fill; 3 content
≤ 290, the due yellow ≤ 620, the pool's head ≤ 330 with ≥ 12 faces, ladders whole, tabs at one y; 4 every face named; 5 a slow
filmstrip: no "Due" turning into "Set", no faces reordering; 6 a cold read: "Is my lineup in?" (set with the suggestion; due), "Have I
picked?" (18 in), "Used Ep 3", the best square, "Run ended Ep 5", "Not yet". **Watch for:** the tab's dot as a second yellow.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
