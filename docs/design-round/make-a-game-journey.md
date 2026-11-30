# Make a game on the game you're watching

A human walkthrough design session (docs/HUMAN-WALKTHROUGH-DESIGN.md), 2026-11-29. The walk is WALKTHROUGH.md's round 4.

## The person, the moment, the goal

- **Andrew, at halftime of Raiders-Browns, the couch in the room:** "Each of us picks 2 players we think will score a touchdown in
  the second half." He has the halftime break, about 13 minutes, and wants it made in under one.
- **Conor, Saturday, before Cowboys at Eagles:** "2 players each to get a sack." Not a touchdown: any stat the game counts.
- **Joanna, mid-third quarter, gets the push:** joins from it in one tap, picks, goes back to the game.
- **Riley, 20 minutes behind live:** the game's "second half" is the second half at her moment, not the live one.

## What the walk found (round 4)

| You do | You'd expect | What happened |
|---|---|---|
| Open the live game's sheet | A way to start a game on the rest of it | I'm watching, Watch along, Talk about it. Nothing to play |
| Try the Games tab | A game on the game that's on now | Its Next game skips to the next one (Cowboys at Eagles in two days) |
| The live view's game button | Make something at this moment | A "Coming soon" note |
| Start a game › This game › the draft | Set 2 each and a touchdown | A full fantasy-points draft of three each: no stat, and the count only deep in Make it |
| Props, looking for a touchdown game | The touchdown one | Prop sheet, Over/Under, Winner and margin, and three "Coming" cards. The Touchdown pool (pick 3, a point a touchdown) is on the Fantasy shelf, found only by typing |
| Ask for a sack or a fumble | A version of the pool | Only touchdowns (football), homers, goals |
| Ask for the second half, or from now | A length that says so | Whole games only; picks lock at kickoff |

What held up: Back inside Start a game goes back a step and keeps the choice; Escape closes it with nothing made.

## What must be true (PFD, R1 to R5)

1. **Only the decisions the person already has in mind** (how many, what counts, when), each with a sensible default; nothing else
   before Start.
2. **"Make a game on this" in the first view** of a game's sheet, the live view and the Games tab, before kickoff and while it's on.
3. **The game shown back as their own sentence,** the choices inside it, one wording everywhere (the sheet, the push, the card).
4. **Choices look changeable and open in place;** re-tapping shows the current one; Back undoes one level and keeps the sentence;
   Start has an Undo.
5. **Defaults fit the moment;** only parts still to start are offered; when picks close is said before Start; the couch joins in one
   tap until then.

## The design

**Round 2 (the user, 2026-11-29): the touchdown pool was only an example.** "Think of games that people would verbally play if they
were watching a game at a bar ... over unders ... many that betting apps do too. But we want to make sure the UI is simple and easy
enough to quickly navigate to your intended game." So the sheet opens on **a menu of ready-made sentences** (below), and each one,
tapped, becomes the editable sentence. The touchdown pool is one row among them.

**Make a game** is one sheet with three doors:
- a game's sheet: a plate under the card ("Make a game on this one", or "on the rest of it" once it's on), in place of today's
  "Start a game on · This game" row;
- the live view's game button (left of Send): the same sheet, at your moment;
- the Games tab: "On now" leads while one of the league's games is on, its tile opening the same sheet.

Its first view is **the menu**: a "Say it" search (matched to the sentences, the game writer behind it for anything else), chips as a
bar talks (**For now**, **Call it**, **Over/under**, **Players**, **The score**, each with its count), and the rows: each a whole
sentence in the couch's words with one muted line (its kind, when it settles, where its number comes from). **For now** is the
moment's best five: at halftime, a call on the next drive, a player to score in the second half, the second half's points over or
under, who wins the second half, a player's yards over or under. A row opens its sentence; "Every kind of game" (today's chooser)
stays a quiet link. Two taps to a started game.

A row's sentence (the pool's, for the example):

> **Each of us picks `1` player to `score a touchdown` in `the second half`.**

Under it, what happens, then when picks close, then Start:

> A point every time one of yours scores a touchdown after the second-half kickoff. Most points wins.
> Picks close at the second-half kickoff · Picked in private, the same player can go to two of you

"Every kind of game" (today's Choose a game) is a quiet link under Start.

**The tokens.** Each is underlined in the chyron line. A tap unfolds its choices in place under the sentence (no sheet over the
sheet), with the current one marked; a choice closes it and the sentence and the line under it change at once.
- **How many:** 1, 2, 3, 4, 5. Default 1 (the user, 2026-11-29).
- **What counts** (football; each sport's own words): score a touchdown, get a sack, fumble, throw an interception, make a field
  goal, the most fantasy points. The last is today's game-night draft (taken in turns), so one sheet covers both.
- **When:** the whole game, the first half, the second half, the fourth quarter, the rest of the game. Only the parts still to
  start at your moment are offered. **The rest of the game starts at a boundary a viewer sees** (the user, 2026-11-29: "next
  possession, next half inning"): football's next drive, baseball's next half inning. Basketball's and hockey's stoppages come too
  fast to pick before (a whistle, a faceoff), so theirs is time: picks close 2 minutes after Start and count from then.

**Defaults by the moment:** before kickoff, the whole game; in the first half and at halftime, the second half; in the third and
fourth quarters, the rest of the game.

**After Start:** "Made · the couch hears in 10 s · Undo" for 10 seconds, then the push. The sheet becomes your picks: both teams'
players, the stat's usual positions first (touchdowns: RB, WR, TE, QB; sacks: DL, LB), search, a tap to pick, the same tap to take
it back, "2 of 2 picked". Picks can change until they close.

**The push and the card say the same sentence:** "Andrew made a game: each of you picks 2 players to score a touchdown in the
second half. Picks close at the second-half kickoff." Join opens the picks.

## Rounds 3 and 4: pictures first, and what can change (the user, 2026-11-29)

"I'm worried the wordy way to create the game is difficult for users to comprehend at a glance. We can use icons and graphics."
Then: "make it clear to the user that certain things are interchangeable. Such as the player, the interval."

- **The menu is a grid of squares, each drawn as the answer you'll give:** the drive's four outcomes as icons (a ball, goalposts,
  a punt's arc, a swap), a number with up and down arrows for an over/under, a player and a ball for a scorer pool, the two teams
  for who wins, "? – ?" for the score. A name of two or three words under it. The rows' sentences are gone from the menu.
- **The game's timeline is the "when" everywhere:** a small strip of its quarters (or innings, or periods) with the past hatched
  and the window lit, on a square's foot and, large and tappable, in the setup, with Now marked.
- **What can change sits in a slot with a ▾:** the player, the line, the stat, the window ("2nd half", "Raiders' ball", "From the
  7th"). What can't (the drive's outcomes, the two teams) stays plain. One line above the grid: "Each square is a starting point.
  Tap it to change anything in a slot." A tap on a slot opens the setup with that choice open.
- **The setup is controls, not a sentence:** what counts as icon squares, players each as a stepper, when as the timeline with its
  options (2nd half, 4th quarter, from the next drive; baseball's bottom 6th, next 3 innings, the rest of the game). The sentence
  is one muted summary line above Start.

## Round 6: decided as it happens (the user, 2026-11-29)

"Mid game games should only use stats that can be tracked via the live API, that way a winner can be determined mid game as well."
A game made mid-game counts only what the plays carry as they happen; a game on a part of the game (a quarter, a half, the next
drive) is decided the moment that part ends, from the plays, and says so in the chat ("Riley's pool · the 3rd quarter · decided").
`stat-frequency.js` measures it: the share of each stat's final total the plays carry before the final box score's correction.
Nearly every stat is 95% or more. The rest wait for a game made before the start (the Mid-game column below): baseball's wins,
losses, saves, holds and blown saves and hockey's shutouts (the final box only), and the NFL's fumbles (92%), fumbles lost (89%)
and defensive touchdowns (60%), until the reader catches them live (BACKLOG 302). A list made mid-game ends with what it left out
and why. Also answered: a night's calls add up (one tally per game, on every settled call: "Calls tonight: Andrew 4, You 3,
Riley 2"); For now leads with one Again square (what this couch played last, and how it went).

## Round 5: every stat, most likely first (the user, 2026-11-29)

"Make sure we cover all big 4 sports and the things we can track via the API (doubles, triples, pass attempts, penalties, etc),
sorted sensibly like what's most likely to occur first ... so we have the opportunity to make as many creative games as possible."

**What counts** is every count the API gives us: the player stats each sport's reader keeps (src/lib/sports/<sport>.ts) and the
kinds of play in ESPN's play-by-play that aren't a player stat yet (a penalty, a timeout, a challenge, a dunk, a fight). In a
setup, the quick row shows the four most likely for that kind of game and **All stats**, which opens the list: four tiers (every
few plays, a few times a game, once or twice a game, long shots), most a game first, each row with "N a game", how many games it
happens in at all, and a bar of how likely; the amounts (yards, total bases, points) last, for an over/under. A setup's summary
says how often the chosen one comes ("about 2.4 touchdowns a half").

The numbers are counted, not guessed: `node scripts/dev-test/stat-frequency.js --league=<league> --from= --to=` over recent
finished games (here 13 NFL from Week 13, 16 MLB from 2026-09-12/13, 16 NBA and 16 NHL from 2026-11-25 to 29). When it's built,
the same counts are worked out from the stored finals, per league, and refreshed. The words for a play kind are per sport (the
vocabulary); the list itself is the data's. "Kept today": a player stat the engine scores now; a play kind needs BACKLOG 301.

### NFL (13 games, 20261126 to 20261130)

| | What counts | A game | In games | Kept today | Mid-game |
|---|---|---|---|---|---|
| **Amounts** (over/unders, fantasy) | Passing yards (442), Receiving yards (442), Rushing yards (244), Tackles (140) | | | yes, player stats | live |
| **Every few plays** | Passes thrown | 59 | 100% | yes, a player stat | live |
|  | Carries | 59 | 100% | yes, a player stat | live |
|  | Targets | 57 | 100% | yes, a player stat | live |
|  | Completions | 37 | 100% | yes, a player stat | live |
|  | Catches | 37 | 100% | yes, a player stat | live |
| **A few times a game** | QB hits | 11 | 100% | yes, a player stat | live |
|  | Kickoffs | 11 | 100% | no: a play kind (BACKLOG 301) | live |
|  | Tackles for loss | 9.4 | 100% | yes, a player stat | live |
|  | Penalties (flags) | 9.3 | 100% | no: a play kind (BACKLOG 301) | live |
|  | Passes broken up | 9.0 | 100% | yes, a player stat | live |
|  | Punts | 8.2 | 100% | yes, a player stat | live |
|  | Team timeouts | 7.9 | 100% | no: a play kind (BACKLOG 301) | live |
|  | Sacks taken | 5.2 | 100% | yes, a player stat | live |
|  | Sacks | 5.0 | 100% | yes, a player stat | live |
|  | Extra points | 4.7 | 100% | yes, a player stat | live |
|  | Field goals | 3.4 | 92% | yes, a player stat | live |
| **Once or twice a game** | Punts inside the 20 | 2.8 | 92% | yes, a player stat | live |
|  | Rushing touchdowns | 2.7 | 85% | yes, a player stat | live |
|  | Touchdown passes | 2.1 | 92% | yes, a player stat | live |
|  | Receiving touchdowns | 2.1 | 92% | yes, a player stat | live |
|  | Interceptions thrown | 2.0 | 85% | yes, a player stat | live |
|  | Interceptions | 2.0 | 85% | yes, a player stat | live |
|  | Fumbles | 1.9 | 85% | yes, a player stat | partly live (92%): made before the game only |
|  | Fumble recoveries | 1.8 | 77% | yes, a player stat | live |
|  | Forced fumbles | 0.8 | 62% | yes, a player stat | live |
| **Long shots** | Fumbles lost | 0.7 | 46% | yes, a player stat | partly live (89%): made before the game only |
|  | Missed field goals | 0.7 | 62% | yes, a player stat | live |
|  | Defensive touchdowns | 0.4 | 31% | yes, a player stat | partly live (60%): made before the game only |
|  | Blocked kicks | 0.2 | 15% | yes, a player stat | live |
|  | Missed extra points | 0.2 | 15% | yes, a player stat | live |
|  | Blocked field goals | 0.2 | 15% | no: a play kind (BACKLOG 301) | live |
|  | Safeties (a team's) | 0.2 | 15% | no: a play kind (BACKLOG 301) | live |
|  | Two-point runs | 0.1 | 8% | yes, a player stat | live |
|  | Fumble return touchdowns | 0.1 | 8% | yes, a player stat | live |
|  | Pick-sixes | 0.1 | 8% | yes, a player stat | live |
|  | Kick return touchdowns | 0.1 | 8% | yes, a player stat | live |
|  | Punt return touchdowns | 0.1 | 8% | yes, a player stat | live |

### MLB (16 games, 20260912 to 20260913)

| | What counts | A game | In games | Kept today | Mid-game |
|---|---|---|---|---|---|
| **Amounts** (over/unders, fantasy) | Total bases (31) | | | yes, player stats | live |
| **Every few plays** | Pitches: balls | 102 | 100% | no: a play kind (BACKLOG 301) | live |
|  | Foul balls | 53 | 100% | no: a play kind (BACKLOG 301) | live |
|  | Pitches: called strikes | 46 | 100% | no: a play kind (BACKLOG 301) | live |
|  | Pitches: swinging strikes | 35 | 100% | no: a play kind (BACKLOG 301) | live |
| **A few times a game** | Hits | 18 | 100% | yes, a player stat | live |
|  | Strikeouts | 17 | 100% | yes, a player stat | live |
|  | Runs | 11 | 100% | yes, a player stat | live |
|  | RBIs | 11 | 100% | yes, a player stat | live |
|  | Walks | 7.3 | 100% | yes, a player stat | live |
|  | Challenges (the robot umpire) | 4.7 | 94% | no: a play kind (BACKLOG 301) | live |
|  | Doubles | 3.6 | 100% | yes, a player stat | live |
|  | Home runs | 3.1 | 100% | yes, a player stat | live |
| **Once or twice a game** | Hit by a pitch | 1.4 | 69% | yes, a player stat | live |
|  | Stolen bases | 1.3 | 69% | yes, a player stat | live |
|  | Double plays grounded into | 1.2 | 75% | yes, a player stat | live |
| **Long shots** | Sacrifice flies | 0.6 | 63% | yes, a player stat | live |
|  | Holds | 0.6 | 38% | yes, a player stat | at the final only: made before the game only |
|  | Quality starts | 0.6 | 56% | yes, a player stat | live |
|  | Errors | 0.4 | 31% | no: a play kind (BACKLOG 301) | live |
|  | Wild pitches | 0.4 | 44% | no: a play kind (BACKLOG 301) | live |
|  | Caught stealing | 0.4 | 31% | yes, a player stat | live |
|  | Sacrifice bunts | 0.4 | 31% | yes, a player stat | live |
|  | Saves | 0.4 | 38% | yes, a player stat | at the final only: made before the game only |
|  | Blown saves | 0.4 | 25% | yes, a player stat | at the final only: made before the game only |
|  | Ground-rule doubles | 0.4 | 31% | no: a play kind (BACKLOG 301) | live |
|  | Intentional walks | 0.3 | 25% | yes, a player stat | live |
|  | Pickoffs | 0.3 | 19% | no: a play kind (BACKLOG 301) | live |
|  | Triples | 0.2 | 19% | yes, a player stat | live |
|  | Pitch-clock violations | 0.2 | 19% | no: a play kind (BACKLOG 301) | live |
|  | Balks | 0.1 | 13% | no: a play kind (BACKLOG 301) | live |
|  | Passed balls | 0.1 | 13% | no: a play kind (BACKLOG 301) | live |

### NBA (16 games, 20261125 to 20261129)

| | What counts | A game | In games | Kept today | Mid-game |
|---|---|---|---|---|---|
| **Amounts** (over/unders, fantasy) | Points (215) | | | yes, player stats | live |
| **Every few plays** | Rebounds | 88 | 100% | yes, a player stat | live |
|  | Baskets | 78 | 100% | yes, a player stat | live |
|  | Assists | 50 | 100% | yes, a player stat | live |
|  | Layups | 42 | 100% | no: a play kind (BACKLOG 301) | live |
|  | Fouls | 40 | 100% | yes, a player stat | live |
|  | Free throws made | 34 | 100% | yes, a player stat | live |
|  | Turnovers | 27 | 100% | yes, a player stat | live |
|  | Threes | 24 | 100% | yes, a player stat | live |
| **A few times a game** | Steals | 16 | 100% | yes, a player stat | live |
|  | Timeouts | 11 | 100% | no: a play kind (BACKLOG 301) | live |
|  | Blocks | 9.1 | 100% | yes, a player stat | live |
|  | Dunks | 8.8 | 88% | no: a play kind (BACKLOG 301) | live |
| **Once or twice a game** | Alley-oops | 2.4 | 63% | no: a play kind (BACKLOG 301) | live |
|  | Coach's challenges | 1.9 | 56% | no: a play kind (BACKLOG 301) | live |
|  | Double-doubles | 1.8 | 88% | yes, a player stat | live |
|  | Shot-clock violations | 1.5 | 81% | no: a play kind (BACKLOG 301) | live |
|  | Traveling | 0.9 | 56% | no: a play kind (BACKLOG 301) | live |
|  | Heaves (end of quarter) | 0.8 | 69% | no: a play kind (BACKLOG 301) | live |
| **Long shots** | Technical fouls | 0.8 | 38% | no: a play kind (BACKLOG 301) | live |
|  | Charges | 0.6 | 44% | no: a play kind (BACKLOG 301) | live |
|  | Goaltending | 0.6 | 44% | no: a play kind (BACKLOG 301) | live |
|  | Flagrant fouls | 0.3 | 25% | no: a play kind (BACKLOG 301) | live |
|  | Triple-doubles | 0.2 | 19% | yes, a player stat | live |
|  | Ejections | 0.1 | 6% | no: a play kind (BACKLOG 301) | live |

### NHL (16 games, 20261125 to 20261129)

| | What counts | A game | In games | Kept today | Mid-game |
|---|---|---|---|---|---|
| **Amounts** (over/unders, fantasy) | Points (17) | | | yes, player stats | live |
| **Every few plays** | Faceoffs won | 55 | 100% | yes, a player stat | live |
|  | Shots on goal | 54 | 100% | yes, a player stat | live |
|  | Saves | 48 | 100% | yes, a player stat | live |
|  | Hits | 44 | 100% | yes, a player stat | live |
|  | Giveaways | 30 | 100% | yes, a player stat | live |
|  | Missed shots | 28 | 100% | yes, a player stat | live |
|  | Blocked shots | 28 | 100% | yes, a player stat | live |
| **A few times a game** | Assists | 11 | 100% | yes, a player stat | live |
|  | Takeaways | 8.3 | 100% | yes, a player stat | live |
|  | Penalties | 7.3 | 100% | yes, a player stat | live |
|  | Goals | 6.1 | 100% | yes, a player stat | live |
| **Once or twice a game** | Penalties: roughing | 1.3 | 38% | no: a play kind (BACKLOG 301) | live |
|  | Power-play goals | 0.9 | 75% | yes, a player stat | live |
|  | Penalties: hooking | 0.9 | 63% | no: a play kind (BACKLOG 301) | live |
| **Long shots** | Penalties: tripping | 0.8 | 50% | no: a play kind (BACKLOG 301) | live |
|  | Fights | 0.4 | 13% | no: a play kind (BACKLOG 301) | live |
|  | Shootout goals | 0.3 | 13% | yes, a player stat | live |
|  | Too many men on the ice | 0.3 | 25% | no: a play kind (BACKLOG 301) | live |
|  | Shutouts | 0.1 | 13% | yes, a player stat | at the final only: made before the game only |
|  | Shootouts (games) | 0.1 | 13% | no: a play kind (BACKLOG 301) | live |
|  | Shorthanded goals | 0.1 | 6% | yes, a player stat | live |

## The menu: what a couch says at a bar

Grounded in what's already played for fun and in the betting apps' live markets: Underdog's Next Drive (touchdown, field goal try,
punt, turnover; the drive about to start, not the one under way), bet365's result of the drive and next scoring play, prop sheets,
over/unders with a half-point line so nobody ties, squares; and the free "what happens next" apps (CalledIt, Turf, BarSharp). A
number's line comes from data we have: the game's line (ESPN's pickcenter, halved for a half), a player's season average.

Each row's tier: **today** (the engine settles it now), **298** (a part of a game, a chosen stat, a player's over/under), **179**
(live calls: the plays' order, a drive's result, a moment's call).

| | Call it (one question, everyone answers) | Over/under | Players | The score |
|---|---|---|---|---|
| **NFL** | How does the next drive end? (179) · Who scores next? (179) · Touchdown or field goal, the next score? (179) · Do they go for it? on a 4th down (179) · Who wins the second half? (298) · Who wins? (today) | Points in the game (today), in a half (298) · A player's yards (298) · Sacks (298) · A team's points (298) | 1 to score a touchdown (today, whole game; 298 for a half or another stat: a sack, a fumble, an interception, a field goal) · Who has the most rushing yards? (today) · A draft for fantasy points (today) | Call the final score (coming: each side's score as an answer) · Winner and margin (today) · Squares (today) · The halftime score (298) |
| **MLB** | Do they score this half inning? (179) · How many runs: none, 1, 2 or more? (179) · This at-bat: a hit, a walk, a strikeout or an out? (179) · Who wins? (today) | Runs in the game (today) · A hitter's hits (298) · The starter's strikeouts (298) | 1 hitter to homer (today) · Who has the most hits? (today) | The final score · Winner and margin (today) |
| **NBA** | Who wins the fourth quarter? (298) · First to 100? (179) · Who wins? (today) | Points in the game (today), in a quarter (298) · A player's points or threes (298) | 1 player for the most threes (today) · A draft for fantasy points (today) | The final score · Winner and margin (today) |
| **NHL** | A goal in the next 5 minutes? (179) · Who scores next? (179) · Who wins? (today) | Goals in the game (today) · Shots in a period (298) | 1 player to score a goal (today) | The final score · Winner and margin (today) |

**Calls go into the chat.** A Call it row, made from the live view's game button, posts into the chat as a card at your moment:
the question, its answers as buttons with the callers' faces on them, "Calls close at the drive's first snap · 3 in". It settles
in the chat ("Punt · 7 plays, 31 yards · You called it, +1") with "Call the Browns' next drive" under it, so a night of calls is a
tap each. Behind live, a call is answered at your own moment, as A15 plans (docs/PLAN-start-a-game-gpt.md).

## States

| State | The sentence's defaults | When offered | Start | A mis-tap costs, and its undo |
|---|---|---|---|---|
| Before kickoff | 1 · touchdown · the whole game | all five | "Start it" | nothing until Start; Start's Undo for 10 s |
| First half on | 1 · touchdown · the second half | second half, fourth quarter, the rest | "Start it" | as above |
| Halftime | 1 · touchdown · the second half | as above | "Start it" | as above |
| Third quarter | 1 · touchdown · the rest of the game | fourth quarter, the rest | "Start it" | as above |
| Fourth quarter | 1 · touchdown · the rest of the game | the rest | "Start it" | as above |
| The chosen part starts while the sheet's open | moves to the next part, and says so | the rest | "Start it" | the line says what moved; tap the token to choose again |
| The couch has one on this already | "Riley's game is on this: …" above the sentence, Join | as above | still possible, second | Join's own undo (leave) |
| Behind live (own pace) | by your moment | parts still to start at your moment | "Start it" | as above |
| Final, or postponed | no door | | | |
| No couch | the door says "Start a couch" (sports games are a couch's) | | | |

## Paths a person takes

1. **Halftime, the main path.** The game's sheet › Make a game on the rest of it › For now's second row. The sentence is already
   right: Start it. "Made · the couch hears in 10 s · Undo". Your pick opens: one tap. Under a minute.
1b. **A call from the chat.** The game button › For now › "How does the Raiders' next drive end?" › Start it: the card is in the
   chat; your answer is one more tap on it. Others answer on the card.
2. **A different stat.** Tap "score a touchdown": the choices unfold under the sentence, touchdown marked. Tap "get a sack": they
   fold, the sentence reads "get a sack", the line under it changes, and the picks will lead with the defence.
3. **A mis-tap on a token.** Tap "2" by mistake: the choices open with 2 marked. Tap 2, or the token again: they close, nothing
   changed.
4. **Back part-way.** With a token open, Back closes it and keeps the sentence. Back again closes the sheet: nothing made.
5. **A change of mind after Start.** Undo within the 10 seconds: gone, no push, no trace. After it, the game's page lets its maker
   end it.
6. **Too late.** The second half kicks off while the sheet's open: the token moves to "the rest of the game" and the line says
   "The second half has started: the rest of the game instead".
7. **No connection.** Start fails: "Didn't start. Try again." The sentence stays as it was.
8. **Joining from the push after picks close.** "Picks closed at the second-half kickoff" and who picked whom, to watch.

## Copy

- Door, before kickoff: `Make a game on this one` / `Your words: how many, what counts, when`
- Door, while it's on: `Make a game on the rest of it`
- The sheet's title: `Make a game` and the game under it (`Raiders at Browns · Halftime`)
- Line under, per stat: `A point every time one of yours {scores a touchdown | gets a sack | fumbles | throws an interception |
  makes a field goal} {in the whole game | in the first half | after the second-half kickoff | in the fourth quarter | from when
  picks close}. Most points wins.` The fantasy one: `Every stat counts, as in fantasy. Most points wins.`
- Close: `Picks close at kickoff, 1:00 PM` / `at the second-half kickoff` / `when the fourth quarter starts` / `in 2 minutes, at 9:52 PM`
- How picks go: `Picked in private · the same player can go to two of you` (the fantasy one: `Taken in turns · nobody shares a player`)
- Start: `Start it`. After: `Made · the couch hears in 10 s · Undo`
- Moved: `The second half has started: the rest of the game instead`
- Failed: `Didn't start. Try again.`
- Screen reader, a token: `How many players each: 2. Change.`

## Interaction

- Tokens are buttons (aria-expanded), at least 44 px tall in the sentence's line height; the choices are a radio group.
- The choices unfold by height over 200 ms with the sentence held still above them; under reduced motion they appear at once.
- The sheet is one level: tokens open in place, never a sheet over it. Back closes an open token first.
- The one yellow is Start (the One Chyron Rule). Tokens are underlined in the chyron line, not filled.

## The engine step it needs (before it's built)

1. **A part of a game:** a game's window (`the whole game`, `first half`, `second half`, `fourth quarter`, or from a moment),
   scored on the stats inside it: the plays carry their period, time and stat changes, so it's the box score at the window's end
   less the one at its start. Finals keep counts only today, so the window's counts are kept when the game's final is read.
2. **Picks close at the window's start:** live, when ESPN's clock shows it begun; behind live, at the person's own moment.
3. **What counts, chosen:** the scorer pool's points from a sport's menu of counting stats (the words per sport, the stats from
   its own keys).
4. **One sentence from the spec:** the sheet, the push, the game's card and its page read the same words.

## Answered (the user, 2026-11-29)

1. "The rest of the game" counts from the next possession (football) and the next half inning (baseball); basketball and hockey
   use time ("whatever is best UX"): picks close 2 minutes after Start.
2. One each by default.
3. Yes: after picks close, someone can join to watch who picked whom.


## Round 7: picked in private, or drafted in turns (the user, 2026-11-30)

"A toggle for shared/exclusive picks (pick better terminology ... any user will easily understand and not too wordy) so if we need
a draft we can do that quickly." A human walkthrough design session (WALKTHROUGH.md round 5, scenario `make-draft-turns`).

**The person, the moment, the goal.** Conor, before Cowboys at Eagles, the couch on the sofa: "Let's draft, 2 each, and nobody gets
the same guy." Andrew at halftime with 13 minutes: the same, fast. Riley behind live and Joanna on her phone elsewhere change it: a
draft in turns needs everyone at once, a private pick doesn't.

**Walked as it is today (Start a game › This game › the game-night draft):**

| You do | You'd expect | What happened | Verdict |
|---|---|---|---|
| Choose a game, looking for a draft where nobody shares | Words that say players are taken in turns, or that two can't share | Nothing says it on any game | not as expected |
| Tap the draft | How many each, and that it's taken in turns | "Everyone drafts three players"; the count in Make it; nothing about turns | not as expected |
| Look for who picks first, a turn's clock | The order, the clock, when it opens | Neither: the room says it once it's made | look |
| Back, then Escape | One step back, choice kept; closed, nothing made | As expected | held up |

**What the engine says (schema.js):** sharing and turns are one choice, not two: a draft taken in turns is the one where nobody
shares (`order: snake`, `own: exclusive`); picked in private is the one where two can share (`blind`, `shared`). So it's a choice
of how you pick, and the sharing is what it means.

**PFD, short.**
1. One more decision on the pool's setup, defaulted, two options, never a third (L0).
2. Each option drawn as what picking feels like: a closed eye (in private, all at once), a numbered order (in turns) (L1).
3. One wording everywhere, the sheet, the push and the card; none of "shared", "exclusive", "snake" or "blind" (L2).
4. People call both "a draft"; what they feel is "can two of us have the same guy" and "do we all have to be here": the words say
   those (L3).
5. What a draft in turns costs is said before Start: everyone at once, a minute a pick (L4).

**Familiar apps first.** Sleeper and Underdog: "Draft" is in turns and a player goes once; "Pick'em" lets everyone take anyone.
Office pools say "no doubling up". So: **Pick** for the one, **Draft** for the other, and the line under says the sharing.

**The design.** A row on the pool's setup, under Players each, labelled **How you pick**, two tiles side by side (the What counts
tiles' look, the chosen one filled):
- **Pick in private** · *Two of you can share a player* (the default, always: it needs nobody else there, works behind live and
  alone).
- **Draft in turns** · *Nobody shares a player*.
With Draft in turns chosen, the line above Start says what it costs: "Everyone drafts together · a minute a pick". The summary
sentence keeps its words: "Each of us drafts 2 players to score a touchdown in the 2nd half." (drafts, not picks).

| State | The row | Start | A mis-tap costs, and its undo |
|---|---|---|---|
| Before kickoff | Pick in private chosen | "Start it" | nothing until Start; tap the other tile back; Start's Undo for 10 s |
| Mid-game | as above; Draft in turns says "a minute a pick" | "Start it" | as above |
| Solo, or with computer players | both offered (computer players draft in turns too) | "Start it" | as above |
| After Start, Pick in private | Your pick opens at once | | your pick changes until the part starts |
| After Start, Draft in turns | the draft room opens: who's in, Start the draft (the maker) | | the room's own: a pick's Undo |

**Paths.**
1. *Main:* Players each 2 › Draft in turns (the tile fills, the line under it changes, the sentence says "drafts") › Start it › the
   draft room, the couch told; the maker starts it when everyone's in.
2. *Mis-tap:* Draft in turns by mistake: tap Pick in private; nothing made, nothing else changed.
3. *Change of mind after Start:* Undo for 10 s: gone, nobody told.
4. *Too late (open):* a draft at halftime still going when the 2nd half kicks off. Today a turn that runs out drafts from the
   person's queue or waits. Proposed: at the part's start, anyone still owed a pick is given the most likely free player (by the
   stat). An engine step, not built here: BACKLOG.
5. *Back:* closes the setup to the menu, the choice kept on the square until the sheet closes.

**Copy.** Row label `How you pick`. Tiles `Pick in private` / `Two of you can share a player`, `Draft in turns` / `Nobody shares a
player`. Above Start, turns: `Everyone drafts together · a minute a pick`. Screen reader: `How you pick: Draft in turns, nobody
shares a player. Selected.`

**Interaction.** Two buttons in a radio group (aria-checked), each at least 64 px tall, the whole tile the target; the change is
the fill (no motion beyond the press). The setup holds its height: the line above Start is always there, its words changing.
