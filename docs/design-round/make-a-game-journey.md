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

## Open questions

1. Do a night's calls add up (one standing per game: "Calls tonight: you 4, Andrew 2"), or does each stand alone?
2. Does "For now" pick its five by the moment alone, or also lead with what this couch played last time ("Again: 1 to score a
   touchdown")?
