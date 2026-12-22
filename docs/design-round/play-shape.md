# Play: the games' own place (Intent, first view, shape)

Lab: `/home/play` and `/home/play?w=<season>-<game>` (dev only, a 404 in production). The brief is the main session's, from the user's
words on 2026-12-22: "something that will make users go 'whoa I didn't know that was possible'. It certainly helps when you can directly
relate it to a show they are currently watching."

## Who, and what for (Intent)

| Who | Comes for | Leaves with |
|---|---|---|
| Someone with a move due | the move | it done in one tap |
| Someone checking how they're doing | their place in each game | it, without opening one |
| Someone who knows two kinds of game | nothing: they didn't know to look | one game they want to play, on a show they watch |
| Someone who likes choosing | the whole range | a short list that feels like them |

Order on the page: what's due, my games, one kind of game nobody here has played, ways to browse.

## What has to be seen first (perception)

1. **What's due is the largest thing and the only yellow.** Its action is its title.
2. **A game explains itself by what happens to people you know.** In three seconds with the sound off: someone falls every week, the lowest one.
   If a rule has to be read, the picture is wrong.
3. **One picture a game.** One thing moves at a time: the points come in, then the blade falls.
4. **The end is unfinished.** Two are left and one goes next; the next episode is the reason to start.
5. **One way in,** with when it would start.

## The first rule: the real card, on their season

A promoted game is the app's own card (`board.tsx` GameCard) handed the engine's own game, week after week. Nothing is drawn for the
promotion alone. What the card lacked, the game gets, wherever its card is:

| Part of the card | For | Drawn from |
|---|---|---|
| **The blade** (`CutRun`) | a guillotine, lives, any game people go out of | each seat's week and when it went (`table[].week`, `outAt`) |
| **The line** (`WorthRun`) | a stock market, a bank, a salary cap | worth and prices each week (`season.worth`) |
| **The pull** (`CatsRun`) | a sport by categories: a row a stat, in words, the bar dragged to whoever leads | the week's categories (`categories.weeks`) |
| **The picks** (`PicksRun`) | a pick a week, with the lives it has | each week's pick and whether it stood (`plays.rows`) |
| **The team** (`TeamsRun`) | a game you draft once | who you hold and when each went home (`team`, `cast[].out`) |
| **The lives** (`LivesRun`) | everyone together | `coop` |
| **The race** (`RaceRun`) | everything else | each seat's totals, week by week |

**The loudest beat is yours:** you go, or the one you hold goes home, or you win the week. It's held a second over the card, with a face, and
nothing else moves under it. The first fall comes inside two seconds and the whole is under eight. A tap stops it on that week.

After a reveal the same part plays tonight's step only. Play adds the show's picture, its light, the game's name at size, its one line and
the way in.

One line a kind is written by hand, what you do and what decides it ("Pick a team. The lowest each week is out."). Everything else follows
the game, the last words too: they say what's open next ("Casey or Ada goes next", "$13 to catch Jordan").

## Which game, and why this one

A rule, in order; the first that fits, never the same one twice in a row:
1. A kind nobody on the couch has played, on the show they're furthest along on together.
2. It must have a picture that moves by now: two weeks at least, and something happened.
3. It must fit who's here: a guillotine for a crowd (a small couch gets computer players up to eight, and the page says so); two people get head to head.
4. It must fit what's left: with two episodes to go, a finale game.
5. A sport's only for people who follow that sport.

## What it never does

- Shows anything past the person's own mark. Each person's is played at their own mark.
- Says a team was their choice: "Teams dealt at random".
- Deals again for a better story: one deal, from the season, the episode, the game and how many of you there are.
- Says who'd have won unless the engine played it.

## What the replay is, exactly

The season's real results, one night at a time. The couch's real names. Teams dealt by the engine from a fixed seed; lineups and trades made
by the app's computer players. A moment only the couch can say scores nothing. In the NBA week the engine settles categories once, at the
week's end: the days before it are its own count of the box scores so far, and the card says only the day.

## The page around it

- **The name is Games,** as the hub's button says, with one way back (Home), the bell and your face. No gear: settings are in your face.
- **One yellow.** While something's due, "Play it for real" is outlined.
- **The next one's edge** shows at the side; a swipe brings it, and it plays when it's in view.
- **By feel,** five rows: one tap a week, pick once just watch, everybody against the show, chaos, for people who love numbers. A kind the couch
  already plays isn't offered again.

## The check (one critique, one batch; 24 of 40 before the batch)

An independent reader on the frames, and the main session's nine points on the first films. Fixed: whose loss it was ("Down $42 this week"),
the card's words waiting for the blade, wrong guesses that aren't people voted out, the pull's spacing, last words that pull, one line that
says what you do, outlined second buttons, overlays cleared before anything moves, the poster shortened over the page's what-if, a picture
for games you draft once.

Left: at 667 high the first what-if's card starts at the fold. Two faces can touch at the end of a race. Bounty hunters and Secret Traitors
don't show their twist. The points race isn't a picture of anything.
