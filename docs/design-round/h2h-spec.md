# Head to head on a show: a week, drawn

**A drawing for a yes or no.** Notes 1163, 1164, 1176 and 1117: a league played head to head barely says who
you're up against, and its table can't be read. Drawn 2026-12-31 on `h2h-draw`: Intent, then Perception-First Design, then Impeccable, once
each, one check, one batch of fixes. The same night the user said of the reveal's card and somebody's season: "these two can be improved, score alignment and
better score visualization". Every score in it was redrawn for that, on `h2h-redraw`: section 2, "How a score is drawn". Then, having looked at that: "The "both
have" "only has" is a bit over designed. It's okay to have two columns with a repeating cast member. Also before the game starts, sure we can show who we are
starting and who's benched, but our opponent we should see their full team IMO" (note 1201), and "head to head could have a projected winner/scores based on
previous episode scores", drawn as "favored by" and then plainer than that (notes 1202 and 1204). Both are in: section 2, "Two teams, two columns" and "On paper".

**Built in the app from 2026-12-31** (`h2h-build`), the page first. Every game is worked out once, on the server: `src/lib/game/h2h/read.ts` (its shape and its
words: `match.ts`), in `GameView.h2h` and `GET /api/seasons/[id]/matchups`; the page is `src/new/show/matchup/`. Its league: `scripts/dev-test/h2h-world.js`; its
pictures: `h2h-page.js`; what a phone is sent before a lineup locks: `h2h-sent.js`; the older screens: `h2h-today.js`. The drawing itself (`src/new/dev/h2h-lab/`)
came out with the page: it's on the branch `h2h-redraw`. The same game away from its page: the Games tab's tile, Tonight's row and the watch along's in
`matchup/small.tsx`, the reveal's card in `matchup/reveal-card.tsx` (off `h2hNight`: the game as it stood after that episode, on the reveal's own read). A sport's:
section 2, "On a sport".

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
| R2 | You're on the left at every size |
| R3 | The one to be afraid of is one tall bar, seen before it's read |
| R4 | Four blocks at most: the tabs, the two of you, the one to watch, the start of the teams |
| R5 | No number from beyond what this person has seen, anywhere |

## 2. The screens

### How a score is drawn

**One bar says who came out ahead, and by how much. It's the same bar everywhere:** the head, a pair of castaways, a game of the league, the tile, a game of
somebody's season. It starts at a middle line and goes toward whoever did better, in their own color, as long as the difference. The parts are in
`parts.tsx`, with their rules at its top for the reveal's other cards (`<Line>`, `<Lead>`, `<Level>`, `<Fig>`, `<Scaled>`).

| | |
|---|---|
| **A difference, never a score** | Kristin's −5 has no bar. Lewis's 3 over it is one bar of 8 toward Dev. A bar for each score made −5 look bigger than 3, and nothing said where nothing was |
| **One scale a page** | The longest bar is the widest gap on the page, and never less than half its biggest score, so a page of close games looks close. Every bar's box is as wide as every other (28 px in from each side of the phone), so the pairs can be held against the head, and they add up to it: by 12 to you and by 11 to Dev is "You beat Dev by 1" |
| **Level** | An equals sign where the middle line would be: 8 = 8. Not a row with nothing in it, and not a very short bar |
| **Where the numbers are** | Alone (the head, a pair), each stands in the middle of its half. In a list, digits under digits in a column as wide as the page's widest, the same distance from the middle on both sides. The minus hangs outside. Whoever's ahead is in white, the other's gray |
| **Color** | Somebody's own, on their face and their bar. No number has one, good or bad: with orange for a minus, Dev's points and Kristin's losses were the same color. A bot's and the middle score's bar is gray |

**Two castaways, a pair.** Face, name over score, middle line, score, face: the head in small. The bar under them says "by 8" at its end. Then what each got it for,
both sides read left to right: the points first, in a column, with their sign (+2, −4), then the words. The biggest comes first. Over four, it's three and "2 more" with what they come to, so the column still adds
up to the number over it. A tap anywhere on the reasons opens them.

**The words of a reason** are on one line at 360. The rulebook has short names already (`moment.short`), but they're made to sit under a part's heading, so alone
"Won" and "Used on them" say too little. These are the rulebook's names with their part put back, by the name people use (`partName`): "Won Reward", "Tribe won
Immunity", "Idol used on them". The drawing keeps them in a list (`brief` in `match.ts`). Built, it's one more short name a moment, filled in from `short`
and the part and the desk's to change.

**Somebody you both started** is a pair like any other, the same face on both sides: 12 = 12, no bar, and what each got it for. Whoever you both started is always
beside themselves; the rest go best beside best.

**A captain** (one starter who counts twice, in a league somebody added one to: most have none, and then nothing here says a word of one). ×2 sits on the corner of
their face, the app's own tag (`src/new/ui/captain.tsx`). Theirs shows when who they start does, never before. Their number has it in, and their reasons end with what it added: "+12 Counts twice". If you both started Jelly and she's only your captain, that's 24 beside 12. Nothing about it is a
special case. Drawn on the night Dev won by 8: with Jelly yours and Lewis his, you win by 1.

**Somebody's season.** Each game is the same line, with the episode and Won, Lost or Tied where their face would be. Ten of them down a page are the shape of a season:
which way, how close, how lately. Under it, "Who scored for Kim" has bars only for the episodes that counted for her, on a line for the rest, so they add up
to the number beside them and need no key. Somebody she's had and never started isn't in it.

**Tried and dropped:** an equals sign under the two scores, in the bar's place (it hung by itself, away from the numbers it's about). Orange for a minus (it was
Dev's color). A speck for each episode somebody wasn't started (eight in a row are a dashed line). Somebody you both started said once, on the middle line, "12 each" (one more way to
read a row, for the sake of a shorter page). **Weighed and left out:** the difference written on every
row of a season, a fourth number a row where the bar and the two scores already say it; a bar that starts where the last pair's ended, so the pairs climb to
the total, which has to be learnt first. **Gone from the first drawing:** a bar for each score, the white line over your half (it read as a progress bar), "Episode 8" twice on the reveal's card, the headings that sorted people by who has them, reasons in two brightnesses, and the best night in
white on the small bars. The last two each meant something, and nothing said what.

### Two teams, two columns

**A column is that person's team.** Somebody you both have is in both, and nothing says so.

- **Before it locks,** yours is who you're starting, then the bench, the best first in each. Theirs is everybody they have, the best first, and nothing marks who they've
  started. Somebody else's game is two whole teams.
- **The rows keep in step from the first to the last.** Nothing stands in a column but people. Who's benched is said on them, under their number ("Bench"), with their name
  and number in gray: a heading there pushed everybody under it half a row out of step with the other side.
- **After,** the same people, now person beside person, and "Bench" over the ones who sat. It's the one word the page has for it, before and after. Everybody who
  isn't on it started, so there's no "Starting" and no "Started".
- **What decided it comes first, then less and less of it:** the biggest bar toward whoever won, down to level, then what went the other way. So "Where it was won" has gone:
  it only ever named the first of them, and the biggest bar is on top without it.

### On paper

**"On paper: Rose by 2": one line of words under the two of you, before an episode.** To a whole point, and "On paper: even" when that's none. No bar, and nobody's called a favorite.

    a night  = somebody's points so far over the episodes so far
    yours    = the ones you're starting, your captain twice
    theirs   = their best, as many as they start, because who they start is hidden; the best of them twice where somebody counts twice
    on paper = yours less theirs; in somebody else's game, each side's best

- **Anybody can check it from the page.** Brady 22, Jelly 19 and Kristin 17 are 58. Rose's Maggie 29, Devin 21 and Jelly 19 are 69. That's 11 over five episodes: Rose by 2.
- **It moves as you change who you start,** which is the best thing about it. Maggie in for Kristin is 70 against 69: even (`before-swap`). Whatever Rose does, it doesn't move, so it never says who Rose starts.
- **None before Episode 3,** when there's nothing to go by, **none for the finale,** which is worth several times any other night, and none once it locks. The page is the same without it.

- **Why it's so little.** On 51 seasons of Survivor the side ahead on paper won 53 in 100, and no better way of working it out did better. A projected score for each side and a number for
  each person (the first idea) makes a guess look like a fact, and a flat one: 12 beside 11, over a column of 3.4s and 3.8s. "Favored by 4" promises more than that: a side favored by more than 4 won 51 to 54 in 100.
- **How often it says even.** In the one real league played this way so far (six people, Episodes 3 to 7): 7 of the 30 times somebody opens their own game, and 4 of 15 in somebody else's
  (`h2h-ties.js --copied`). By the app's own weeks it's 5 and 3: in eight of those 30 lineups somebody started who the log has joining only after that episode, so the two
  don't agree on who was on the team. Built, before an episode, a team is whoever that person has now. In the drawing's leagues of six, five and two, 31 of 59 games, where the bots nearly all want the same three.
- **First drawn the other way:** each team's best three, yours too, by an average with the best and the worst night left out. It said even in 49 of those 59, and on the main picture, where
  everything under it said Rose: it was counting Maggie for you, and the page had Maggie on your bench. Leaving out the extremes was the user's idea; the two ways pick the winner equally
  often (52.3 and 52.6 in 100), and nobody could check that one from the page.
- **Not after.** "On paper it was Rose by 2. You won by 5." was tried and dropped: one more number once there's a score.
- A football league keeps its own projections (`game-week.tsx`): those come from people who forecast games.

**Each person's number before an episode is their points so far this season,** which is what their bars add up to. It says so once, over the list. It took the place of an average.

### Two, six, twelve

The page holds at each (the user's rule for every design, 2026-12-31).

- **Your own game never moves.** It's the whole top of the page. The others are a row each under everything about yours: two of them with six playing, five with twelve, none with two.
- **Standings** are a row a person, so twelve is one table of 12 rows, and the schedule under it. On that tab your own row is the lighter one.
- **Two of you** meet every week, so nothing says it as if it were news: no "Also this episode", no "1st of 2" at the end of the reveal (the two records are on its head), and the season lists the games
  played and the next one, not seven more rows of the same person.
- No row of faces here grows with the league: the only one is a team's, on the tile.

The twelve in the drawing are the six with six more out of its other leagues, under new names, everybody meeting once (`twelve` in its `model.ts`).

### The game's page, on its Matchup tab

The page opens on Matchup, which becomes the first tab, and on the next game, not the last one. (Mid-episode and with nothing to come, on the
one that's on, or the last.) My team, Season and Castaways follow. My team keeps its yellow dot while a lineup's owed, so the move isn't lost.

**The head.** Two halves in the two people's own colours, their faces standing on it. "Episode 6" on top, with an arrow back and one on. Between
them: when it locks, and once there are points, the two scores with the middle line between them and the bar under it. Under each: the name, then "Won 2 · Lost 2 · Tied 1". A line more only when it's
true: "Lineup not set yet", "Hasn't watched yet".

**Before.**
1. *Watch out for* somebody: the one on their team, and not on yours, with the biggest single episode so far. Their photo, and every episode of
   theirs as a bar, the best and the worst with their number. Not there before anybody's scored, or when you have all the same people.
2. *The teams*, side by side, as above: each person's points so far, and the episodes that make them up as small bars. "On paper" is over them, right under the head. "Who Rose starts shows when it locks" at the foot.
3. *Last time* you two played, then *Also this episode*: the other games.

**During.** The same page: the scores in the head, "You lead by 7 so far", the pairs as they fill, the other games. It moves only with what
this person has watched or called.

**After.** "You beat Rose by 5", then the pairs, what decided it first, then the benches, where one who'd have turned it says "Would've won".
Then the rest of the league.

### The other sizes

| Where | What it says |
|---|---|
| The game's tile on Games | Its name and your place; the episode; you and them as a row; both teams' faces. After: the score and "You beat Rose by 5" |
| Tonight | Under Watch Episode 6: the same row |
| The watch along's games | The same row with the score so far |
| The reveal's card for this game | "You beat Rose by 5", the head, the pairs (no benches), the rest of the league, "Still 5th of 6" |
| Everybody else's games | Rows: face, name, place before and score after. Each opens the same page as your own |

### Season (today's Standings tab)

Standings by games won: the columns are named Won, Lost, Tied and Points, and Tied is there only once somebody has one. "Top 4 go to the playoffs"
is a line across the table where it falls. Every number in it is one size, digits under digits. Then your schedule, a line an episode as in somebody's season above. Then what's to come. Once they start,
the playoffs go on top, their games the same rows.

### Somebody's sheet

Every game of theirs as the same lines as your schedule, then who's scored for them: each castaway's episodes that counted as bars, and the total. It takes the place of the L W L L T table.

### On a sport

A season league on a sport plays somebody each week, and the two of you are the same there: the head on the game's own page and at the top of the week, the
sentence, the rest of the league as rows (`matchup/sport.tsx`). Its own: a week, not an episode; "Starts Sunday 1:00 PM" between you, by your first player's game, for it
locks a game at a time; "Projected: you by 16 · 118.4 to 102.1" in place of "On paper", off the projections it has of its own; and the pairs by position, with each
player's game, stat line and projection, which a show has nothing like (`game-week.tsx` PairedLineups). Who they start shows the moment it's set, as on every fantasy
app, unless the league keeps it till kickoff. A league by categories keeps its own page: a week there is a count of categories, not a score.

### What was covered

A normal week, a tie (as now, and settled), an odd number playing (the middle score, which is what the app does now, and a week off, which a league can
choose), a captain each, the semifinal and the final, a bot who hasn't set theirs, one castaway
left, somebody who hasn't watched yet, ten and eleven letter names, six playing, two and twelve, points ten times the size. The points are release 5.67's (twice as big as before). Every picture is at 390. Every one
was looked at again at 412, 390 and 360 after the scores were redrawn and again after the teams were, and so were a night with both of you under zero (`minus`), a captain's night at ten
times the points (`captain-big`), and the page before Episodes 1 and 2, before the finale, and with a captain of yours (`before-1`, `before-2`, `before-last`, `before-captain`). Every page with "On paper" was looked at once more when its sum changed.

## 3. What there is, and what would be new

**There already**, in `GameView` (`src/lib/game/game-view.ts`): `matchups` (last, next, the record, the schedule, the playoffs), `games` (the
league's other games), `castWeeks` (every castaway's points every episode), `table[].weeks` (who each person started and benched), `locked` (the
two lineups). What a live night knows is in `liveGames` (`src/lib/server/live-games.ts`), counted only from what this person has seen or called. The home card
has `match` (who's next). All of it is the viewer's own copy, so nothing's ahead of them.

**New reads**

| What | Why |
|---|---|
| Any episode's match for any two (`Match` in the drawing's `model.ts`) | The arrows, and opening somebody else's game. It's arithmetic over the fields above, so no new query on the game's page |
| What each team comes to on paper | The line under the two of you. `castWeeks` has every castaway's points every episode, and your lineup and each seat's team are there already, so it's arithmetic over what the page has: done on the page, it moves as you swap somebody, before anything's saved. Theirs needs their team and how many they start, never who. It isn't `projected` / `projFor`: those are a sport's, from a forecast, and only a game scored by a sport's stats has them (`castOf`). The last episode is `StateLogic.lastEpisode`, which isn't always known beforehand |
| Who they've started, held back until it locks | Today it's sent as soon as it's set, and the page says it isn't shown. It has to be left out on the server for a show's league played head to head, captain and all: hidden on the screen only, it's still there to be read |
| Both teams' people on the game's card | The faces on the tile. The card has the opponent's name now |
| A shorter name for each reason, and who was whose captain | The pairs. The rulebook's `short` needs its part put back |
| Every reason somebody got points | `weeksOf` keeps the three biggest (`whyOf`), so on a big night the reasons don't add up to the total |
| Whether they've set theirs, and whether they've got to this episode | The two lines under a name |
| The live scores of everybody's game | The rows during. `liveGames` works out everybody's night already |

**With an odd number playing**, whoever's left over plays the middle score: half score more, half less. The page says it that way, with the score where
the other person's would be. A league set to sit them out says "Nobody to play this time", and the record doesn't move.

**New parts:** the head, the line with its bar, the pair, the bars for episodes. The line is one component wherever a matchup's said. The head should
be checked against the sports matchup's (`src/new/sports/matchup/hero.tsx`): same shape, two halves with the score between; it's built on teams' colours and
logos where this one has people, so one frame with two fillings.

**New rules:** the tie, if it's a yes (section 4), and who somebody starts staying hidden until it locks, which is settled.

**What it replaces**

| Today | Then |
|---|---|
| `MatchupTab` in `league-page.tsx`, which opens on the last one | The page above |
| `MatchupBody`, `PairRow`, `PairedLineups` in `game-week.tsx` | The head and the pairs |
| `PersonSeason` in `game-week.tsx`: L W L L T over the episodes, the points grid, Bench cost and its sentence | Somebody's sheet |
| Head to head's slide in `reveal-slides.tsx`: who won and by how much, your people and the places, never their people | The reveal's card |
| "{name} next" on the tile (`glance.ts`) | The row |
| The Standings tab's record in one cell | A column each |

**What stays and isn't drawn:** the picture and the Watch buttons at the top of the game's page, and the graph of wins on today's Standings tab.
**What goes:** "Left on the bench", and the table of W, L and T, on the Standings tab. Somebody's sheet as it is today was read in the code, not
photographed, so the story has no picture of it; nor of the watch along.

**At bigger points:** three figures a person and four figures a season fit, with an eleven letter name, at 360. The middle score can be a half (7.5) beside whole numbers.

Checks that go with it: the screens in `docs/UI-REVIEW-MAP.md`, and `night-rows.ts` for Tonight.

**An order to build in:** the row, everywhere it goes, and the page opening on the next game (most of what was asked for). Then the page before and
after. Then the reveal's card. Then Season and the sheet. Then during.

## 4. What's settled, and three things to settle

**Settled (note 1201): their whole team shows before it locks, and who they start doesn't.** One rule for every show, also where each castaway is on one team. Where two people
can have the same castaway, somebody who's ahead could copy a lineup and be safe. Sports leagues stay as they are. It changes today's rule, where a lineup shows as soon as it's set.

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
start the same person. Six of 76 seasons couldn't be played through. Every player in it is a bot, so a league of people may tie more or
less than 26 in 100. How the rules compare with each other is what to go by.

### How a record is written

**The word before every number: "Won 3 · Lost 1 · Tied 6".** Tied is left out until there is one. In a table the words are the columns' names.

"3-1-6" is quick for somebody who follows sports and leaves everybody else guessing at the third number. "3 wins, 1 loss, 6 ties" is clear and
takes three lines. This is as clear and stays on one, and a sports fan loses nothing. The sports pages write "7W 4L" and can stay as they are.

### One fact about each person, before it locks

**Recommended: no.** Asked for as a comparison (`before-facts`): under a person's name, the best thing they've done so far, by points, with how many times. Only something worth more by itself than
a usual night of anybody's, so a vote with the majority isn't one.

Looked at at 412 and 360. On the drawing's Episode 6, six of the ten lines say nearly the same thing ("Got an advantage"), because a season has few big moments and the people who have them are on both
teams. The list is a third taller at 412, every one of them wraps at 360, and a row with one beside a row without puts the bars out of step. The bars already show the night it happened. It would fit better
where there's one person to talk about: under "Watch out for".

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
