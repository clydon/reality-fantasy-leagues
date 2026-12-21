## The finished pool's page: the structure (lane 7, part 8)

Intent (`intent:wireframe`, a markdown structure spec: the loop has no one to ask for a board, and earlier parts wrote theirs so).
Evidence: the witness world at the end and archived states (`game-types-world.js up --state=end|archived --pairwise --pools --predict`),
W2 Pool Party (Survival pool: pick who stays, never the same castaway twice, longest streak wins), W7 Nine Lives (Last one standing:
3 lives, a mulligan, a buyback, a second pick that counts; repeats allowed) and W6 Pick Two (Picks for points: two a night scored by
their moments, Ep 1 and the finale double); frames .ui-atlas/stories/game-types/l7p8-before/<state>-<who>/ (tabs-W2-*, tabs-W6-*,
tabs-W7-*, life-W2-*, life-W7-*). The witness first had no finale pick in W6 and W7 (every finalist is marked out at Ep 13, so the
fixture's chooser found nobody); fixed in game-types-world.js handPicks before these frames.

Once a pool is over the page answers **"How did my picking go, and what saved me?"** Today it answers "who won" (the end card, the
ladder, the season chart) and never shows your own picks as a season: the Picks tab steps one night at a time and its Every pick
grid shows five nights; Pick Two's Scores is a night at a time too. Extras are one phrase in a ladder row ("mulligan Ep 4") with no
word of what they saved.

### Screen inventory

| Screen | Rung | Change |
|---|---|---|
| Final tab (end, archived), every pool kind | structure | adds Your picks under the season chart; the ladder's words once it's over |
| Castaways tab (end, archived) | structure | "Season so far" says "Whole season"; a repeat pool's column says "Last picked", not "Used" |
| Picks tab (end, archived) | words only | a night nobody picked says so, never "Everyone who picked stayed in" |

### What fails today

| Where | Today | Failure |
|---|---|---|
| Final (all three) | ladder, the season chart | Your own picks, the whole season, are nowhere: the one record a pool player wants to look back on |
| Final (W7) | "Lost a life Ep 13 · mulligan Ep 4" in your row | The extras are a date, never what they did ("kept a life when Brady went home"); the buyback and the second pick unsaid unless spent |
| Final (W7) | "STILL IN" over the winner | Nobody is still in once it's over; the catalog's "last one standing marked at the end" |
| Final (W7) | "Out Ep 13 · 19 points" and the chip "OUT EP 13" | Said twice in one row |
| Final (W2) | "13 in a row now" | "Now" of a game that's over |
| Castaways (W7) | "Used Ep 13" beside Sharonda | "Used" is a never-twice word; in a repeat pool she was picked many nights |
| Castaways (all) | "Season so far" | The season is over (part 7 (2)'s leftover) |
| Picks, a night nobody picked | "Everyone who picked stayed in · No pick for it: you, Sam, Riley, Jordan" | Contradicts itself |

### Zones of Final once over, top to bottom (one job each)

1. **How they won** (built, the end card above the tabs; Pick Two's "You won by 13 points…" line).
2. **The ladder** (built): the final order. Words once over: a lives pool's top group is **"Last one standing"**, not "Still in"; an
   out row says its episode once (the chip), the line keeps only the tie-break ("19 points"); a streak row says "13 in a row, to the
   end" where it was "now".
3. **The season chart** (built): Every episode / Lives, episode by episode; Pick Two's points grid.
4. **Your picks** (new; pool-pick's, used's, fresh-picks' and extras' archived door). Job: *your season of picks at one glance, and
   what saved you*. Under the chart because it is the chart's own row, opened: the chart says *that* you stayed, Your picks says *who*.
   - **Heading** "Your picks" with one summary line in the game's own terms:
     - a streak pool: "13 of 13 stayed · 13 castaways used, 5 never picked";
     - a lives pool: "11 of 13 stayed · 2 lives lost · won with 1 left";
     - picks for points: "50 points from 24 picks · best Ep 10, +12".
   - **The nights**: one cell an episode, oldest first, wrapping (seven a row at 390): the episode number above, your pick's face
     with its first name under it, and its outcome on the face (a tick for stayed, a cross for went home; a second pick's face
     beside the first, smaller; Pick Two's two faces with the night's points under them, doubled nights saying so). A night without a
     pick is an empty cell "No pick". A forgiven night carries the mulligan's ring as the chart does. Each cell opens that night (the
     castaway's sheet at that episode).
   - **Extras** (only where the game has them; one row each, said even when unused): what it did, when, in words:
     - "Mulligan · Ep 4 · Brady went home; it kept your life";
     - "Second pick · saved you Ep 10 · Jelly went home, Sharonda stayed" (each night it saved, or "never needed");
     - "Buyback · not used" / "Bought back in Ep 6 · −2 points".
   - A watcher (casey) sees no section; someone out early sees theirs to the night they went out.
5. **Play again** (built; never on an archived game).

Archived is the same page as the end (the end card says "Ended Episode 13"); nothing in Your picks changes, since it reads the
game's own table, which archiving never changes.

### Not in this part (no witness)

Weekly goals (objectives, weeks-won) and head-to-head picks: no witness game in game-types-world.js; their own pages are missing too.
Left as before (BACKLOG 622).

### Considered and rejected

- **A row a night (13 rows):** complete but ~750 px of the same shape; the strip holds the same facts in two rows and the tap opens
  the night.
- **Your picks as its own tab (My picks once over):** a lineup game's Your team lives under Final (part 7 (2)); one place for the
  season's look-back, the same in both.
- **Folding Your picks into the chart's own row (a taller "You" row):** the chart's job is comparing everyone; faces in one row
  would break its grid.

### Open questions

- Should a streak pool's summary name the castaways never picked ("never picked: Aaliyah, Alexis…") or only count them? Counted;
  the Castaways tab lists them by "Yours".
