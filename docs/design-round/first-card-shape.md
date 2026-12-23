# One game, already made: Games, the wall and Create a game (Intent, first view, shape)

2026-12-23, branch `games-page`. From the verdict on Create a game (4 of 10 for a grandma, 4 for a data lover) and [play-shape.md](play-shape.md).
Its one change, taken whole: **open on one game already made for this show and where they are, with its first move on it.** The skills run once each:
Intent (journey), Perception-First Design (solve), Impeccable (shape).

## What people come to do (Intent)

| Who | Comes to | Today | Now |
|---|---|---|---|
| Grandma, on Episode 6 of a season that's aired 11 | play something with her grandson | 20 tiles, 3 starts, a game from Episode 12, nobody to send it to | taps a face: it's started from her Episode 7. Send it |
| Someone who loves numbers | set the scoring, draft on the numbers | Scoring shows no points, the draft says 0 for everyone | every moment and its points where Scoring is first said; each person's points so far in the draft |
| Someone who knows two kinds of game | nothing: they don't know to look | names in a list | the next game, playing itself out on their own show |
| Someone with a move due | the move | Home | Home, still. Nothing due lives only on Games |

**The way through, and its ends:** a card with a first move → the move → *made* (whose it is, who hears, Send it, Undo) → the game. Back from *made* is the
game, never the setup. Closed before the move, nothing exists. Undo on *made* takes back the game and the move together.

**A move is the start** where one person can make it alone:

| Kind | Its first move, asked as | Made with |
|---|---|---|
| a pick each episode (Survival pool, Last one standing, No repeats, Weekly picks, Together) | "Who's still aboard after Episode 7?" | that pick |
| a team anybody can share (Fantasy, Best ball, Outlast) | "Pick your 5" | the team, its first ones starting |
| one question or a few (Prediction sheet, Season predictions, Who does it most) | the first question, whole | that answer; the rest wait on the game's page |
| dealt, or needs the others (Out of a hat, a draft in turns, an auction, head to head) | one button, and the page after says the one next thing | nothing more: one start, never three |

**It starts where they are.** At your own pace, from their next episode, by the honor system. The engine has had this since November (every seat plays one
episode at a time; whoever joins starts at their own next one, never one they've seen), so nothing about how points count changes: only which start the sheet
opens on. The next to air stays one tap away. A sport's games are as they were.

## What has to be seen first (perception)

- **R1, one thing to look at.** The first view holds one question and the faces that answer it. No list, no tiles, no settings above the fold.
- **R2, the group reads as answers.** Faces the same size, close together, names under; the question touches them. Nothing else on the card is as big or as bright.
- **R3, the action is the thing itself.** Tapping a face is the start, and the line under says so before the tap ("Tap one and it's started"). There's no yellow button to
  find, because a second start is what broke it.
- **R4, what it costs is known.** One line: from which episode, how often, how you win. Who hears is said where they can still stop it, on *made*.
- **R5, a way out that isn't a wall.** "Another game" in the same place on every card; everything else under it, one tap.
- **After the tap, the eye follows the face they chose.** It's the only thing that moves, and it lands beside their own: that is the game.

## The shape

**The card** (`src/new/couch/ready/`): a kind's name; the question as the title; the answer (faces, a question's two sides, a team's slots); one line. Same card in four
places: the front of Start a game, Games, and (the front door's session) a new person's first game and the signed-out page. It takes a season and who's asking, and
says when it's made; it draws no sheet, no page.

**The front of Start a game, a show** (390 x 844): the header says where you are; the card; "Another game"; then *Say the game you want*; then *Every game*, which is today's
gallery, unchanged, a level down. A sport keeps its own sheet: it was judged good.

**Made:** the show's art, the game's name, your face and the one you picked, the others' places filling as they're told, **Send it to someone** in yellow, *Go to the game*
beside it, Undo until they hear.

**Send it:** the phone's own share sheet with the game's link; where there isn't one, the link copied and the code big enough to read out. The link is the person's couch code with
the game on it (`/join/CODE?game=`): it works tomorrow, opens on the game, and whoever opens it plays by what the game says about joining.

## What moves, and what it says

| Movement | Says |
|---|---|
| the face you tapped travels from the grid to beside yours (320 ms) | this is your pick, and it's in |
| the others' places arrive one after another (60 ms apart) | these people can play |
| a friend's face drops into its place the first time you look after they join | they're here |
| a dealt card slides off, the next is under it | this is another one, not a change to the last |

Reduced motion: the end of each, at once. Nothing else moves.

## What it never does

Starts twice. Puts a tick beside something that isn't done. Shows anyone past the person's own mark (faces are who's left as far as they've seen). Says a computer dealt team was
their choice. Asks a question before the first move.
