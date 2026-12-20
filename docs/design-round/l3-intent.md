# Lane 3: Intent (structure), 2026-12-20

The first of three steps (DESIGN-PROCESS.md) for lane 3 of the game-type plan (PLAN-game-types.md): drafts and seasons. Then
[l3-pfd.md](l3-pfd.md) (what's noticed first) and [l3-shape.md](l3-shape.md) (the build spec). Part 1 is W3 Outlast (the couch's
Couch Cup: a snake draft of three, each castaway a point for every one who goes home before them, waivers to replace who went home,
side bets, and the real game's "Who wins?" opening on the finale's eve). W5 (Best Ball, an auction, waivers), W14, W17 and W18 are
parts 2 and 3. The people: alex (plays), casey (watches), sam (behind). Skill: intent:organize (where each thing lives, what it's
called).

## The job

Outlast asks one decision of a player all season (the draft), then asks them only to watch: "Pick 3, then cheer for them to last"
(Start a game's own line). So everything after the draft serves three questions: **who of mine is still in**, **where does that put me**,
and **did I draft well**. The finale adds a fourth: **who do I say wins**. The grandma reads her faces, lit or dimmed, and her place in
words; the data lover finds every pick by round and what it has earned since, the season's line, and why each number is what it is.

## What today's frames show (.ui-atlas/stories/game-types/l3-before/mid-alex/ and lane 1's after/<state>-alex/page-W3*)

- **The draft board disappears with the draft.** While it's on, the page has Draft, Board and Castaways; after it, nothing shows who
  was picked in which round, so "who drafted best" (the one question an Outlast season settles) has no home.
- **Outlast's points are said four ways:** Standings' rows "+2 each vote they outlast", its footnote "Each castaway earns a point for
  every boot they outlast", Scores' "Everyone still in earned a point", the final's "+1 a boot". And the numbers disagree: Scores says
  alex made +6 in Ep 5 where the season grid says 2, and the grid's row (2, 2, 2, 2, 2) doesn't add up to its 21.
- **Standings has no race,** though points decide the game (points-graph-shows-points): lane 2 drew it for lineups only.
- **The watch along's row counts a castaway traded away** ("2 of 4 still in", Aaliyah "Out") where My team says "2 of 3", and puts
  each face's season total as "+6" mid-episode, read as six points tonight.
- **No finale call:** the witness has none (the real Couch Cup asks "Who wins?" from the finale's eve, 3 points: finale-call-opens-late).
- **The merge** (the season's turn) is nowhere on Scores or the grid.

## The structure

### A. The draft board, kept (draft-board F; the catalog's "after")

- **Where:** a section of **Standings**, under the rows and the season grid, headed **"The draft board"** (the word the draft's own
  Board tab taught; the reader who looked for "Board" finds it by name). Standings is the comparison page, and "who drafted best"
  is a comparison. Not a fifth tab: four already fill 390 and a fifth would scroll the tab strip, hiding one. Not My team: it would
  show only yours. At the end it sits under the end card's Final tab (the season's verdict), and archived the same, read-only.
- **What:** the board as the draft made it (a column a person in draft order, a row a round), each pick its face, name and what it has
  earned in this game since, dimmed with "Out Ep 5" once gone (never folded); a pick later traded or dropped keeps its cell, marked
  "Dropped Ep 1". Under each column, that person's points from their own picks. One line over it names who drafted best ("Riley
  drafted best · 18 points from their picks"), and the best single pick is ringed ("Best pick").
- **Variants (one structure):** a keeper's cell says "Kept"; a dealt draw says "Dealt at random" for its rounds; an auction shows each
  price under the face (budget, part 2); a redraft is a board per draft with a two-way switch (W17, part 3). A draft before the pick log
  (no draftLog) shows each person's picks without rounds, "in no order" said once, never guessed.
- **Glance views get nothing new after the draft:** the lead fills them (the catalog's "-" for draft-board at mid and after).

### B. Outlast's points, one sentence (the rule's home, then its echoes)

- **The rule's sentence** (Rules and Standings' foot): "Each of your castaways earns a point every time someone goes home before
  them." Its short form wherever a count shows: **"2 still in · +2 each time someone goes home"** (Standings' row, My team's head, the
  watch along's door). "Boot", "vote they outlast" and "a boot" go: Survivor's slang in a game on any show.
- **Every number agrees with the engine:** an episode's change is the season's line's step (the same number on Scores, the grid, the
  plate, the reveal); the grid's cells add up to its total, and what no episode holds (side bets, a pick's starting point) is a
  column of its own with its name ("Bets"), so the row sums.

### C. The race on Outlast's Standings

The lane 2 race (RaceChart) heads Standings wherever points decide, Outlast included; the episode's "went home" strip goes under it
as the last episode's note. One component, no Outlast-only graph.

### D. Your team on the glance views (team-roster C)

- **Your team is who you hold, and who went home while you held them.** A castaway you traded or dropped isn't counted ("2 of 3 still
  in" on every view).
- **On the watch along's row, a face says still in or "Out Ep 5"**, never a season total as "+6"; during an episode, "+1" appears only
  when someone goes home and yours earned it (the live read's step), and the door carries the totals.

### E. The finale's "Who wins?" (season-calls)

- **The witness asks what the real game asks:** "Who wins?", 3 points, open for the season's last episode (opens { last: 1 }).
- **When due, it is the move** (the composer's precedence: the move before the lifecycle card): Tonight's card, the strip, Home's
  plate, the Games row, the bell ("Who wins? Couch Cup's call is open") with "locks Wed 8:00 PM".
- **When set, the call is a mark on the finale card:** "Your winner: Jenna · still in"; on the page, the call sits in the finale card.
- **After:** "You called it: Sharonda won · +3" or "Sharonda won · you called Jenna" on the end card, once.

### F. The merge, a quiet tag (events)

The first episode after the merge carries "Merge" on Scores' episode head and over its grid column; nothing else (the catalog's C:
"a quiet tag on the episode"). Bounties, roles and the top twist: W14, part 3.

## Labels

| Thing | Label | Rejected |
|---|---|---|
| The kept board | "The draft board" | "Board" alone (ambiguous after the draft), "Draft recap" |
| Who drafted best | "Riley drafted best · 18 points from their picks" | "Draft grade", "MVP" |
| A pick's worth | "6 points" under the face | "+6" (reads as tonight's) |
| Outlast's rule | "+2 each time someone goes home" | "boot", "vote they outlast" |
| The call | "Who wins?" / "Your winner: Jenna" | "Finale prediction" |

## Open questions (the user's to overturn, named on the story)

1. The board on Standings (not a tab, not My team).
2. "Each time someone goes home" in place of the show's own word for an exit.
3. The witness gains the real game's "Who wins?" (W3's frames for later lanes change at the final and the end).
