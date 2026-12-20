# A game's page (Weekly Lineup, Survival Pool), step 4 check (PFD evaluate, Mode 1), 2026-12-19

`perception-first-design:evaluate` once, on real 390 x 844 renders: the after frames (`.ui-atlas/stories/games-after/g-alex/`,
`g-casey/`, built in ba3a016f), the before (`games-before/`) and the slow filmstrips (`games-slow-before/alex`, `games-slow-after/alex`),
against [games-pfd.md](games-pfd.md)'s R1-R14. Words from the walker's JSON (`walk-g-alex.json`, `walk-g-casey.json`). y values are
CSS px, read from the frames (2x shots halved). Perception only. The skill's HTML rebuild and insight log are skipped (one file, no code).

**Context.** Someone on the couch opens a game with one question: "is my lineup in?", "have I picked?", "am I winning?", "how did
last night go?". Success is the answer at a glance and the move in a tap, with Undo. Joanna forgets, Andrew glances, Conor tinkers.
Casey isn't playing: her page is the leader and Join. Look: Prime Time (DESIGN.md), Tailwind v4 tokens (confidence 85, from the
code and the renders). BACKLOG 575 (2) and (3) list what the spec has that isn't built yet; those are marked "known" below.

## Scores (overall = (L0 x 1.5 + L1 + L2 + L3 + L4) / 5.5; no Critical, no dependency caps fire)
| Layer | Before | After | What decides it |
|---|---|---|---|
| L0 load | 42 | 68 | Before: explaining copy in most first views (the pool's 19-word rule, a sort line, "0×", two legends, "Tap anyone..."), Scores 113 words, Standings 120. After: every view but one within its budget, the legends and rules gone. My team is 98 against 80 (Major). The pool's plate wraps |
| L1 first look | 52 | 66 | Before: three tag colours on Scores, a white Pick toggle, a yellow "You" in the grid, white YOU plates. After: calm, faces lead, no white blocks. But the pool's due card has no yellow at all (its yellow is Toka's tribe bars), "Set" is muted under five ringed buttons, and the grid rings 13 of 20 squares in white |
| L2 fluency | 38 | 55 | Before: two plate orders, unnamed faces, white blocks, "0×". After: one plate order, quiet tags, the `chosen` lift everywhere. Still: unnamed faces in three places (Major), the same game read two ways ("Lineup · points" for Casey), white marks on what isn't yours, "Last time" beside "Used Ep 4" |
| L3 habits | 38 | 58 | Before: "not picked" shown by an absence, the plate repeated on Standings, chips nobody reads. After: tabs at one y, faces never move, no guess on first paint, the toast clear of what it confirms. Still: the pool's due state is words only (Major), and Casey's door says Sam isn't in the game (Major) |
| L4 decision | 44 | 72 | Before: the pool's move a grey button at 795-845, the lineup's biggest button a sheet. After: a face tap is the pick, a swap is two taps, both with Undo; the suggestion quiet and named. Known gaps: Picks' next episode, the pool's Picks chip |
| **Overall** | **43** | **64** | Before is just under the mediocre anchor (49). After is between mediocre and good (70) with five Majors. The batch below would put it near 74 |

The before's five scores sit within 14 points: the same causes (explaining copy, white blocks, unnamed faces) cut every layer.

## R1-R5 on the built pages
| R | Verdict | Evidence |
|---|---|---|
| R1 load | partly | Header 29 words (≤30), kind lines 7 and 8 words, one line. Content's top 290-296, heads 314 and 321. Budgets met but one: My team 98 (≤80). The pool's plate is two lines (181-201). Picks still ends on a 13-word sentence (known). "more points lately" is a reason, not a state |
| R2 one yellow | partly | Lineup, set: no yellow (sparks green). Scores' tag and Picks' "The night" quiet. Grid's You white. Castaways: no white pill, YOU plates the lift. Misses: no dot on the pool's due head, so My pick while due has no yellow mark; the grid's best squares ringed in white on others' rows; Casey's plate keeps the white top rule |
| R3 one form | partly | Plate one order in both games. Used faces two cues (dim, grey, "Used Ep 3"); yours the lift and "Your pick". ✓ only for came true. One quiet tag. Misses: Scores' 12 starter faces, Picks' pickers and the pool grid's 20 faces have no names; Nudge an outlined pill; "Last time" for one used face |
| R4 present marks | partly | Tabs at one y on every tab of each game (lineup 236-272, pool 241-281). Faces hold their places after a pick and its Undo. The swap's toast sits over Side bets, not the rows. Slow load: wordless skeleton, no Due turning into Set. Misses: the pool's due is words only (no dot); the swap and the pick don't animate (known); the skeleton's blocks sit 35-78 px below where the page lands |
| R5 decisions | mostly | Pick: one tap, saved, "Take it back". Swap: lift, then Bench, saved, Undo. The suggestion an outlined button sized to its words, never yellow. Each row's "+1 Ep 5" is a sweat number at the move. R7 (the due yellow naming the starters) is not in the frames |

## First views, R6-R14
| R | Verdict | Evidence |
|---|---|---|
| R6 My team, set | partly | Head 314 (≤330), starters 365-545, bench 600-715, suggestion 730-773 (≤790), Side bets cut at 823. Out list all gone ("of 3", the sheet's button, draft chips). **98 words (≤80, before 88)**. Eye: faces and the ringed buttons before "Set" |
| R7 My team, due | not shown | Alex's lineup is set in the fixture |
| R8 Scores | partly | "Ep 5 · Final" 315. One quiet tag. Rows 63 px apart, all four whole. Your row: the rule, "Eric +1 Went on a journey", "Bench · Ori +2". 71 words (≤85, before 113). Starters unnamed |
| R9 Standings | mostly | Ladder whole about 299-549, "+3 Ep 5 ▲1". Grid whole 581-783 with Ep 6 Set and Pts. No plate repeat, no legend, You white. 95 words (≤100, before 120). The best-square rings mark 13 of 20 squares, so none is odd |
| R10 My pick, due | partly | Head 321 (≤330), Dina's heading, photos 75 px, names under, used dimmed in place. Three whole rows (one holds Sharonda alone), Savu's photos cut at the foot. 61 words (≤65, before 84). **No chyron dot** |
| R11 picked | met | "Ep 6 · your pick · Kristin", her face lifted with "Your pick", no yellow, the toast says it once. 63 words plus the toast's 7 |
| R12 Picks | partly | Ep 5 Final, the quiet "The night", Carter Went home ✕ in red, Ori and Eric Stayed ✓. Pickers' faces unnamed, yours ringed with no "You". The foot's sentence stays (known: the Ep 6 page). 64 words (≤65) |
| R13 Pool Standings | partly | Ladder whole 309-504, "Best streak" over the column, "Run ended Ep 5". Grid whole 536-718, Due and –, Streak. No pips, no legend. 68 words (≤70, before 82). Grid faces unnamed; Nudges outlined |
| R14 Castaways | lineup met, pool known | Lineup: Points first as the lift (307), "Per episode ⌄", 8 rows, holders as plates, no white. Its head is clipped ("·pisode"). Pool: opens on Reward challenge, no Picks chip (known) |
| Casey | partly | Join's "Start at Ep 6" the one yellow, the leader on the plate. Lineup 39 words, pool 47 (≤45). Her lineup's kind line reads "Lineup · points"; her plate keeps the white rule |

## Five-second answers (predicted)
- **Alex, My team:** "Tied 2nd, a point off Jordan. It'd start Ori for Cristian. Is it set? ...yes, small grey 'Set'." The answer is found by reading.
- **Alex, My pick, due:** "Tied 1st with Riley and Sam. Pick who stays in Ep 6 by Wed 8. Grey ones are used." Right, but from the words, not a mark.
- **Alex, picked:** "Kristin's my pick for Ep 6." (R11's.)
- **Alex, Scores:** "Sam won Ep 5 with +5.5; only he started Jenna. I got +1; Ori made +2 on my bench." Whose faces are on Sam's row: photos only.
- **Alex, Standings:** "Jordan leads on 22; I'm tied 2nd." The grid reads as "lots of best squares", not one odd one.
- **Casey, Lineup:** "Lineup, points. Jordan leads by 1. Start at Ep 6." She never learns how it's played; the pool's line tells her.

## Findings, worst first, each with its fix
1. **Major, L2 (R3; the user's "faces always with names"). Faces without names in three places.** Scores' starters (three per row, 12
   in view), Picks' pickers, and the pool grid's 20 castaway faces. A face alone asks for recognition the casual player doesn't have,
   so the row's story ("Sam started Jenna") can't be read off the row (Wertheimer 1923: what sits together is read together; here the
   name that belongs to the face is missing). *Fix:* first name in 12px condensed caps under each starter and picker (shape §6, about
   30 words, inside R8's budget at 71 of 85). The grid's 36 px cells can't hold "Sharonda": that is games-pfd's named gap, so for now
   truncate to the cell, or a tap names the square.
2. **Major, L1/L3 (R2, R4, R10). The pool's due card has no present mark.** MineHead draws the head with no dot, and the tab's dot is
   hidden on its own tab, so My pick while due shows no yellow. "Not picked" is said only in words ("Pick who stays in Ep 6" against
   "Ep 6 · your pick · Kristin"). At 50 ms the card's yellow is Toka's tribe bars (Lindgaard et al. 2006). Presence pops out, absence
   doesn't (Treisman & Souther 1985, the round's citation). *Fix:* the 8px chyron-line dot before the head while due, the lock in the
   ink (shape §2). The dot leaves when the pick lands. Keep it off the Toka row's line.
3. **Major, L0 (R6). My team's first view is 98 words against 80** (before 88). The build added the suggestion's 7 words where
   "Presets and stats" had 3, and the shorter card let Side bets' second line (7 words) climb into view. Every view over its budget
   spends the four chunks before the answer (Cowan 2010). *Cut, 18 words:* each row's "· +1 Ep 5" (15: the spark's last bar and
   Your season already say it, and R5 keeps the sweat's numbers off the move), and "more points lately" (3: the button says its
   outcome). That lands at about 80. If the user wants the reason kept, cut "pts" from the five rows instead and accept 82.
4. **Major, L2/L3 (R1, the newcomer). Casey reads "Lineup · points".** `playsLine` takes the slot count from `wg.lineup`, the
   viewer's own lineup, so someone not playing falls back to the old two words. The one person the newcomer line was written for
   doesn't get it, and the same game reads two ways (Clark 2013). *Fix:* read the slot count from the game's settings, not the seat,
   so everyone sees "Start 3 each episode · most points wins".
5. **Major, L3 (sincerity). Casey's Scores door says something false.** Her rows carry chevrons; Sam's opens "You and Sam", which says
   "They aren't in this game as far as you've seen." Sam is in it; Casey isn't. A page contradicting the row she just tapped costs
   trust in every other line (Ethics: Sincerity). *Fix:* for a viewer without a seat, a row opens that person's season (or carries
   no chevron), never a "You and" sheet.
6. **Minor, L0/L2 (R1, R3; shape §6). The pool's plate wraps at 390:** "Tied 1st · best streak 5 · with Riley and / Sam". It pushes
   the tabs 9 px down from the lineup's. *Fix:* "with 2 others" when the names won't fit one line.
7. **Minor, L1 (R6's eye order). "Set" is 13px muted, the same as the lock,** under a column of five ringed Swap and Start buttons, the
   card's strongest edges. R6's first read is Set. *Fix:* "Set" in the ink, bold; the lock stays muted. No tick (✓ is came true).
8. **Minor, L1/L2 (R9, R2). The grid's best-square rings.** With ties, 13 of 20 lineup squares are ringed, so no square is odd
   (Treisman & Gelade 1980), and the ring is white on other people's rows, where white means yours. *Fix:* ring a column's best
   only when fewer than half the rows share it, in the ink at 1.5px; otherwise mark nothing.
9. **Minor, L1/L3 (R13, R12; shape §4). Nudge is still an outlined pill** on the pool's ladder (three for Alex, four for Casey): the
   loudest marks on the ladder, louder than the streaks. *Fix:* the quiet text action (bell, 13px bold muted, no ring, 44 px target).
   And Picks' ringed face gets its "You".
10. **Minor, L2. "Last time" under Ori** where every other used face says "Used Ep N". Two words for one state, and "last time" can
    read as "last chance". *Fix:* "Used Ep 5".
11. **Minor, L2. Casey's plate keeps the white top rule** (white is yours; nothing on her plate is). *Fix:* the rule only on a seat's
    own plate.
12. **Minor, L2. The Castaways sort head is clipped** ("Per / ·pisode", before too). *Fix:* let the two-line head fit its column
    (right-aligned, or "Per ep").
13. **Minor, L0 (Intent's structure, noted only).** Tribe order leaves Sharonda alone on a 130 px row, so 9 of 13 faces are whole in
    the first view. Fine at 13; at 18 still in it matters (games-pfd's gap). For Intent, not this batch.

**Noticed, left alone:** Casey, not playing, can Nudge every player, Alex included (for the user: is a watcher's nudge wanted?).
The slow load shows the same wordless skeleton before and after; its blocks sit 35-78 px below where the page lands (a shared skeleton).

## The batch worth doing now
Findings 1 (Scores' starters and Picks' pickers; the grid truncated), 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 8. They are small, front-end,
and each closes an R. 13 goes to Intent. Projected: L0 76, L1 74, L2 70, L3 72, L4 76, overall about 74.

## Not shown, needed before the gate
R7 (a due lineup: the yellow naming the starters, its foot at 620 or higher), a pool with 18 or more still in, a pool on lives, a
lineup with a captain or slots (the sheet), Scores with 7 or more rows, the used face's quiet toast, a failed save, the swap and
pick motion (known), light mode, and the 44 px targets of the small actions and Nudge (measure). The after scores assume these hold.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
