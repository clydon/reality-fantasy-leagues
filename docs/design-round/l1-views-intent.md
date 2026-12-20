# Lane 1's views: Intent (structure), 2026-12-19

The first of three steps (DESIGN-PROCESS.md) for lane 1 of the game-type plan: what goes in each view's slot for a game, in each state
of its life, for a player and for a watcher. Then [l1-views-pfd.md](l1-views-pfd.md) (what's noticed first) and
[l1-views-shape.md](l1-views-shape.md) (the build spec). The witnesses are the couch's three games on ZT Survivor 51: W1 Lineup League
(Weekly Lineup, a points race), W2 Pool Party (Survival Pool, longest streak wins), W3 Couch Cup (Outlast, a points race over a
drafted team). The people: alex (plays all three), casey (on the couch, plays none), sam (two episodes behind).

## The job

Wherever a game appears, a glance answers three questions in this order: **is anything due from me**, **where do I stand**, and
**what did my people do**. The grandma reads all three with no legend; the data lover opens one tap to everyone, every number and why.
The game page answers the same questions at full size; the smaller views are not summaries of it but the same answers in less room.

## What today's frames show (mid-season, alex, 390 px)

One game, four places. At the start of Episode 6, Lineup League reads **"1st"** on the watch along's chip (ranked by tonight's points,
all zero), **"3"** on Tonight's opened card (Episode 5's night alone), **"Tied 2nd"** on the Games sheet and the page. The rest:

- Tonight's board rings you in yellow and says ties as "T1"; its rail is coloured dots with no names (a legend in the head).
- The watch along's Pool Party row says **"4 playing"**, its door's rows read "5.0" for a streak of 5; the doors have a "VS" badge,
  one-letter faces ("Y", "J", "R"), a dashed "EARLY" badge and an instruction line ("Tap anyone to compare lineups").
- The page's plate says "pts" ("21 pts · 1 pt to catch Jordan"); Couch Cup's page says "Draft · how far yours go" under its name and
  "2 of 3 still in" where the watch along says "2 of 4 still in".
- Home's show tile wears "1ST" with three games on the show (which game?). The bell is empty: no line says a result is ready.
- At the finale (alex has watched Episode 12 of 13) nothing says so: Couch Cup's plate reads "1st · 39 pts · 6 pts ahead of Jordan",
  the Games sheet and Home show the week's moves, and the page carries two yellows (the "REPLACE" tag and "Replace all 2").
- The "before" frames shot so far are the same as mid-season's (the fixture's not-started state isn't distinct yet), so the before
  state here is designed from the code: today a game not started reads "T1" on Tonight and "Nothing to set yet" on its page.

## One model for every view

**Where a game is, for the person looking** (`lifeOf`, their own copy: sam's games are where sam has watched to): before the start,
the draft, mid-season, the finale next, won or ended, archived. Two overlays on top: **held** (results are in past your mark and you
haven't revealed them) and **watcher** (on the couch, playing none of it: who leads, nobody ringed).

**The slots, in one precedence** (the plan's): the move when due, then the lifecycle card, then the lead, then yours, then one mark.
A view shows as many slots as its size holds, always from the top of that list.

**The place is the season's, as of your mark.** During the watch along that includes tonight's early points at your moment, never
tonight's points alone. Every view reads the same seats, so one game never shows two places.

**Three forms of the lead's words** (`leadWords` in src/lib/game/modules.ts, plus one new field):

| Form | Where | W1 (alex) | W2 (alex) | W3 (alex) |
|---|---|---|---|---|
| **The line** (G, stands alone) | bell, push, Home's plate line, the page's plate | Tied 2nd · 1 point behind Jordan | Tied 1st · 5 in a row | 1st · 2 points ahead of Jordan |
| **The chip** | beside a fact: the watch along's chip, a card's right edge | 2nd | 1st | 1st |
| **The fact** (new: the line less its place, the tie in words) | under a game's name beside its chip | Tied with Riley · 1 point behind Jordan | 5 in a row · tied with Riley and Sam | 2 points ahead of Jordan |
| **A watcher's** | casey, everywhere | Jordan leads · 1 point ahead of Alex | Alex and 2 more lead · 5 in a row | Alex leads · 2 points ahead of Jordan |

The rule: **a place is said once in a view.** Where a chip shows it, the words beside say the fact; where the words stand alone, they
say the line.

**"Ep 6" and "Episode 6"** (the user's answer): "Ep 6" wherever a game is said in one line (a chip, a card's line, the Games row, the
bell, the push, the plate's line); "Episode 6" in headings and on the expanders and full pages. So the held line on the bell and the
push is **"Ep 6 results are ready · 3 games"**.

**How long a finished game stays out front:** its end card shows on Tonight, its row in Your games and the champion plate on Home
until the next game on that show starts (the user's answer for the plate, used for all three so they leave together), or until it's
archived. Then it lives in the archive.

## The views

### 1. Tonight's card (C closed, E open)

**Job:** last episode's story for each game: where you stand now and what your people did.

| State | Closed card, in rank order | Opened |
|---|---|---|
| Before the start | In Up next (not in Last time's board, which lists games that played): the name; "Starts Ep 6 · 4 playing"; who's in as faces with names; Join for a watcher when it takes joiners. No place, no rail, no zeros | How it plays in three pictures, who's in, the door to the game |
| The draft | In Up next: the name; "Your turn in the draft" (the dot) or "Draft Sun 7:00 PM · you pick 3rd" or "Riley's turn · you're next"; your picks so far as faces | The last three picks; the door to the draft |
| Mid-season | The needs-you dot by the name when a move is due (the move itself is Tonight's strip, the screen's one yellow); the chip (your place); the fact; your people with last episode's points (a lineup's bench after a hairline only when a bench player outscored a starter) | Everyone at their season totals with last episode's change (you the white lift), then everyone's night (each lineup with its points); the door to the game |
| The finale next | As mid-season, the fact replaced by the finale line: "Finale · you win if Jenna wins" | Every scenario for everyone; the door |
| Won or ended | The end card's C: the chip is your finish; the fact "You won" / "Riley won" / "You and Riley tied"; the podium as the face row (three faces, names, places under) | The season's line (the Final tab's, compact) and its bests; the door |
| Archived | Not shown | |
| Watcher | No chip; the watcher's line; the night as faces (each with last episode's points, the best first); Join when it takes joiners | The same as a player's, nobody ringed |

Left out: the rail of coloured dots (a legend nobody has), the "You" and "Ep 5" columns, "T2", the yellow ring. The rail's job (the
spread) moves into the opened card, where names sit beside the numbers.

### 2. The watch along: chip, row, door

**Job:** in a two-second glance between scenes, where you stand in every game and how your people are doing tonight, without taking
the chat's room (about two thirds of the phone).

**The chip** (one a game): a word of its name over the chip form, and nothing else.

| State | Chip | Row: the fact, then your people |
|---|---|---|
| Mid-season | The season place at your mark: "2nd" (never tonight's alone) | The fact; your people with tonight's points (a lineup: starters, the bench after a hairline, dimmed; Outlast: your team, out ones in place; a pool: your pick, "Your pick") |
| A game's first night, before anyone in it scores | "New" | "First night · 4 playing"; your people at 0 |
| The finale | The place | "Finale · you win if Jenna wins"; your people |
| Decided at your mark (the finale's last result left nobody able to catch up) | "Won" (green) or your finish, "2nd" | "You won" / "Riley won · you were 2nd"; your people |
| Every other kind (questions, calls, bingo, co-op, picks by moments, a slate) | Its chip form ("4 of 6", "1 bingo", "2 lives") | Its own fact and yours C ("4 of 6 right · 2 waiting" and your answers ticked), never "N playing" |
| Watcher | No Yours panel; the cast rail alone, as built | |

**The door** (E): the chosen game's card in the top. In rank order: the name and an "Early" quiet tag (the why one tap away); the
place big with "of 4" and the fact; everyone at their season totals as faces with names (real pictures, never letters), tonight's change
beside each, yours the white lift; the kind's own part (a lineup: compare your lineup with one person's, chosen from a row of their faces,
no "VS"; Outlast: everyone's team, out ones dimmed; a pool: everyone's pick this episode and their run). Its fold returns the split.

**The top, two layouts** (both built; the user picks on real renders, `?wa=swipe` for the second):
- **A, chips and row, decluttered:** chips as today but the game's colour as a small square by its word (not a bar under every
  chip), the fact in sentence case (not tracked capitals), no white rule on each face in the row (the whole row is yours), the rail's
  opener a plain chevron over its fade (not a boxed button).
- **B, the swipe pager:** the same chips as the pager; under them one card a game in a sideways track, the next one peeking at the
  right edge; swipe or tap a chip, either moves the other; Calls the last chip and the last card. A card holds what fits without its
  own sideways scroll.

### 3. The Games sheet row (C)

**Job:** a launcher: every game you play, what kind it is, whether it needs you, where you stand.

| State | Line under the name | Right |
|---|---|---|
| Before the start | "Starts Ep 6 · 4 playing" | none |
| The draft | "Your turn in the draft" or "Draft Sun 7:00 PM · you pick 3rd" | the dot when it's your turn |
| Mid-season | The move when due ("Pick who stays · locks Wed 8:00 PM"), else the fact (which names the kind: "5 in a row · tied with Riley and Sam" is a pool, "2 points ahead of Jordan" a points race) | the chip; the dot when due |
| The finale next | The finale's move when due, else "Finale · you win if Jenna wins" | the chip |
| Won or ended | "You won" / "You and Riley tied" / "Riley won" | your finish ("1st" in green when you won) |
| Archived | In an Archive group at the foot of Your games, folded: "Ended Ep 13 · Riley won · you were 2nd" | none |

Left out: "N playing" mid-season, the faces of who's playing, the "tied" word over the number (the fact says it), the two-word kind
lines ("Draft · how far yours go").

### 4. Home's plate and strip (G, C)

**Job:** the one thing to do now on this show, else how the show stands for you.

| State | The plate |
|---|---|
| Held (results past your mark) | "Reveal the results", "3 games · every game at once"; nothing about any game's result |
| Before the start | The new game's first move (Join, set your lineup) as the move |
| The draft | "Your turn in the draft", "Couch Cup · pick 3 of 12" |
| Mid-season | The move first (today's plate), else "All set for Ep 6" |
| The finale next | The finale's move ("Who wins?", "Couch Cup · locks Wed 8:00 PM"), else "All set for the finale", "Couch Cup · you win if Jenna wins" |
| Won or ended, after your reveal | **The champion plate:** "You won Lineup League" (or "Season 51 is over" when you won none), a line a game ("Couch Cup · Riley won · you were 2nd"), the winners' faces; a close button. It stays until the next game on that show starts or you close it |
| Watcher | The same plate with the watcher's words ("Riley won Lineup League") after their own mark passes the finale |

The strip ("Also Pool Party and 1 more") stays as built. Home's show tile drops its unexplained "1ST" when the show has two or more of
your games (it can't say which).

### 5. The bell and the push (G)

**Job:** tell you what changed when it's yours to know, and never before.

| When | The push | The bell's line |
|---|---|---|
| A game starts | "Lineup League starts Wed", "4 playing · set your lineup by 8:00 PM" | "Lineup League starts Ep 6" |
| Your turn in a draft | "Your turn in the draft", "Couch Cup · pick 3 of 12" | "Couch Cup: your turn in the draft" |
| Results in, before your reveal | "Ep 6 results are ready", "3 games · reveal when you've watched" | "Ep 6 results are ready · 3 games" |
| After your reveal | none (you just saw them) | one line a game: "Lineup League: Tied 2nd · 1 point behind Jordan" |
| The finale next (your mark at the episode before it) | "Finale tonight", "Couch Cup: you win if Jenna wins" | "Couch Cup: finale tonight · you win if Jenna wins" |
| A game won or ended, after your reveal, when the final results land | "You won Lineup League" / "Lineup League: Riley won", "you were 2nd · final results" | the same line |

sam, two behind, gets the held line for each episode he hasn't revealed and no finale line (it would come from results he hasn't seen).

### 6. The reveal's game slides

**Job:** the moment each game moved, for every game, in its own measure.

- **A slide a game**, in the page's order (today only the first game's lineup shows): yours first (your people with their points; a
  pool's pick "Stayed" or "Out"; Outlast's who went home), then the lead moving (the ladder reorders, your place in words).
- **At a season's end, every kind says "You won"** on its own slide, not only inside the table: a winner's slide a game (the podium, the
  winner, your finish), the first words always the winner and your finish.

### 7. The game page's lifecycle cards (F)

| State | Under the title, before the tabs |
|---|---|
| Before the start | The before-start card: "Starts Episode 6", who's in (faces, names), how it plays in three pictures, the first move when it opens. No places on any tab for any kind: Standings is "Who's in" |
| The draft | The draft card: whose turn, the clock, your next pick; Draft and Board tabs |
| The finale next | The finale card: what must happen for you, in one sentence with the faces it hangs on ("You win if Jenna wins"); the move above it when due; every scenario one tap down |
| Won or ended | The end card first: the podium, your finish, your season in one number; it swipes to your season on the line and the season's bests |
| Archived | The end card read-only, "Ended Episode 13", the final standings; no moves |
| Watcher, ended or archived | The same look-in. Never Join on a game that's over |

## The drill tree

| Level | Questions (grandma · data lover) | Verdict |
|---|---|---|
| Tonight's card | Where am I, did my people score · everyone's night | **Restructure** (dots and columns to a card) |
| Its opened card | Who's ahead · every lineup and total | **Repaint** (names beside numbers, ties in words) |
| The watch along's chips and row | Where am I everywhere · tonight's points per person | **Repaint** (season place, the square, sentence case); **restructure** the row for kinds with no people |
| Its door | How close is it · everyone's totals, a lineup compared | **Restructure** (season table, real faces, compare by choice) |
| The swipe pager | (the same) | **New**, behind a switch |
| The Games row | What needs me, how I'm doing · the kind | **Repaint** (chip and fact), **new** archive group |
| Home's plate | What do I do now · (none: the depth is the page) | **New** champion and finale plates; held kept |
| The bell and push | What's new for me · (none: it opens the view) | **New** lines (start, draft, held, finale, end) |
| The reveal | What happened in each game · every slide | **Restructure** (a slide a game), **new** end slides |
| The page's lifecycle cards | Has it started, can I still win, who won · every scenario, the season's line | **New** before-start and archived; **restructure** the finale (to the top) and the end (first) |
| A person, a castaway, an episode | Unchanged here; the family lanes take them | **Keep** (lane 1 changes none of them) |

## Decisions

- **The chip and the fact.** A new `fact` form of the lead's words, so a view that shows the chip never repeats the place. The full
  line stays for the views where the words stand alone.
- **Tonight's card loses its columns.** The board's grid needed a legend for its dots; the card reads in words and faces. The spread is
  one tap down.
- **The move lives in Tonight's strip, not on each card** (one yellow a screen); a due game's card carries the needs-you dot.
- **"Ep 6" at the glance size** overrides the plan's held line "Episode 6 results are ready": the user's answer came after it, and a
  phone cuts a push's title after about a dozen letters (the user, 2026-11-01).
- **The wa's end chip is your finish** ("Won" or "2nd"), not the winner's name: a chip at 50 px can't hold "Riley won", and the chip is
  about you; the row says who won.
- **One exit for a finished game** across Tonight, Your games and Home: the next game on that show starting, or the archive.

## Open questions

- The reveal at a season's end: the plan asks for the end card as three slides; with three games ending that is nine. One winner slide a
  game in the reveal, with the line and the bests on the page's end card, or three slides a game? (PFD's load question; see the pfd doc.)
- The watch along's top: A or B (both built).
