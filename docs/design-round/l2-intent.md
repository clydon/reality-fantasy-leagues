# Lane 2: Intent (structure), 2026-12-20

The first of three steps (DESIGN-PROCESS.md) for lane 2 of the game-type plan (PLAN-game-types.md): lineups and head to head. Then
[l2-pfd.md](l2-pfd.md) (what's noticed first) and [l2-shape.md](l2-shape.md) (the build spec). Witnesses: W1 Lineup League (Weekly
Lineup, a points race), W4 Rivals (the same lineup game played head to head: five seats with a computer player, one sits out a week,
the top four in the playoffs at Episodes 12 and 13), W15 and W20 pairwise. The people: alex (plays), casey (watches), sam (behind).

## The job

A lineup game asks one decision of a player each week (who starts) and pays it back in one number (the points). Everything lane 2
draws serves two questions the player brings to that decision: **how am I doing against them over the season**, and **were my calls
good**. The first is the race (the line graph, the record, the schedule); the second is the bench (what sat and scored) and each
player's scoring (who earns for me and who costs me). The grandma reads where she stands and whether her picks worked, in words, at a
glance; the data lover finds every line, every bench and every moment one tap down.

## What today's frames show (mid-season, alex, 390 px; .ui-atlas/stories/game-types/l2-before/mid-alex/)

- **Standings (W1):** four rows with grey bars from 0, so 22 and 21 read as the same length; the season grid under them. No line,
  though the season's story (alex level with everyone until Ep 4) is exactly what a line tells. The plate says "21 pts · 1 pt to
  catch Jordan" (a code, and a second grammar beside the catalog's "Tied 2nd · 1 point behind Jordan").
- **Scores (W1):** each person's starters with their points; only your own row says the bench ("Ori +2 on your bench"). Riley's and
  Jordan's benches are a sheet away.
- **My team (W1):** each player's season total ("7.5 pts") and a five-bar spark with no axis: a 0 bar and a missing bar look alike,
  and a minus can't show at all. Nothing says what a player did for you and what he cost you.
- **Rivals:** the plate reads "0–2–2 · 5th" (three numbers and a code); Matchup heads "Ep 5: you vs Riley" with "You lost it" between
  two scores; the other games are rows of "Riley 2-0-2 VS Ada 0-1-3"; Standings is records ("2-0-2"), "21 pts for" and a W/T/L
  letter grid with "-" for a bye and a dashed rule for the playoffs. Nothing says who you play next week, or after; nothing says what
  the playoffs are or where you'd come in.
- **Waivers (the couch's Couch Cup, an Outlast):** Tonight's row is one sentence ("Add/drop window open · Couch Cup · 1 add/drop you
  haven't used · optional · until Tue 8:00 PM"); its page says "Optional: up to 1 add/drop, one of yours dropped for anyone free",
  "Claims close" on one screen and "Claims run" on another, "you claim 1st of 4" and "+2 a boot". The user, on production: unsure when
  a window is open, whether a player who went home can be replaced, and whether the pool is shared.

## The module sets, in build order

### A. The race (points-race F and E, cut-line, the plate)

**Situations:** mid-season (2+ episodes seen), the final, the end; a points game, a head to head (the race is in wins), a bank; a
watcher (who leads, nobody white); behind (only what you've seen).
**Content, rank order:**
1. The plate: the lead's line in the one grammar, the total second ("Tied 2nd · 1 point behind Jordan", then "21 points").
2. Standings opens on the race graph (RaceChart, the canonical one): everyone's running total a line, yours white, the leader a step
   up, each line's end its face and total. In a head-to-head game the race is in wins (a tie a half), its top the episodes played.
3. Under it the rows, each with its line's swatch before the name; tapping a row lights that person's line (tapping again, or
   another, moves it). The row says the total and its week ("+1 Ep 5", "▲1"); **no bar** (the graph says the gap; a bar from 0 hides
   it).
4. The cut and the playoffs as a line between rows ("Top 4 make the playoffs"), a solid rule, never dashed.
5. The season grid under the rows, as today.
**Drill:** a row's face opens the person's sheet (as today); a line's end label lights the line. Back is the tab.
**Left out:** the graph on the watch along's door and Tonight's opened card (E): they already carry the place and your people; the
graph is one tap to the page (the door's "Open the game"). A graph in 120 px at the door's width earns nothing the standings rows
don't say.

### B. The bench (bench-left C, E, F)

**Situations:** a lineup game (count = start), mid-season onwards; a bench player who scored more than a starter; nobody's bench scored.
**Content, rank order:**
1. Scores: under every person's row, their bench when it scored: "Bench: Ori +4, Devin +2" (muted, one line). Nothing when the bench
   scored 0: silence is the good news.
2. Standings: after the grid, a section **"Left on the bench"**: a row a person, the season's points their bench outscored their
   starters by ("Could have had 6 more"), and their best lineup's total beside the real one; the leader of the column first. Tap a row:
   each episode's best lineup against the one they started (the faces, "Started Eric, best was Ori: +1").
**Left out:** the bench on Tonight's card and the watch along: they show yours, and bench-left's C line belongs to your row only
when a bench player outscored a starter (the plan's batch, item 8); everyone's bench is the page's.

### C. A player's scoring (player-scoring G, C, E, F)

**Situations:** a game scored by moments or stats; a player with only plus moments, one with a minus, one with nothing.
**Content, rank order:**
1. The lineup editor's row (G): the season's points and the last episode's split: "7.5 points · Ep 5: +4 −1". When the last episode
   had no minus, just "+4"; when nothing, "Ep 5: nothing".
2. The row's spark becomes the C chart: one bar an episode, plus above a baseline, minus below it, a 0 a dot on the line (so 0 and
   "didn't play" differ: an episode before he could score is blank).
3. The person's sheet (E and F), in a game: each episode's total first, then its moments in three groups, **For** (each with its
   points, green), **No points** (muted), **Against** (red, with its minus); the season's for and against totals at the top. The sign
   comes from the game's own scoring table (the moment's points in this game), never from the moment's name.
**Drill:** the row's chart opens the person's sheet; the sheet's episode opens nothing further (it's the leaf).

### D. Head to head (head-to-head at every size)

**Situations:** before the start (the schedule's first weeks shown), mid-season (this week's opponent; a bye week; the median when
odd is median), the playoffs (in, out, the bracket), the end (the champion), a watcher.
**Content, rank order:**
1. The plate: between episodes "5th · Riley next" with the record in words under it ("0 wins, 2 losses, 2 ties"); a bye: "5th · you
   sit out Ep 6". During the playoffs "Semifinal · Jordan next".
2. Matchup: the people's head (two faces, two scores, your side's white rule, "Riley won by 2"), both lineups side by side, starter
   against starter, **each bench under it** with what it left; then this week's other games as pairs of faces with "and" between,
   never "VS"; a computer player's robot face; the record under each face in words.
3. **Schedule** (a section in Matchup, under the other games): every week a row: the episode, the opponent's face and name, the
   result in words ("Lost by 2", "Tied", "Won by 3") or "Next" or the date; a bye week "You sit out"; then the playoffs' weeks with
   their seeds once set ("Semifinal: you and Riley, if you finish 4th"), a bracket after the cut.
4. Standings: the race in wins (set A), the rows with "2 wins, 0 losses, 2 ties" and "21 points for" (the tiebreak said once in the
   playoff rule line), the grid's letters kept (W, L, T are the data lover's; the row says it in words).
5. The reveal: the game's slide says the week ("You lost to Riley by 2"), its chip "Lost"; the watch along's row names the opponent
   ("Riley · up 3").
**Left out:** the full bracket on the glance views (the plate says the round and the opponent).

### E. Waivers (claims: the three questions)

1. **Is a window open, and until when?** On the waivers page and Tonight's row: the window drawn on the episode timeline (open from
   the episode to its close), the close in words ("Open until Tue 8:00 PM"); closed: "Next window after Ep 6". One verb, "close", for
   the deadline; "run" only for what happens after ("Claims run Tue 8:00 PM, in this order").
2. **Can I replace someone who went home?** When owed: "Carter went home: pick a replacement" with "1 to replace · 2 claims left",
   only when true.
3. **Shared or exclusive?** Shown on the players list: exclusive, a taken player greyed with the owner's face on him; shared, the faces
   of everyone who has him.
And the words: "Optional: up to 1 add/drop, one of yours dropped for anyone free" becomes "You may swap 1 player for anyone free";
"you claim 1st of 4" becomes "You're 1st in line of 4"; "+2 a boot" becomes "2 points each time one of yours outlasts a vote".

### F. The finale and the bell

The finale's line on every glance view ("Finale · you win if Jenna wins", "Finale · nobody can catch you", "Finale · you can't catch
Jordan") where the engine can say it, and the finale push; the witness world sends real notices so the bell's lines have frames.

### G. The marks and the pairwise witnesses (captain, multipliers, group-slots, ownership; weeks-won, teams, objectives, race)

The captain a "×2" tag on the face and "Captain" under the name (no white block); double points said once on the episode; a slot's
tribe in its colour; "Only you have Jenna" only where it's true. W15's weeks won as crowns a week, couch teams' totals with faces, the
objectives as ticks; a race's finish as a line on the graph.

## Return paths

Every drill on the page is a sheet over the tab (Back closes it; the tab keeps its scroll). A tab is a tab (replace, not push). The
person's sheet opened from the lineup row returns to My team with the row in view.

## Ethics

No pressure: nothing counts down a waiver window in red or nags to start a player; "Could have had 6 more" is said for everyone alike,
never only for you, and never in a push.
