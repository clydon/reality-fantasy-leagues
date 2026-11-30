# Watch along, coming in late or after

A human walkthrough design session (docs/HUMAN-WALKTHROUGH-DESIGN.md), 2026-11-30, for BACKLOG 306. The walk is WALKTHROUGH.md's
round 6 (`walkthrough.js --world=late`). The user: "navigating to a game that occurred earlier I can enter the watch along view
either from the beginning or at a certain time before getting spoiled to any scoring. Heck what if I want to join technically at the
end of the game, I just want to see the chat, top reddit comments and their timestamps, any games that went on on the couch. Kind of
a summary of what happened during the watch along (or what happened while you were previously watching along.)"

## The person, the moment, the goal

- **Joanna, Sunday, the game on, her stream started 40 minutes late:** "I want the couch's chat and the plays as my TV shows them,
  and not the score before my TV does."
- **Riley, Sunday night, the game over an hour ago, recorded:** "I stayed off my phone all afternoon. Kickoff, now, with the couch's
  chat as it happened. I don't want to know who won."
- **Andrew, Monday at lunch, never watched:** "What happened? What did everyone say, what did Reddit say, how did our games go?"
  He's after the story, and he knows the score already or doesn't mind it.
- **Conor, watched the first half along, paused at the half, back after it ended:** "Where I was, please. And what I missed in the
  chat is fine to see as I get to it, not before."

Situations that change it: the game on or over; the score held for you (Hide sports scores, "Watch it as if live") or not; a couch or
solo; a couch game on it (a Pick'em, a pool made at the half); Reddit's thread kept or not; on another phone than the one you paused on.

## What the walk found (round 6)

| You do | You'd expect | What happened |
|---|---|---|
| Joanna opens the app (the game on) | Nothing gives the score away | The hub's scores strip: ARI 3, SF 14, Q2 |
| This week | The card holds the score until she says how she's watching | The live card, 3 and 14 in its biggest type |
| The sheet's Watch along | It asks where she is first | Opens live: the score in the header, Q2 2:58 Live. "How are you watching?" only appears if she'd hidden scores beforehand |
| (bug) the sheet after Watch along | Gone, the live view in front | The game's sheet stayed over the live view, covering its clock: **fixed** (the sheet goes down as the live view opens) |
| Riley, the game over, the hub | The final held | Held: FINAL with an eye, no score. Good |
| Riley taps it, Watch it as if live | The watch along, from the start | Nothing opens; tapped again it asks only "I've watched it" or "Keep hiding". A dead end |
| Riley, This week | The final held | 30 and 36, "Final · Today" |
| The sheet | Watch it from the start | 30 and 36, "49ers won", "React to the win". No Watch along on a final game at all |
| "4 messages in its thread" | The couch's talk held to where she is | The league chat, every line at once ("That's a pick six, no way"), stamped 2:59 AM, not the game's time |
| Andrew, the sheet | What happened during it | The same thread: the couch only. No Reddit, no game times, nothing on how the couch's Pick'em ended ("zt_nd_alex · 1 in") |
| Conor, This week and the sheet | "You're at the half" | The final. His place is kept on his phone, read only inside the live view, and a final has no door to it |

What held up: the hub holds a final you haven't seen; Set where you are (the clock sheet) works and Back steps out of it one level.

## What must be true (PFD, R1 to R5)

1. **One door, one question:** "Watch along" on every game that has begun, asking where you are, with three answers or fewer, in
   the order the situation makes likely. Nothing else before it.
2. **Nothing scored before you choose:** no score, result, scoring pin or chat line on the door's first view; held slots keep their
   size ("–"), so the view doesn't change shape when it opens, and the held state looks meant, not broken.
3. **One name, one time:** "where you are" for your place; game time (Q2 3:12) for every moment in the watch along and its story.
   Your place is kept with your account and drawn wherever the game is ("You're at the half").
4. **Held by what you did, not what you set:** a game you didn't see is held at its door; your answer there is the rule for it
   until you're through; whoever wants the score pays one tap.
5. **The story is a game-time line:** how it ended and how the couch's games ended first, read in five seconds; then the score line
   as a spine with the couch's lines and Reddit's best hung on it at their game times, each a way back in at that moment; a bracket
   for your own stretch. From the start comes before the story, and the story's door says it shows the score.

## How familiar apps do it

- **Netflix, YouTube:** "Resume from 32:10" leads; "Start over" second. Where you stopped is the default answer, kept with the account.
- **YouTube TV, Peacock, opening a game in progress:** "Watch live" or "Start from beginning", asked as it opens. The same two-way
  ask, before a frame plays.
- **YouTube's chat replay (a past livestream):** the chat replays beside the video at the moment each line was said, with **Top chat
  replay** or **Live chat replay**. Reddit's best is our Top chat replay; the couch's lines are the live chat.
- **Twitch's VOD chat replay:** the same, each line at its moment.
- **ESPN, FotMob, F1 TV, DAZN:** a "hide scores" mode, and each held result revealed by its own tap ("Show result").
- **Slack, Discord:** a "You left off here" marker in the timeline, and "Jump to where you left off".
- **Apple Sports, the NBA app:** a finished game's page is the final, then its key plays on the game's clock. That's the story's spine.

Nothing new is invented: the ask is YouTube TV's, the place is Netflix's, the chat is YouTube's replay, and the story is a key-plays
page with the couch's and Reddit's lines in it.

## Round 2: the user's review (2026-11-30)

- **"The tap of the game or the eye-icon should bring up the same thing if scores are hidden."** A held game has one sheet. A tap
  on its card, on its eye or on the hub's tile opens it. The eye is a mark that the score is held, not a button of its own.
- **"The 'where are you?' has too many questions. We should just give them the time picker up front and set to start-of-game
  by default."** The three tiles are gone. The live view opens on **Watch from**: the periods and the game clock, set to kickoff
  (or to where you stopped, when that's kept), and one button that reads the choice ("Watch from kickoff", "Watch from the 2nd
  half", "Watch from Q2 11:14"). Tapping a period sets the clock to its start, so the start of the second half is one tap. The way
  past it is one quieter row: Go live (a game that's on) or Skip to the end (one that's over).
- **"'How it ended' could be reworded."** It's now **Skip to the end**, its line "The final score and the recap". What it opens is
  the **Recap**.
- **The Conor problem: away mid-game, then forced on.** Today, someone watching live who steps out at halftime comes back live,
  and an own-pace clock runs on while you're away. Now the live view notices you were away. Back in the app (the same screen
  coming back, or the app opened again) after **15 minutes or more** (round 3) with the clock running, it covers everything and asks:
  **Back where you left off** (the moment you left, your clock running from there) or **Carry on** (live now, or where your own
  clock has run to). Close, Back or a tap outside carries on, as today. A paused clock never asks; it's still where you paused.
  A commercial break or a trip to the fridge doesn't ask; a store run at halftime does.

## Round 3: the user's answers (2026-11-30)

1. **A final you haven't seen is held on This week, the Schedule and the game's sheet too**, as the hub holds it (reverses B1's
   decision 2: finals open on a sports page).
2. **The recap's Reddit: one comment from each team's subreddit per part of the game**, its most voted there. Football and
   basketball: each quarter; hockey: each period; overtime counts as a part. Baseball: after each inning with a run; through
   scoreless innings (a pitchers' duel), every 2 innings.
3. **A game that's on opens on Watch from the first time in**, Go live one row under it; the answer is remembered for that game.
4. **Welcome back waits 15 minutes** (not round 2's 10).

## Built (2026-11-30): slice 1

On the phone: `useGameScore` holds a final you haven't seen (36 hours) and a game you're behind on (place.ts); the card's eye and
the hub's tile open the game's sheet (Watch along on every game begun, Show the score when held); the live view opens on Watch from
with no clock of yours yet (`watch-from.tsx`), asks Welcome back 15 minutes after you left it running, and ends on the recap (one
comment from each team's subreddit a part: `bestComments`). Two calls made in the build: a place kept and paused opens the watch
along there (paused, no picker, no Welcome back), since nothing new shows; and in the live view, Skip to the end and Go live ask
before showing any final you haven't seen, at any age (the cards hold it for 36 hours). Slice 2, built the same day (migration
0465): your place with your account (a tablet knows where the phone left off), a couch line's game moment (said behind live, placed
there), the recap's couch games you weren't in. The walks: WALKTHROUGH.md rounds 7 and 8.

The sections below are round 1's, changed where rounds 2 and 3 replace them.

## The design

### The door

**Watch along** is offered on every game that has begun: on its sheet (the one yellow), on the hub's held tile's ask (in place of
"Watch it as if live"), and on Tonight's card for a sport's season as today. Its line says what you'll get, by the situation:

| The game, for you | The door's title | Its line |
|---|---|---|
| On, nothing held | Watch along | The plays and the couch's chat · you choose where you are |
| On, you're behind (a place kept) | Watch along | Back to where you are: Q2 6:10 |
| Over, you haven't seen it | Watch along | From the start, the couch's chat and Reddit as they happened |
| Over, you stopped part way | Watch along | Back to the half · nothing past it shows |
| Over, you've seen it | The watch along | What the couch said, Reddit's best, how your games went |

A held game has one sheet, whichever way it's tapped (its card, its eye, the hub's tile): the card held ("Final · not
seen", the eye, a bar for each score), **Watch along** ("Pick where you are: kickoff unless you say. The score stays held"),
then **Show the score** ("Shows it now, on every screen"). The hub's ask (Watch it as if live / Show the score) becomes this sheet.

### What you pass on the way: held where you haven't seen it

A game whose score is held for you draws, everywhere, its teams and "–" where the score goes, and in its top line where you are
instead of what happened: "Final · not seen" (an eye: Show the score), or "You're at the half" (a place kept). The same rule the hub's
strip keeps today, carried to This week, the game's sheet and the team's schedule. (Open question 1: this reverses "a final shows
straight away on a sports page".)

### The held first view: Watch from (round 2)

The live view opens held: the header's marks with a bar in each score slot, the bar with no fill and no pins, the strip and the
chat not drawn. Under it, **Watch from**: the periods as chips (those not yet played dimmed) and the game clock (typed digits, the
colon put in, as the clock sheet does today), set to kickoff, or to where you stopped when that's kept ("Where you stopped: the
half, 2 h ago"). A period tapped sets the clock to its start. One yellow button reads the choice; under it one quieter row: **Go
live** (on now: "Q2 2:58 now · shows the score") or **Skip to the end** (over: "The final score and the recap"). Both of those ask
once in place for a held game ("Shows the final now · Show it · Not yet"). Baseball: the half-innings as chips, then "tap at its
first pitch", as today.

Round 1's tiles, replaced:

| The game, for you | The tiles, in order |
|---|---|
| On, first time in | **Live** (now: Q2 2:58 · shows the score) · **Where you are** (the clock on your screen) · **From the start** |
| On, a place kept | **Back to Q2 6:10** (where you were, 12 min ago) · **Live** · **From the start** |
| Over, not seen | **From the start** (kickoff) · **Where you are** · **How it ended** (the story · shows the final) |
| Over, a place kept | **Back to the half** (paused 2 h ago) · **From the start** · **How it ended** |
| Over, seen | Opens straight on the story (nothing to hold), with Watch from the start at its foot |

Under the tiles, one line counts what's waiting, never what it says: "4 from the couch and Reddit's thread, each at its moment."

A tile that shows the score of a game held for you (Live, How it ended) asks once, in its own place: the tile's words turn to
"Shows the score now · **Show it** · Not yet", the same height. Nothing is drawn until Show it.

**Where you are** opens the clock sheet as today (the period, then the clock on your screen; baseball's half-inning and its first
pitch), with From the start and Live on its foot.

### Watching, behind or after

As today, on your own clock: the plays, the chat and Reddit's comments arrive at their moments, the couch's games held at their
tables until you're past them. Two changes:
- **Each line in the chat carries its game time** (Q2 3:12), not the clock on the wall.
- **Your place is kept with your account** as it moves (paused or running), so another phone, This week and the sheet know it.

### Back in the app after a while away (round 2)

Kept on the phone as you leave (the page hidden, or closed): when, and your moment then. Coming back to the live view (the same
screen, or the app opened again on it) 15 minutes or more later, with the clock running (live, or your own clock running), the
live view draws held (the header's bars, nothing else) under a sheet: **Welcome back** · "You were away 34 minutes. Nothing's shown
since." · **Back where you left off** ("The half · Q2 0:00 · your clock starts from there") · **Carry on live** ("Q3 9:12 now ·
shows the score"), or for your own clock **Carry on at Q3 6:40** ("Your clock kept running while you were away") · "Close carries
on, as if you'd kept watching." Back where you left off sets your clock to the moment you left, running; the couch's lines and
Reddit's since then arrive at their moments.

### The recap: Skip to the end

Reached by Skip to the end, by the door on a game you've seen, or by watching to the end on your own clock (it replaces today's
Final card and "I've watched it": reaching the end is having watched it).

1. **The result:** the score in the header as live has it; under it one line, "49ers 36, Cardinals 30 · Final".
2. **Your couch's games on it:** a row a game: its name, how it ended for the couch, and for you ("Alex's Pick'em · 3 of 4 right ·
   you were right"; "Riley's touchdown pool · the 4th quarter · Jordan won with 2"). A tap opens the game.
3. **The watch along, on the game's time:** the quarters as headings; each score a spine row (the team's mark, the play in a few
   words, the score after it); between them the couch's lines on their plates and Reddit's best (its votes, its sub), each with its
   game time. Reddit's best: the two most voted a quarter, and the top one after each score.
4. **Your stretch:** a bracket down the margin, "You watched along" from where you started to where you stopped; "Since you left"
   past it.
5. **Each line a way back in:** a tap opens it in place with **Watch from Q2 3:12** (the watch along at that moment, your clock).

A filter row over the line: **Everything · The couch · Reddit · Scores**, Everything by default.

## The paths a person takes

**Riley, the main path (over, not seen):** the hub's held tile (or its eye) → the game's sheet: **Watch along** or Show the score →
Watch from, set to kickoff → **Watch from kickoff** → the clock runs from kickoff, the couch's first line at Q1 14:20 slides in at
its moment. Three taps from the hub, nothing typed. Nothing of the score shown on the way.

**Joanna, the game on, behind:** the sheet's Watch along → Watch from (kickoff) → Q2, then 11:14 typed → **Watch from Q2 11:14** →
the plays up to Q2 11:14, the couch's lines up to there. Three taps and the clock typed. (Her phone's This week drew the live score before the door;
for a game on, the score is held only if she said so ahead, open question 4.)

**Andrew, the story:** the sheet (the final shown, he's fine with it) → **The watch along** → the story: 36 to 30, the Pick'em "you
were right", the line of the game with "That's a pick six, no way" at Q2 3:12 and Reddit's "what a throw" (+412) beside the 49ers'
second touchdown. One tap.

**Conor, back after the half:** This week: "You're at the half" (no final) → the sheet → Watch along, Watch from set to the half →
**Watch from the half**. On his tablet too.

**Conor, live, steps out at halftime to the store (round 2):** 34 minutes later he opens the app on the live view → Welcome back,
everything held → **Back where you left off** → his clock from the half, running; the third quarter's plays and the couch's lines
arrive as his TV (rewound) gets there. Or Carry on live, or Close, as today.

**A mis-tap: Skip to the end (or Go live), for a game held for you:** the row turns to "Shows the final now · Show it · Not yet".
Not yet (or a tap anywhere else, or Back) puts the row back. Nothing was drawn, so nothing is lost.

**A mis-tap: Watch from kickoff when she meant where she is:** the clock is running from kickoff. The clock button → Where are
you? → Q2, 11:14 → I'm here. One sheet, nothing seen past her place (kickoff shows less, never more).

**A mis-tap: Close on Welcome back when he meant to go back:** he carries on (today's behaviour), and the score at now shows. The
clock sheet's From the start and the periods still take him anywhere earlier; what he saw can't be unseen, so the sheet's first
button is Back where you left off and Close is small.

**A change of mind mid-game: skip to live:** the clock sheet's Skip to live, which for a game held asks once, as above. The place
is kept, so Back to Q2 6:10 is the first tile the next time in.

**Too late, a game from last week:** the door's the same. The plays, the couch's chat and Reddit's kept thread all keep. The couch's
games are over: their tables are held until your clock passes their end, and you can't join them ("Picks closed at kickoff" stays).
Make a game is off on a game that's over: "This game's over. Make one on the next."

**No connection:** the held view draws at once from what it has (the tiles need only that the game has begun). From the start needs
the game's plays: its tile waits ("Getting the game…") and works the moment they arrive. The story without a connection: "The story
needs a connection" and a Try again. Your place is saved on the phone and sent when you're back.

**Back at each step:**
- From the held view: the live view closes; you're on the page you came from (the sheet went down as it opened).
- From a tile's "Show it / Not yet" row: the row goes back to the tile; the live view stays.
- From the clock sheet: the sheet closes, the view as it was.
- From the story's opened line: the line closes; another Back closes the story.

## The states

| State | What's on screen | What can be done | A mis-tap costs, and its undo |
|---|---|---|---|
| The door (sheet) | Watch along, its line by the situation | Open the watch along | Nothing: the held view shows nothing of the game; Back closes it |
| Watch from, game on | Bars for scores, no pins, the picker at kickoff, Go live under it | Pick a moment and watch, or go live | Go live on a game held for you asks once (Not yet); a wrong period or clock is one tap or one digit to change, nothing shown yet |
| Watch from, over and not seen | The picker at kickoff, Skip to the end under it | Watch from a moment, or the recap | Skip to the end asks once in place: Not yet, Back or a tap elsewhere puts it back |
| Watch from, a place kept | The picker at where you stopped | Watch from there, or anywhere earlier or later | Kickoff is one tap (Q1); the old place stays named over the picker for this visit |
| Welcome back | Everything held under the sheet | Back where you left off, carry on | Close carries on (today's behaviour); the clock sheet still goes anywhere earlier |
| Watching on your clock | The game at your place, lines with game times | Pause, set the clock, Skip to live, Make a game (game on) | Skip to live asks once for a held game; the place before it is kept (Back to …) |
| The clock sheet | Period chips, the clock, From the start, Live | Set where you are | A clock past what's been played says so and changes nothing; Back closes the sheet |
| The story | Result, the couch's games, the line | Filter, open a line, Watch from a moment | A filter is one tap back to Everything; an opened line closes with the same tap or Back |
| Offline | Tiles drawn; From the start waits; the story says it needs a connection | Try again | Nothing is lost: your place is saved on the phone and sent later |

## The copy

- The door: "Watch along" / "The watch along"; lines as in the door table.
- The held sheet: "You haven't seen how it ended"; **Watch along** "Pick where you are: kickoff unless you say. The score stays
  held"; **Show the score** "Shows it now, on every screen".
- The held view: **Watch from**; under it "Nothing about the game shows until you start."; the clock's label "Game clock · Type
  the one on your screen, or keep the quarter's start"; a kept place "Where you stopped: the half, 2 h ago".
- The button: **Watch from kickoff** ("The plays, the couch's chat and Reddit, as they happened"), **Watch from the 2nd half**
  ("Q3 15:00 · the plays and the chat from there"), **Watch from Q2 11:14** ("Your clock, from where your screen is"), **Watch from
  the half** ("Where you left off · or pick another moment above").
- Under it: **Go live** "Q2 2:58 now · shows the score"; **Skip to the end** "The final score and the recap".
- The ask in a row: "Shows the final now" · **Show it** · Not yet.
- Welcome back: "You were away 34 minutes. Nothing's shown since."; **Back where you left off** "The half · Q2 0:00 · your clock
  starts from there"; **Carry on live** "Q3 9:12 now · shows the score" / **Carry on at Q3 6:40** "Your clock kept running while
  you were away"; "Close carries on, as if you'd kept watching."
- Waiting: "4 from the couch and Reddit's thread, each at its moment."
- On the way: "Final · not seen" (the eye: "Show the score"); "You're at the half"; "You're at Q3 6:41".
- The recap: "Recap" (the header's state); "Your couch's games"; "The watch along"; the filter "Everything · The couch · Reddit · Scores"; the
  bracket "You watched along" / "Since you left"; an opened line's button "Watch from Q2 3:12".
- Errors: "That part of the game hasn't been played yet. Check the clock on your screen." (as today); "Getting the game…"; "The story
  needs a connection" · Try again.
- The screen reader: the held header reads "Cardinals at 49ers, the score held until you choose"; a tile reads its title and line;
  the ask reads "Shows the score now. Show it, or Not yet"; a story line reads "Q2 3:12, Alex: That's a pick six, no way. Opens
  Watch from Q2 3:12".

## The interaction

- **Tiles:** buttons, 72 px tall, full width, the first yellow-ruled (the chyron line) and the rest plain on bg-card; the ask turns
  the tile's own contents, its height held.
- **Held slots:** the score slot's "–" is the number's width (w-8), so the header doesn't move when the score lands.
- **The view opening:** the score fades in (opacity, 200 ms), the plays rise 8 px as they fade in, the chat's first lines slide up;
  under reduced motion, all at once.
- **The story's line:** a list; each row a button with aria-expanded; the opened row's Watch from button is 44 px; the bracket is
  drawn in the margin (aria-hidden), its words in the row where it starts.
- **Your place:** kept as the clock (moment, wall time, running) on the account's watching-later row (sports_recordings), written
  as you pause, set or leave (at most every 15 s while it runs), read by the card, the sheet, the hub and the live view.

## What it needs underneath (backend first)

1. **Your place with your account:** sports_recordings gains the clock (moment, wall time, running); the phone's kept clock becomes
   its offline copy. A held game is a row; a row with a place is "You're at …".
2. **A couch line keeps its game time:** a message said behind live stores the sender's moment (today it lives only in the sender's
   phone), so everyone's replay puts it where it was said.
3. **The story's read:** one route with the result, the couch's games on the event and how they ended for the couch and for you,
   the couch's lines and Reddit's best with game times, and your stretch.
4. **Held on the way:** the cards and the sheet ask useGameScore with "not seen" for finals as the hub's strip does (open question 1).

## Open questions

1. **Hold a final you haven't seen on This week and the game's sheet too** (as the hub's strip does: "–" and an eye), or only behind
   Watch along? Holding is one rule everywhere and keeps Riley safe on the way in; it reverses "a final shows straight away on a sports
   page", so anyone checking scores pays a tap per game they didn't see.
2. ~~Coming back part way through a finished game~~ (round 2: the picker starts where you stopped).
3. **Reddit's best:** the two most voted a quarter and the top one after each score, or fewer?
4. **A game on:** should Watch along open on Watch from the first time in (Go live one tap under it), or open live unless you've
   said you're behind? Recommended: Watch from the first time in, then remember your answer for that game.
5. **Welcome back's wait:** 10 minutes away with the clock running (round 2's call, against the user's "20 minutes or another
   sensible time"): right, or longer?
