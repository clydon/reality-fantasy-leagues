# Tonight · A 2.0 (2026-12-21)

A remake of Tonight's A ("the couch", the user's pick from the Impeccable-only pass and the full-method round) with the parts the user
chose from the other directions, then choreographed: "Tonight in motion", continued. Lab only (`?d=A2`); no production screen changes.

The user, 11:30 AM: "I like A overall but there are parts of others i want implemented ... And a better way to show trivia. Also the
top bar needs to be able to handle multi boots". Then, relayed by the main session: 11:50, "the top timeline could be zoomed in and
swipable ... showing the air date ... For Shows without eliminations we should figure out something else to fill that box", and "we
can show a couple just for context of where other couch members are ... swipe to see who was voted out episode 1".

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
