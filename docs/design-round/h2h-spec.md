# Head to head on a show: a week, drawn

**A drawing for a yes or no. Nothing in the app changed.** Notes 1163, 1164, 1176 and 1117: a league played head to head barely says who
you're up against, and its table can't be read. Drawn 2026-12-31 on `h2h-draw`: Intent, then Perception-First Design, then Impeccable, once
each, one check, one batch of fixes.

- The drawing: `src/new/dev/h2h-lab/` (`node scripts/dev-test/lab-static.js h2h-lab`; its addresses are at the top of `lab.tsx`).
- Its pictures: `scripts/dev-test/h2h-shots.js`. Today's screens: `scripts/dev-test/h2h-today.js`.
- Its data: a head to head league on Survivor 51 with made-up people, played by the real routes (`scripts/dev-test/h2h-world.js`).
- Its arithmetic: `src/new/dev/h2h-lab/model.ts`, tested in `tests/h2h-lab.test.js`.

## 1. What a week has to do

"I'm going up against somebody this week, he has a player who's either a boom or a bust, can't wait to see." Three questions, in the order a week asks them:

1. Before: who have I got, and which of theirs should I be afraid of?
2. While I watch: am I ahead?
3. After: who won, by how much, and where was it won or lost?

One rule holds all of it together: **a matchup is one thing, drawn at four sizes from one read.** You're always on the left and they're always on
the right, whether it's a row on Tonight, the head of the page or the reveal. What's learnt before the episode is where it's looked for after it.

The first view (390 by 844) has to pass five tests:

| | |
|---|---|
| R1 | Who I've got, in two seconds: two faces and two names, each on their own colour |
| R2 | You're on the left at every size, with the white rule over your half |
| R3 | The one to be afraid of is one tall bar, seen before it's read |
| R4 | Four blocks at most: the tabs, the two of you, the one to watch, the start of the teams |
| R5 | No number from beyond what this person has seen, anywhere |

## 2. The screens

### The game's page, on its Matchup tab

The page opens on Matchup, which becomes the first tab, and on the next game, not the last one. (Mid-episode and with nothing to come, on the
one that's on, or the last.) My team, Season and Castaways follow. My team keeps its yellow dot while a lineup's owed, so the move isn't lost.

**The head.** Two halves in the two people's own colours, their faces standing on it. "Episode 6" on top, with an arrow back and one on. Between
them: when it locks, and once there are points, the two scores. Under each: the name, then "Won 2 · Lost 2 · Tied 1". A line more only when it's
true: "Lineup not set yet", "Hasn't watched yet".

**Before.**
1. *Watch out for* somebody: the one on their team, and not on yours, with the biggest single episode so far. Their photo, and every episode of
   theirs as a bar, the best and the worst with their number. Not there before anybody's scored, or when you have all the same people.
2. *The teams*, side by side: yours by Starting and On the bench, theirs by "Only Rose has" and "You both have". Each person's episodes as small
   bars, and their points on a usual night. "Who Rose starts shows when it locks" at the foot (section 4).
3. *Last time* you two played, then *Also this episode*: the other games.

**During.** The same page: the scores in the head, "You lead by 4 so far", the lines across as they fill, the other games. It moves only with what
this person has watched or called.

**After.** "You beat Rose by 4", then the lines across. The one that decided it comes first and larger, under "Where it was won" or "Where it was
lost". Under each person, what they got their points for, a number each, in under the total they add up to. Those you both started sit together, since they cancel out. The benches come last, and one who'd have turned it says "Would've won".
Then the rest of the league.

### The other sizes

| Where | What it says |
|---|---|
| The game's tile on Games | Its name and your place; the episode; you and them as a row; both teams' faces. After: the score and "You beat Rose by 4" |
| Tonight | Under Watch Episode 6: the same row |
| The watch along's games | The same row with the score so far |
| The reveal's card for this game | "You beat Rose by 4", the head, the lines across (no benches), the rest of the league, "Still 3rd of 6" |
| Everybody else's games | Rows: face, name, place before and score after. Each opens the same page as your own |

### Season (today's Standings tab)

Standings by games won: the columns are named Won, Lost, Tied and Points, and Tied is there only once somebody has one. "Top 4 go to the playoffs"
is a line across the table where it falls. Then your schedule, a row an episode: who, Won, Lost or Tied, and the score. Then what's to come. Once they start,
the playoffs go on top, their games the same rows.

### Somebody's sheet

Every game of theirs as the same rows as your schedule, then who's scored for them: each castaway's episodes as bars, white where they were
started, and the total. It takes the place of the L W L L T table.

### What was covered

A normal week, a tie (as now, and settled), an odd number playing (the middle score, which is what the app does now, and a week off, which a league can
choose), the semifinal and the final, a computer player who hasn't set theirs, one castaway
left, somebody who hasn't watched yet, ten and eleven letter names, six playing and two, points ten times the size. The points are release 5.67's (twice as big as before). Every picture is at 390. 412 and 360 were
checked before the points doubled, and not again since.

## 3. What there is, and what would be new

**There already**, in `GameView` (`src/lib/game/game-view.ts`): `matchups` (last, next, the record, the schedule, the playoffs), `games` (the
league's other games), `castWeeks` (every castaway's points every episode), `table[].weeks` (who each person started and benched), `locked` (the
two lineups). What a live night knows is in `liveGames` (`src/lib/server/live-games.ts`), counted only from what this person has seen or called. The home card
has `match` (who's next). All of it is the viewer's own copy, so nothing's ahead of them.

**New reads**

| What | Why |
|---|---|
| Any episode's match for any two (`Match` in the drawing's `model.ts`) | The arrows, and opening somebody else's game. It's arithmetic over the fields above, so no new query on the game's page |
| Both teams' people on the game's card | The faces on the tile. The card has the opponent's name now |
| Every reason somebody got points | `weeksOf` keeps the three biggest (`whyOf`), so on a big night the reasons don't add up to the total |
| Whether they've set theirs, and whether they've got to this episode | The two lines under a name |
| The live scores of everybody's game | The rows during. `liveGames` works out everybody's night already |

**With an odd number playing**, whoever's left over plays the middle score: half score more, half less. The page says it that way, with the score where
the other person's would be. A league set to sit them out says "Nobody to play this time", and the record doesn't move.

**New parts:** the head, the row, the lines across, the bars for episodes. The row is one component wherever a matchup's said. The head should
be checked against the sports matchup's (`src/new/sports/matchup/hero.tsx`): same shape, two halves with the score between; it's built on teams' colours and
logos where this one has people, so one frame with two fillings.

**New rules:** the tie, if it's a yes, and the lineup before the lock, if it's a yes (section 4). Nothing else.

**What it replaces**

| Today | Then |
|---|---|
| `MatchupTab` in `league-page.tsx`, which opens on the last one | The page above |
| `MatchupBody`, `PairRow`, `PairedLineups` in `game-week.tsx` | The head and the lines across |
| `PersonSeason` in `game-week.tsx`: L W L L T over the episodes, the points grid, Bench cost and its sentence | Somebody's sheet |
| Head to head's slide in `reveal-slides.tsx`: who won and by how much, your people and the places, never their people | The reveal's card |
| "{name} next" on the tile (`glance.ts`) | The row |
| The Standings tab's record in one cell | A column each |

**What stays and isn't drawn:** the picture and the Watch buttons at the top of the game's page, and the graph of wins on today's Standings tab.
**What goes:** "Left on the bench", and the table of W, L and T, on the Standings tab. Somebody's sheet as it is today was read in the code, not
photographed, so the story has no picture of it; nor of the watch along.

**At bigger points:** three figures a person and four figures a season fit. A big night's pair gets tall, since every reason is listed (five lines at
most so far), and a long reason wraps in its half of the page. The middle score can be a half (7.5) beside whole numbers.

Checks that go with it: the screens in `docs/UI-REVIEW-MAP.md`, and `night-rows.ts` for Tonight.

**An order to build in:** the row, everywhere it goes, and the page opening on the next game (most of what was asked for). Then the page before and
after. Then the reveal's card. Then Season and the sheet. Then during.

## 4. Three things to settle

### Whether you see their lineup before it locks

**Their team always shows. Who they've started shows at the lock where two people can have the same castaway, and from the start where each
castaway is on one team.**

Fantasy football shows it all along, but there nobody else can start your player. Here somebody who's
ahead can copy a lineup where they have the same people, and be safe: it can't score less. It's already two ties in five with nobody trying (303 of 711 had
the same people started on both sides). It matters more with the tie rule below: whoever has more points this season could copy, tie, and win.

This would change something. Today a lineup shows as soon as it's set, on purpose, and a league can hide its own; that stays right for leagues
where each person's on one team, and for sports. (Today's Matchup tab also says theirs "shows when it locks" while showing it, so one of the two has to change.)
The other way is drawn too: `before-open`.

### Ties

**A tie goes to whoever has more points this season.**

70 finished seasons played through the real engine at release 5.67's points, 2,697 games of the regular season, everybody free to have the same people.
711 ended level: 26 in 100. Late on it's worse: with eight or fewer left on the show, 207 of 489; with fourteen or more, 267 of 1,281.

| A tie goes to whoever has | Ties left of 711 | |
|---|---|---|
| (today) | 711 | half a win each |
| the best single starter | 692 | the best one is usually the same person |
| more points last episode | 295 | nothing to do with this one |
| more on the bench | 233 | ESPN had this one and dropped it for new leagues |
| **more points this season** | **60** | 34 of those are the first episode |
| more on the bench, then more this season | 16 | two rules |

Why this one: it's one line, it settles eleven in twelve, and it's known before the episode, so the page can say it beforehand ("A tie goes to you: more points this season"). Against it:
it helps whoever's already ahead, and it can't settle a first episode, which stays a tie. What's left after it stays half a win each.

In the playoffs a tie goes to the better seed today, who usually has more points this season but not always. For one rule with no exception, the
playoffs would go by the season's points too.

Not measured: leagues where each castaway is on one team (the seasons can't be played through without a draft). They'll tie less, since nobody can
start the same person. Six of 76 seasons couldn't be played through. Every player in it is a computer player, so a league of people may tie more or
less than 26 in 100. How the rules compare with each other is what to go by.

### How a record is written

**The word before every number: "Won 3 · Lost 1 · Tied 6".** Tied is left out until there is one. In a table the words are the columns' names.

"3-1-6" is quick for somebody who follows sports and leaves everybody else guessing at the third number. "3 wins, 1 loss, 6 ties" is clear and
takes three lines. This is as clear and stays on one, and a sports fan loses nothing. The sports pages write "7W 4L" and can stay as they are.

## 5. Found on the way, not changed

- **A head to head league started on a season that's already out never plays a game.** `MatchupLogic.settleSeats` passes over everybody who's
  catching up, so `matchupSeats` is kept as `{}` and nobody has an opponent all season. Seen on Survivor 48 in a test league.
  Worth fixing before any of this is built: those are the people who'd see an empty Matchup tab.
  Fixed since (1187): everybody there at the start is in from the game's first episode, and somebody who joins later from the first one nobody has seen.
- **The playoffs can be decided before they're played.** Where people can have the same castaways and somebody who's out is replaced, everybody ends with the same few. In
  seven leagues played to the end of Survivor 51 nearly every playoff game was level, and went to the seed.
- **The reveal's card has a dashed "Add your GIF" box**, a look that's been dropped everywhere else.

## 6. How the others do it

- **Yahoo**: a Matchup tab with the week before and the week after, projected points, the two lineups side by side and the other matchups below
  ([help](https://help.yahoo.com/kb/SLN35744.html)). Standings break a tie on season points ([help](https://help.yahoo.com/kb/SLN26266.html)).
- **ESPN**: dropped the bench as a tiebreaker for new leagues ([support](https://support.espn.com/hc/en-us/articles/360058038711)).
- **Sleeper**: a regular season tie stays a tie; the higher seed goes through in the playoffs ([Sleeper](https://sleeper.com/blog/what-happens-if-you-tie-fantasy-football)).

What's borrowed: the page opens on this week, slot across from slot, the score between the two people, every other matchup one tap away. (Beyond those pages, how the
three lay it out is from general knowledge, not a fresh look inside a league.) What's left out: a chance of winning and projected points. A castaway's night can't be forecast the way a
running back's can, and a made-up percentage would read as a fact. Their nights so far, as bars, say boom or bust without a guess.
