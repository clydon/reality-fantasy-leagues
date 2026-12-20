# Lane 2: Impeccable (shape), 2026-12-20

The build spec, inside Prime Time (DESIGN.md), Operate mode, phone first at 390 by 844, from [l2-intent.md](l2-intent.md) and
[l2-pfd.md](l2-pfd.md). Assumptions are marked (A1 to A7): the session loop has no one to ask; each is the user's to overturn.

## The brief

- **Job:** a lineup player sees how the season is going against everyone and whether their starting calls paid; a head-to-head
  player sees who they play, who they played and what's next; a waiver claimant sees whether it's open, what they may do and who's
  free. In words a grandma reads; every line, bench and moment one tap down.
- **The focal moment:** Standings opening on the race, yours the one white line ending at your total, the gap said once in the plate.
- **Scope (this lane):** the game page's Standings, Scores, My team's rows, Matchup (with Schedule), the person's sheet in a game; the
  plate's words for points and head to head; the reveal's Your season slide; the waiver page and Tonight's waiver row; the finale's
  glance line and push; the marks (captain, double points, slots, ownership); W15 and W20's leads. Untouched: the header, the tab
  strip, the season grid's squares, the watch along's top beyond the opponent's name.
- **Anti-goals:** no bar from 0 under a graph; no "pts", "VS", "0–2–2" or "-" at a first view; no red for points lost (the Red Is
  For Leaving Rule); no white block; no new type voice (the Three Voices Rule); no countdown pressure on waivers.

## A. The race on Standings

- **Order:** the race graph (`RaceChart` from src/new/sports/race-chart.tsx, unchanged in look) in the Standings panel's top, 16 px
  under the panel's edge, caption "Points after each episode" (head to head: "Wins after each episode", a tie a half; top = episodes
  played). Then the rows, then the season grid, then "Left on the bench" (B).
- **When:** 2 or more episodes seen (seasonRaceOf's rule); with one, the rows alone. A bank game: the graph from the bank (A1: RaceChart
  gains `floor`, the y axis starting at the lowest total less 5% instead of 0, the floor's number shown; no dashed start line).
- **A row:** `[place 28] [swatch 14 + 8] [face 44] [name / its line] [total]`, 64 px tall. The swatch is `RaceSwatch` with the row's
  tone. **No bar.** The line under the name keeps "+1 Ep 5 · ▲1". Tapping the row's body (not the face, which opens the sheet) lights
  that person's line (`lit`); the lit row gets the `chosen` lift without the top rule (yours keeps its rule); tapping again unlights.
  `aria-pressed` on the row's button; the graph's accessible name is `raceSentence`.
- **The cut:** a 1 px `border-border` rule between rows with its words centred in `type-label` ("Top 4 make the playoffs"), solid.
- **Watcher:** no white line; the leader the step-up line; nobody's rule.
- **The plate (points):** "Tied 2nd · 1 point behind Jordan", the total moved under it as the line's second line ("21 points").
  (A2: the plate's two-line form is the lead's G then the total; it replaces "21 pts · 1 pt to catch Jordan".)
- **The reveal's Your season slide:** after the per-game rows, the first points game's race (the same `RaceChart` at the slide's width,
  `--race-ground` the slide's panel), its caption naming the game ("Lineup League · points after each episode"). Only from what the
  viewer has now revealed.

## B. The bench

- **Scores, every row:** under the starters' faces, one line in 13 px muted: "Bench: Ori +4, Devin +2" (bench players with points,
  highest first, at most 3, then "+1 more"); none when the bench scored nothing. Yours keeps its expanded why lines; its bench line
  moves into the same place as everyone's (one grammar).
- **Standings, "Left on the bench":** a `type-label` head, then a connected panel, a row a person sorted by points left (most first):
  face 32, name, "Could have had 6 more" (13.5 px muted) and the number at right in `type-num` 20 (`+6`); 0: "Started their best every
  week" muted, no number. "Could have had" = over each episode seen, the best possible starters' total (the top N of started and
  bench by points, N the starters' count) less the real total (A3: slots and captain ignored for the best lineup; said in the sheet's
  foot only where the game has slots: "Best lineup ignores slots").
- **Tap a row:** a sheet "Alex's best lineups": a row an episode where it differed: "Ep 4: started Cristian 0, best was Ori +2"
  (faces 28), the episode's real and best totals at right.

## C. A player's scoring

- **The sign:** each moment's points in this game (`castWeeks.moments.of[castId][ep] = [label, points, n]`): > 0 for, 0 none, < 0
  against. Colours: for Win Green, against Ember (#f2804b, the moment bands' setback), none Control Edge. Never red.
- **My team's row (G):** the line under the name: "7.5 points · Ep 5 +4 −1" (the season total in 13.5 px muted; "Ep 5" muted; "+4"
  in `text-good` 600; "−1" in Ember 600); no minus: "Ep 5 +4"; nothing: "Ep 5 0". Before he's scored at all: "No points yet".
- **The chart (C), replacing the spark at the same 76 by 28 px:** a hairline baseline at 60% height; a bar an episode (the last five
  seen), plus up in Win Green, minus down in Ember, scaled to the row's largest absolute value (at least 4), 0 a 3 px dot on the
  line, an episode before his first in the game blank. `aria-label`: "Ep 1 +2, Ep 2 0, Ep 3 +4 −1 ...".
- **The person's sheet (E, F), in a game:** under the sheet's head a summary row: "+12 for · −3 against · 9 points" (the two parts
  coloured, the net in the ink). Then each episode seen, newest first: "Ep 5" and its points in `type-num` 18 at right; under it three
  groups, each only when non-empty, label in `type-label`: **For** (each moment "Won immunity +2", the number green), **No points**
  (muted names joined by " · "), **Against** ("Lost a vote −1", Ember). Replaces the wall of moment names for a game that scores him.

## D. Head to head

- **The plate:** between episodes "5th · Riley next" (a bye "5th · you sit out Ep 6"; the playoffs "Semifinal · Jordan next"; out of
  them "Out of the playoffs"); its second line the record in words "0 wins, 2 losses, 2 ties" (a zero part left out after the first:
  "2 wins, 2 ties").
- **Matchup's head:** "Ep 5 · You and Riley" as the card title; the result in the ink, 15 px 700, between the scores: "Riley won by 2",
  "You won by 3", "Tied", "Playing now"; the scores `type-score` 26. Both lineups side by side as today; under each side its bench in
  13 px muted ("Bench: Ori +2"). "The whole season between you and Riley" stays.
- **The other games:** each pair "Riley and Ada" as two faces with names, the record in words under each in 12 px muted; no "VS"
  (the faces face each other across a 1 px rule); "Both set" stays.
- **Schedule (new, in Matchup under the other games):** `type-label` "Your schedule", a connected panel, a row a week: "Ep 1" (`type-num`
  16 muted), the opponent's face 28 and name, then at right the result in words ("Tied", "Lost by 2", "Won by 3") or "Next · Wed
  8:00 PM" or "Ep 8" style future rows with just the opponent; a bye "You sit out"; the next row the `chosen` lift. Then "Playoffs"
  rows: "Ep 12 · Semifinal" with the opponent once seeded, else "Top 4 go in"; "Ep 13 · Final". After the cut, the bracket as two
  rounds of pairs (faces, the winner's name in the ink, the loser's muted).
- **Standings:** the race in wins (A), rows with "2 wins, 2 ties · 21 points for" and the record `type-num` at right ("2–0–2" kept as
  the column's number, with "Wins, losses, ties" as the grid's column head, A4).
- **The reveal:** the game's slide leads with the week's result ("You lost to Riley by 2"), its chip "Lost".
- **The watch along's row:** "Riley · up 3" as the fact while the episode plays (A5: from the games read's matchups, at your moment).

## E. Waivers

- **The window:** on the waiver page's head, the episode timeline's strip (Ep 5 ● to Tue 8:00 PM) with "Open until Tue 8:00 PM" in
  `type-head`; closed: "Next window opens after Ep 6". Tonight's row: "Waivers open until Tue 8:00 PM" (the glance), the game's name
  as the card's title.
- **Owed:** the first line, when true: "Carter went home: pick a replacement", then "1 to replace · 2 claims left" muted.
- **Free or taken:** the players list: exclusive, a taken player at 55% with the owner's 20 px face over the photo's corner and
  "Riley's" under the name; shared, every holder's face stacked on the photo (at most 3, "+2").
- **Words:** "You may swap 1 player for anyone free"; "You're 1st in line of 4"; "2 points each time one of yours outlasts a vote";
  claims "run" (the process), a window "closes" (the deadline).

## F. The finale and the bell

The finale's glance line ("Finale · you win if Jenna wins" / "nobody can catch you" / "you can't catch Jordan") where `lifeWords`
can say it from the engine's scenarios; else "Finale next · 2 points behind Jordan". The finale push says the same after your reveal
of the episode before. The witness world writes real notices (A6: through the app's own notice writer, zt users only).

## G. The marks

Captain: a 20 px "×2" tag (the quiet tag) on the face's corner and "Captain" under the name, no white block (CAPT at
league-page.tsx). Double points: "Double points tonight" once in the episode's head, "+9 (×2)" in the why. Slots: the slot's tribe
colour as the 3 px foot. Ownership: "Only you have Jenna" in the why line when true. W15 and W20 (A7: pairwise frames only on the
page and Tonight at mid-season).

## States and ranges

2 to 13 episodes (the graph's x labels every 4th); 2 to 8 lines (9+ the band); a bench of 0 to 4; a player's moments 0 to 12 an
episode; a schedule of 13 rows (the panel is the page's, no inner scroll); 5 seats with a bye; a watcher; sam behind (only seen
episodes everywhere).

## Assumptions

- **A1:** a bank's graph starts at its lowest point (a `floor`), not 0.
- **A2:** the plate's total moves under the line.
- **A3:** the best lineup ignores slots and captains.
- **A4:** the record's number is kept in Standings' column, with the words on the row.
- **A5:** the opponent's name on the watch along's row comes from the games read.
- **A6:** the witness world's notices are written through the app's own writer.
- **A7:** W15 and W20 are framed pairwise only.
