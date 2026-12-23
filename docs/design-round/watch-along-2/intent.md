# The watch along, tidied, and Reddit in its place: Intent (2026-12-22)

The user: "With the watch along, we need to tidy it up a bit more, make the UI a little better. For Reddit comments, active threads can be
overwhelming and outshine real lobby chat, so that setting is per user and we should be able to skip past reddit comments if we want."
And: "a way for the host and other players to view people in the watch along … or see if they disconnected".

**The job:** you watch with your friends. The screen says where the thing you're watching is, how you're doing, and what your friends
just said, at a glance and without anything moving under your eyes. Reddit keeps you company when they're quiet.

## What's there now (looked at first, 2026-12-22, 7:30 to 7:50 PM; real NBA and NHL games, and Survivor 51 Episode 12's thread said again in time)

| First screen | 844: controls | things to read | the chat | 667: controls | the chat |
| --- | --- | --- | --- | --- | --- |
| Show, four on the couch | 35 | 57 | 397 px, 47% | 32 | 220 px, 33% |
| Show, twelve | 34 | 53 | 390 px, 46% | 32 | 213 px, 32% |
| NBA game, four games of yours | 16 | 36 | 489 px, 58% | 16 | 312 px, 47% |
| NHL game, none of yours | 9 | 15 to 20 | 596 px, 71% | 9 | 419 px, 63% |

- **Moves by itself in two minutes at the loudest:** the chat, 518 px up (over a whole pane), every 12 s; the clock, each second. Nothing else.
- **Two minutes after three friends' messages on the NBA game, none of them was on the screen**: nine Reddit comments were. That is the complaint.
- **A first-timer taps** Score it (the only yellow thing, half the width of the chat box), then the TV and Pause buttons to find out what they do.
- The people line takes a row (two with twelve) to say "Christopher, Dana and 6 more are watching now · Christopher with you", and says nothing
  of who paused, who's behind by how much, or who dropped out: someone whose phone lost its connection just isn't in it. A game has no such line.
- Every comment carries a 50 px time, repeated ("Q1 4:12" eight times over a time-out), and an arrow out to Reddit.
- The one Reddit setting is behind a sliders button; how many come is a second panel down; turning it off lasts the visit.

## The flood (thread-flood.js; top-level comments, what the app shows)

| Thread | a minute, median | busy (one in ten) | the worst minute |
| --- | --- | --- | --- |
| Survivor 51 finale | 57 | 140 | **392** (the reveal at 9:06), 6.5 a second |
| Survivor 51 Episode 12 | 47 | 133 | 164 (the boot) |
| Lions at Vikings, one team's thread | 27 | 80 | 231 (the end); 162 the minute after the pick-six |
| Maple Leafs, tonight | 7 | 18 | 28 (a goal) |
| Raptors, tonight | 7 | 15 | 30 |
| **The couch itself** (production, counts only) | **a line in about ten minutes** | 1 | **2** |

- After a score or a boot a thread runs 3 to 6 times its usual for two to four minutes, a minute behind the play.
- **Live, nobody has voted yet.** Of 732 comments read within a minute of being posted tonight, 3% had 3 votes and 1% had 5. At ten minutes, 19%
  and 6%. So "the ones people upvoted" can't be how a live comment is chosen: today's Top 5 a minute is really the newest five. The votes are
  real for a stretch that has gone by, and for anyone watching behind.
- **Friends are quiet most of the time.** A design where Reddit is one row whenever a friend is in the room is an empty chat for twenty
  minutes. So Reddit takes the room friends aren't using, and gives it back the moment one speaks.

## The three things on the screen, at any moment

1. **Where it is** (the score or the episode, your clock) and **what's in play** (the field; the cast).
2. **How you're doing** (your games, the chosen one's people).
3. **The talk**: your friends, then Reddit.

A call that asks is the one visitor: it hangs over the top of the talk and goes.

**One order for both kinds:** the clock; your games; the field or the cast; the talk, headed by who's here and how much Reddit; the box.
The seam belongs to the talk, so the two things about the talk sit on it: people on its left, Reddit on its right.

## What goes behind a tap

| Today in the open | Where it goes |
| --- | --- |
| The people line (32 to 50 px) | Faces on the seam; a tap has everyone |
| The bolt ("Screen stays on") | Gone: it always is |
| Pause beside Ad break on live TV | One button: Ad break live, Pause on your own clock; the other is in the clock's sheet |
| Tonight, Plays, Stats doors on a row of their own | The bar goes to the header's foot; the doors to where their thing is |
| The sliders button | Gone from the row: Reddit's own word on the seam opens the rest |
| A time on every comment | On people's and moments' lines; a stretch of Reddit has none |
| An arrow out on every comment | On the comment you've tapped |

## The people

| Who | The moment | What they need |
| --- | --- | --- |
| Someone's grandma | a boot, everyone typing | her family's words, still there when she looks up |
| The data lover alone on a Tuesday game | twenty quiet minutes | the thread, whole, at full speed |
| A couch of twelve at a finale | 392 a minute | twelve people readable; the thread felt, not read |
| Someone who walked in late, behind | their own clock | nothing past it, and who's ahead by how much |
| The host | someone's gone silent | paused, or lost them? |

## Two directions for the talk

- **A · One conversation, and people always win.** Reddit stays in the chat. A stretch of it between two people's messages folds to one row: its best
  line and how many. Under the last message, Reddit's live lines fill the room that's left and no more; they never push a person off.
- **B · Two rooms, one door.** The seam has two tabs, Couch and r/survivor. The couch's has no Reddit but one line at its foot; Reddit's is the whole
  thread, and a friend's message comes over it on a plate and stays until you've seen it.
