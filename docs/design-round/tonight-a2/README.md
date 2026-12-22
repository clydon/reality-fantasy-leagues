# Tonight · A 2.0 (2026-12-21)

A remake of Tonight's A ("the couch", the user's pick from the Impeccable-only pass and the full-method round) with the parts the user
chose from the other directions, then choreographed: "Tonight in motion", continued. Lab only (`?d=A2`); no production screen changes.

The user, 11:30 AM: "I like A overall but there are parts of others i want implemented ... And a better way to show trivia. Also the
top bar needs to be able to handle multi boots". Then, relayed by the main session: 11:50, "the top timeline could be zoomed in and
swipable ... showing the air date ... For Shows without eliminations we should figure out something else to fill that box", and "we
can show a couple just for context of where other couch members are ... swipe to see who was voted out episode 1".

The story: https://claude.ai/artifact/EDjzCVUNCah5L4cXdVSPaa ("Tonight · A 2.0", private): every situation's clip and stills, the
Games tab, the check's scores, what changed from A, and what's left open.

## The method

Intent (`spec.md`: the job, the rank order, seven situations, the drill-downs, what's left out) → Perception-First Design solve
(`first-view.md`: R1 to R5) → Impeccable shape (`shape.md`) → the motion-design skill (the motion, below) → the build → one check
(Impeccable critique, PFD evaluate, a cold read) → one batch of fixes.

## What A 2.0 is

| Part | From | What it does |
|---|---|---|
| The answer | the full-method A | the next episode and when at the title's size ("EP 9 · WED 8 PM"), then "In 6 days · Watched Ep 8 ›" (the door to Where you are); the show's name is the bar's title |
| The season strip | this lab's A, zoomed (11:50) | one box an episode, about three and a half on screen, swiped; who left (one face, two side by side, three or more as a count), the standout when nobody left, the winner in green; the couch's faces on their episodes; air dates; an edge hint for anyone off screen; a tap opens that episode's recap |
| The couch in words | both A's | "Riley, Jordan and Casey are with you on 8", then "Sam · Ep 6 · 2 behind" |
| Due, Watch along | Tonight | the app's strip; one Watch along ("Opens at 8 PM, with the couch") |
| Last time | the pager, rewritten | a short caps headline of who left ("Kristin and Kilby out"; nobody: the episode's title), the episode's own sentence under it, the write-up (four lines), who left by place, the box score one tap down |
| On the couch | A (the user's pick 3) | the couch's lines, Add your GIF, Talk about Episode 8 |
| Trivia | new | this week's round (or your score), the couch's right answers this season as bars, last week's answers one tap down with who got each |
| The roster and Gone | B (the user's pick 1) | the wall by group with Reward and Immunity on the faces; Gone as small greyed faces with their episode (the big Out cards struck out) |
| The final order | B (the user's pick 2) | the winner crowned, the finalists, everyone by place, then "You won 1 of your 5 games" |
| Best on the night | B (the user's pick 1) | the last episode's top four as bars |
| Stats | the app (the user's pick 4) | two stats side by side, names whole (wrapping, never "Rainb…"), All 16 stats; "Up to Ep 8" or "The whole season" |
| Games tab | new | one card a game: your place, the gap in words, your team as faces; Start a game |

Names are the season's own: the stats read's short name unless the season's write-ups use the surname more ("Kilby", as the episode
and the couch call him, not "Danny").

## The motion

One personality, the broadcast package of `docs/design-round/tonight-motion/` (the house ease-out, 160/280/480 ms, the rise out of a
mask, no bounce), played only on news since your last look; reduced motion is a fade and the end states.

| Moment | Feeling | What moves |
|---|---|---|
| The answer | anticipation | the next episode rises out of its baseline; "Watched Ep 8" rolls up from your last look's number |
| The strip opening | the season arriving | the boxes on screen rise 10 px in a 60 ms wave (never the off-screen ones: the 1/3 rule); the next box's lit edge draws |
| The episode you just watched | weight | who left drains to grey (600 ms in-out), a double boot's two faces 80 ms apart, the red foot draws after |
| The couch | company, moving on | each face appears where it stood at your last look (one box back at most) and rides to its episode; yours last |
| The swipe | following the finger | the platform's own scroll and snap (momentum, mandatory snap to a box's start); nothing animated on top of it |
| A tap on a box | one subject, two views | the strip's white ring moves to it; the pager scrolls smoothly to its card; a swipe of the pager moves the ring back |
| Edge hints | a nudge, once | slide in from their edge after the strip lands |
| Box score, last week's trivia | a list arriving as a list | the chevron turns; the rows rise in, 30 ms apart |
| Gone | weight, once | the faces who left in your last episode drain the first time Gone comes into view |
| Best on the night, trivia's bars | measuring | the bars grow from their left end in a 60 ms wave, the first time they're in view |
| The final order | joy, upward | the plate rises in, the winner's photo blooms into colour, her name rises, the green tag snaps in last; the finalists after; everyone else in 12 ms steps |

Never: a loop, a bounce, confetti, anything past your mark, or a control waiting on motion (everything is in place and tappable from
the first frame: the boxes start at 35% opacity, never invisible).

## The check, and its one batch

Once each, on every situation's frames (`check/`: premiere, pre, after, after as the watcher, complete, The Traitors, Below Deck):

- **Impeccable critique** (`critique.md`): 24 of 36 (error recovery n/a). P0: Box score and last week's answers opened to empty panels.
  P1: Danny Kilby named two ways in one card; a watcher's places and tribes differing from a player's; the Earlier cue cut to "ier".
- **PFD evaluate** (`pfd-eval.md`): 65 of 100. R1 met everywhere; R5 failed where the recap's headline peeked into the first view and
  said the night's departure a second time; R4 strained by the app's own strip lines.
- **Cold read** (`cold-read.md`): the strip's faces read as the box's under them; game words in the due strip ("Pool Party: pick who
  stays", "waivers"); empty drill-downs; numbers without units; facts differing across screens.

The batch: the opened lists show their rows in full from the first frame, rising 6 px (the stills had caught them faded); one name a
person, by how the season's words use each name alone; a roster after a merge is the merged group wherever the reads know it (a
watcher's don't: below); standout moments whole;
the strip's edge pills a 44 px tap area and no Earlier cue; trivia's bars by rate; the Games tab's ties by total, "Finished 2nd", its
place at the row's size, and Tonight's own words for where you are in place of the app's progress row; the first view ends before Last
time (the art taking the room). Then one confirming run of every situation (the story's clips and stills).

## Left open, and noticed (for the main session)

(2026-12-21, the build's part 4: the first four are settled in the app; docs/PLAN-tonight-a2.md, "Part 4, as built".)

- **The app's own parts on these frames, unchanged here:** the due strip's game words ("Pool Party: pick who stays", "You run Couch Cup
  · +1 more · Waivers close Wed 6:29 PM"), the red tab badge (against "red only for leaving"), the app's progress row's bare countdown
  ("3:01:13", kept off A 2.0's Games tab), and on Below Deck the app's progress row saying "You finished it" with Ep 6 to come.
- **A watcher's reads don't know the merge:** the stats read has no "Merged" turn for a watcher, and the episodes read and the
  couch's games seen from outside carry Toka and Savu after Ep 7 (only a player's own game read has the merged tribe). Casey's roster
  splits into tribes beside a merged recap; the lab doesn't guess the merge (data.ts uses the turn where a read has it). A fix in the
  reads.
- **A shared vote's places differ by read:** a player's read has Kilby 11th and Kristin 12th, a watcher's the other way (noted in the
  Impeccable-only pass too). A 2.0 now names the two in the episode's own order everywhere, but the places come from the reads.
- **Names drift by mark:** the name a person goes by is read from the write-ups up to your mark, so before Episode 8 Kilby is "Danny".
  A name field on the cast (the show's own "goes by") would settle it for every screen.
- **Three or more out in one episode** is built (a count over their faces) but no real season here has one accepted: The Traitors 5's
  Ep 12 ("Kriste, Katie and Victor were banished") isn't in its accepted results, and its research accepted four exits twice (the copy
  keeps the first).
- **Research headlines' case varies** by show ("Rob Quit, Patt Was Blindsided" against "Joe was banished, Ben was murdered").
- **A watcher's Games tab** says "You're not in a game on this show yet" and offers Start a game; the couch's games to join aren't
  listed there (the app's Games tab lists them).

## Running it

```
node scripts/dev-test/tonight-lab-world.js up --stage=pre|after|complete|premiere|traitors|below-deck
GYS_CLOCK_FILE=.ui-atlas/ti/clock.json NODE_OPTIONS="--require <abs path>/scripts/dev-test/fake-clock.cjs" node node_modules/next/dist/bin/next dev -p 3031
BASE=http://localhost:3031 node scripts/dev-test/tonight-a2-trivia.js [--alex]       # the couch's trivia, played through the route
BASE=http://localhost:3031 node scripts/dev-test/tonight-a2-film.js --stage=after [--who=casey] [--reduce] [--no-clip]
# by hand: /show/<seasonId>/tonight-lab?d=A2[&tab=games][&replay=1|&look=settled], signed in as zt_nd_alex
node scripts/dev-test/tonight-lab-world.js down
```

The clips and stills carry real show pictures and stay in `.ui-atlas/` (ignored).
