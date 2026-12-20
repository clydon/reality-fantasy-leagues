# Lane 4: Intent (structure), 2026-12-20

The first of three steps (DESIGN-PROCESS.md) for lane 4 of the game-type plan (PLAN-game-types.md): pools and survival. Then
[l4-pfd.md](l4-pfd.md) (what's noticed first) and [l4-shape.md](l4-shape.md) (the build spec). The witnesses, on "ZT Survivor 51"
(13 episodes, results through Ep 5, Ep 6 Wed): W2 Pool Party (the couch's real pool: pick one who stays, no repeat until you've used
everyone, longest streak wins), W7 Nine Lives (3 lives, one mulligan, one buyback for 2 points, a second pick every night, last one
standing), W6 Pick Two (two picks a night scored by their moments, Ep 1 and the finale double), W16 Together (co-op, from the catalog).
The people: alex (plays all four), casey (watches), sam (2 episodes behind). Skills: intent:organize (where things live, their
names), intent:journey (the pick, the night, the season's end).

## The job

A pool asks one small thing every week and one big question all season. The small thing: **who stays tonight** (W2, W7) or **who
do I pick** (W6), and the answer must be a tap from wherever the person is. The big question: **am I still alive, and how long is my
run** (W2's streak, W7's hearts), or **where am I in points** (W6), or **is the couch still alive** (W16). The grandma reads her
pick's face, her hearts and one line ("5 in a row · tied with Riley and Sam"). The data lover finds every run and where it broke,
every life lost and the pick behind it, when each extra was spent, the couch's split and who's safest.

## What today's frames show (.ui-atlas/stories/game-types/l4-before/mid-alex/, lane 1's after/<state>-alex/page-W2*)

- **The same move reads three ways and three games read alike.** The Games sheet (games.png) says "Your pick · locks Wed 8:00 PM"
  for Pool Party, Nine Lives and Pick Two: "Your pick" reads as done, and nothing says what each asks. Tonight's board (board.png)
  shows Ori under "YOUR PICK" for Pool Party: Ep 5's pick, with no word that he stayed.
- **Nine Lives leads with the wrong number.** Its plate (page-W7.png) is "Still in · best streak 9 ♥♥♥ 9 pts": a game ranked by
  who's still standing leads with a streak, "pts" is a code, and "9 in a row" after 5 episodes reads as impossible (the second pick
  counts, so it's 9 right picks). Hearts appear three times on one page (plate, My pick's head, "3 lives left" under the button).
- **Nine Lives' My pick explains instead of showing.** Four stacked rule lines, two dashed slots ("Tap here to ..." clipped), a
  42-word paragraph on the second pick, a sort "Received votes at Tribal Council and survived" with "0×" under four faces, and a grey
  "Choose who stays" button. No line says the mulligan was spent in Ep 4 on Brady.
- **No lives timeline, no run chart.** Standings (tabs-W7-standings.png) has hearts on the ladder and a face grid with shield, cross
  and arrow glyphs and a three-line legend; who lost a life when is only in the glyphs. Pool Party's Standings (tabs-W2-standings.png)
  has the face grid with names cut to "CAR...", "MAG...", and no run chart. Every row carries "Nudge".
- **The night doesn't say what it cost.** Nine Lives' Picks (tabs-W7-picks.png): "Riley's and Jordan's streaks ended: Carter went
  home". Riley lost a life and Jordan was bought back in; neither is said. The second picks aren't shown.
- **Picks' next episode is a footnote** ("Ep 6: 0 of 4 have picked · Picks show when it locks", tabs-W2-picks.png), and the door
  (door-W7.png) shows "ERIC Sam's pick" while that footnote says picks are sealed: two views, two answers.
- **Castaways is the show's stat table** (tabs-W2-castaways.png: Reward challenge, Won, Chosen to join a reward), nothing a picker
  needs: who the couch picked, who you've used, who's safe (BACKLOG 575.2).
- **The watch along's row is a dead end.** chip-W2.png: "5 in a row · tied with Riley and Sam / No pick this episode", no face and no
  way to pick. chip-W7.png: "3 lives" in numerals, no hearts. chip-W6.png: "Tied with Riley" and nothing else: no picks at all.
- **The door speaks in codes.** door-W2.png: "? NO PICK your pick 5", a "?" tile and a bare "5"; "EARLY" tag; "Streaks still going
  grow by 1 at the end" (a sentence to explain a number).
- **Pick Two's double is a code and its numbers disagree.** The header tag "×2 EP 1"; the finale's double isn't said. My picks says
  Cristian "0.9 an episode", Castaways says 0.0. Standings has no race though points decide, and "PTS", "▼1", "DUE", "SET".
- **"Used" said two ways:** "USED EP 4" and "PICKED EP 5" on one grid (page-W2-whole.png); nothing says the cycle ("you can repeat
  once you've used everyone"). Before the start (after/before-alex/page-W2.png) faces read "Used Ep 4" in a game starting Ep 6.
- **The end and archive mislabel the run.** Every loser's row says "Run ended Ep 13" (after/end-alex/page-W2.png) under a best run
  that ended long before; archived, the grid's "13" sits on "STREAK" (after/archived-alex/page-W2.png).
- **The bell is empty** at mid and at the end (bell.png, after/end-alex/bell.png) with three picks due.

## The structure

### A. The pick, a tap from anywhere (pool-pick, used, fresh-picks)

- **The move's words name the game's ask,** everywhere it shows (Games row, Tonight's card and strip, Home's plate and its "more",
  the bell, the watch along's row): W2 "Pick who stays · locks Wed 8:00 PM"; W7 "Pick who stays and a second · locks Wed 8:00 PM";
  W6 "Pick 2 · locks Wed 8:00 PM". Made: "Your pick: Danny" / "Your picks: Danny and Ori" (W6), never "Your pick" alone.
- **My pick (F)** keeps the tribe grid; used faces dim in place with one word, "Used Ep 4" (Ori's "Picked Ep 5" becomes "Used Ep 5").
  The head names the cycle once: "8 you haven't used · then everyone's back". The pick saves on the tap, Undo in the toast.
- **Picks' next episode is its own page,** the first Picks opens on while picks are open: "Ep 6 · locks Wed 8:00 PM", everyone's face
  with "Picked" or "Not yet" (Nudge lives here, beside "Not yet", and leaves the ladder), "Picks show at the lock" said once. At the
  lock the page turns into who picked whom, grouped by castaway, as Ep 5's is; ‹ Ep 5 goes back.
- **Castaways opens on a Picks chip** (before Reward challenge): each castaway still in, "Picked 4 times by the couch", your "Used Ep 3"
  or nothing, the safest first by episodes survived. A tap opens the castaway sheet; its foot is the move: **"Pick Danny for Ep 6"**
  (or "Used Ep 3 · back once you've used everyone", or "Your pick for Ep 6").
- **Sealed is one rule on every view:** others' picks show at the lock or never, as the game says; the door, Picks and the reveal read
  the same flag. Before the lock a face reads "Picked", never the castaway.

### B. The run (streak): ladder, run chart, pick grid

- **Standings:** the ladder ("Best streak"), then **the run chart**: a row a person, an episode a cell, stayed filled, a break a gap,
  the current run lit, yours white. A cell opens "Ep 3: Sam picked Eric · stayed". The face grid moves to **Picks**, under the episode
  pages, as "Every pick" (the catalog's F: "the pick grid in Picks").
- **A row's small line says the run in words:** "5 in a row now" or "Best 4 · Ep 1 to 4 · ended Ep 5"; at the end the best run's span,
  never "Run ended Ep 13". W7's counts picks, so it says "9 right picks in a row".

### C. Lives (still-in, extras): hearts first, the timeline under

- **Hearts are the lead wherever lives rank** (W7): the plate "Tied 1st with Sam · 1 life ahead of Riley" beside the hearts; the
  chip the hearts; the ladder's hearts; once on a page (the plate), never again in My pick's head.
- **The lives timeline** (E and F): Standings under the ladder, "Lives after each episode", one stepped line a person (the race chart's
  component, lives on its scale), events named where they happen: "Mulligan", "Lost one", "Back in". A step opens "Ep 5: Riley picked
  Carter · lost a life". The legend and glyphs go.
- **Last one standing:** a ladder row out of lives dims with "Out Ep 8"; at the end the winner's line is "Last one standing: Sam".
- **Extras (mulligan, buyback, second pick):** My pick's foot, "Your extras": "Mulligan · used Ep 4 on Brady", "Buyback · ready · costs
  2 points". A glance view shows an extra only while it can save you this episode ("Mulligan ready"; on your last life "Buyback
  ready · 2 points"); alex has neither, so his cards carry none. The second pick is a slot named for what it asks, "Also stays",
  and the outcome shows before saving: "Jenna and Ori · both must stay, or you lose a life".

### D. Pick Two (fresh-picks, multipliers)

- **Standings leads with the race** (lane 2's RaceChart: points decide), rows in words ("0 points in Ep 5", "down 1"), the grid's
  head "Points", Ep 6's cells "Picked" or "Not yet".
- **Double points, said once a place:** the header's tag "Ep 1 and the finale count double"; Scores' Ep 1 head "Double points" and
  each number's why "6 · 3 doubled"; on the finale's night the glance views' one mark is "Double points tonight".
- **Each castaway is one number:** My picks' "an episode" and Castaways read the same table (lane 3's A25 rule).

### E. Together (co-op)

- **Tabs:** "Tonight" (your answer), "The couch" (the lead), "Castaways". The plate: the couch's hearts and "Ep 6 of 13 · 2 lives left".
- **The couch tab:** the lives over the season (the same stepped line, one for the couch), then a night a row: the question, everyone's
  answer as a face with it, right or wrong, and "Saved by Riley and Sam" or "Lost a life". The rule said once: "The couch keeps its
  lives if one of you is right" (or most, or all).
- **The end:** "The couch won · 2 lives to spare" or "The couch lost in Ep 9 · 8 nights saved", each person's hit rate one tap down.

## Every view, every state (C card, E expander, G glance)

| View | W2 / W7 mid-season | W6 | W16 |
|---|---|---|---|
| Tonight's card (C) | Lead line; your pick's face: due "Pick who stays · locks Wed 8:00 PM", set "Danny · your pick", after "Ori stayed" | "Tied 1st with Riley"; your 2 faces with points | hearts, "The couch has 2 lives left" |
| Tonight opened (E) | run chart (W2) or lives timeline (W7), everyone's picks as sealed or shown | everyone's picks this episode, the race | the night's answers |
| WA chip (G) | "1st" / hearts | "1st" | the couch's hearts |
| WA row (C) | the lead, then your pick's face "Danny · your pick" (or the move, or "No pick for Ep 6 · counts as a miss") | your 2 faces with tonight's points, never "N playing" | your answer and "3 of 4 answered" |
| WA door (E) | everyone's pick tonight (faces, sealed or shown), the run or the hearts compact; no "?", no "EARLY" | everyone's picks, their points live | everyone's answers at the lock |
| Games row (C) | the move, else the lead's G | same | same |
| Home plate, strip (G) | the move, else "5 in a row · tied 1st" | same | same |
| Bell, push (G) | "Pool Party: pick who stays · locks Wed 8:00 PM"; held: "Episode 6 results are ready · 3 games"; after reveal: "Pool Party: 6 in a row", "Nine Lives: you lost a life · 2 left" | "Pick Two: up to 1st" | "Together: the couch kept its lives" |
| Reveal's slide (C then E) | your pick's face and "Ori stayed · 6 in a row"; W7 a heart emptying "Carter went home · you lost a life · 2 left"; the ladder reorders | your faces, the points, the race steps; Ep 1 "Double points" | "The couch saved it · Riley and Sam got it right" |

**States.** Before the start: the rule as three pictures ("Pick who stays", "Not twice till you've used everyone", "Longest run wins";
W7 adds three hearts, "A mulligan forgives your first miss", "One buyback"); no places, no used faces, no streaks; the first pick is
the move and comes first. The final: the finale card names the stake ("Pick who wins · your 12 in a row rides on it"; W6 "The finale
counts double"; W7 the hearts of who's still standing); W2's "Who wins?" pick stays the move. The end, after your reveal only: "You won ·
13 in a row · 4 longer than Sam"; W7 "Last one standing: Sam · you were 2nd"; W16 "The couch won". Archived: the same read-only.
A watcher (casey): "Riley leads · 6 in a row", "Sam leads · 3 lives", nobody white. Behind (sam): everything at Ep 3.

## Labels

| Thing | Label | Rejected |
|---|---|---|
| The pool's move | "Pick who stays" | "Your pick" while due |
| A used face | "Used Ep 4" | "Picked Ep 5" beside it |
| The cycle | "8 you haven't used · then everyone's back" | "10 used this time round" |
| A run | "5 in a row" / "9 right picks in a row" | "best streak 9" in a 5-episode season |
| Lives | hearts; "1 life ahead of Riley" | "3 lives" numerals at a glance, "9 pts" |
| The second pick | "Also stays" | "Second pick · Tap here to ..." |
| The double | "Ep 1 and the finale count double" | "×2 EP 1" |
| The co-op's end | "The couch won" / "The couch lost in Ep 9" | a winner's name |

## Open questions (the user's to overturn, named on the story)

1. The face grid moves from Standings to Picks ("Every pick"), the run chart taking its place.
2. Nudge moves from the ladder to Picks' next-episode page.
3. An extra shows on glance views only while it can save you this episode.
4. W7's streak stays counted in picks, said as "right picks in a row" (an engine change to count nights would change who's ranked).
