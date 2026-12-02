# The field, play by play: the page spec (Intent)

The user, 2026-11-30: "really take a great approach to the field view, mock some beautiful animations that are unique to
different plays. They should be informative and exciting. The height should not be more than double what it currently is,
preferably a bit less. I want to see rushes, throws, penalties, kicks, interceptions, fumbles, etc."

## The strip's one job

Show how the ball got where it is, in the second after the play reaches you, then hold where the game stands for the next
snap. Today the strip jumps: the line of scrimmage slides, and how it got there is only in the words of the play list. A
40-second wait between snaps ends in a silent leap.

## Two people, two arcs (not smoothed into one)

- **With the game on TV** (most of the couch). The phone is a second screen, and they look down between snaps. The animation is
  a recap of what they just saw. They need it short, and its settled state has to carry the facts on its own: who, how far,
  the new down. The excitement is a bonus.
- **Following without the broadcast** (at work, at a kid's game, a game they're catching up on later). The animation is the
  play. They need it readable as a play (a throw looks like a throw, a turnover looks like a turnover) and worth watching.
- Across both, the **casual player** needs "good or bad for my side?" in a glance (colour, direction, one big word:
  TOUCHDOWN, INTERCEPTED). The **sweat** wants who, how far, the yards after the catch and the spot.

## Situations, and what the strip shows in each (in rank order)

| Situation | What it shows |
|---|---|
| A play reaches you, live or on your own clock (plays come at their broadcast gaps) | 1. The play's motion. 2. At landing: the yards at the ball, then a first down if it earned one, then the next snap's down and distance, then the result line. 3. Settled: the play's trace, the new spots. |
| Several plays at once (Watch from, jumping ahead, the app reopened) | No chain of animations. The field settles straight to the newest play's end: its trace, its result line, the spots. Tap to replay it. |
| A break (timeout, two-minute warning, end of a quarter or half) | No motion. The field dims a little, a quiet plate names the break ("Timeout · DET · 2 left"), and the last play's trace stays. |
| A score or a turnover | The big caption (TOUCHDOWN, INTERCEPTED, FUMBLE, SAFETY, GOOD) holds about 1.5 s, then folds into the result line. |
| Reduced motion | Each play lands straight in its settled state (trace, yards, result line) with a short crossfade. Nothing moves. |
| You looked away, the screen went off, or the tab was hidden | Coming back to a newer play settles it rather than replaying something minutes old. |

## Nothing is told before the ball gets there

- At the snap, the header keeps the down and distance the play **started** from. Its right side (the result line) fades out.
- The motion runs. The outcome lands **when the ball stops** (the tackle, the catch, the kick coming down), in this order:
  1. the yards at the ball (+12, −8);
  2. the line to gain moves, with a 1ST DOWN stamp if one was earned;
  3. the header turns to the next snap's down and distance;
  4. the result line: who and what.
- **The score bar waits too.** A touchdown's 6 lands when the ball crosses the goal line, a field goal's 3 when the ball passes
  the uprights. Today the score bar would give it away first: the live view holds its new score until the strip says the play
  landed. Likewise, the play list's new row slides in at landing, not at arrival.

## What each kind of play must say

The motion's grammar follows what fans already know from ESPN's Gamecast, the NFL app's drive chart and broadcast telestrators: a
**solid line is a run**, a **dashed arc is a throw**, a **tall arc is a kick**, a **colour flip is a turnover**, and a **yellow flag is a penalty**.

| Kind | The motion | The result line (who, how far) | After |
|---|---|---|---|
| Run | Handoff, a burst through the gap the words name (left end … up the middle … right end), a solid trail | "J. Williams +12" | The new down. A first down stamps at the line to gain |
| Run for a loss | The burst meets the wall and is driven back | "J. Gibbs −3" | The new down |
| Run for a touchdown | The run, then the end zone floods with the scorer's colour | TOUCHDOWN caption, then "K. Turpin 22-yd run" | The score ticks at the line; then the kickoff spot |
| Short pass | A short dropback, a low quick throw to the side named, the catch, then the run after it | "C. Williams → K. Raymond +12 (6 after the catch)" | The new down |
| Deep pass | A longer dropback, a high arc with hang time, the catch | "J. Goff → J. Williams +39" | The new down |
| Touchdown pass | The deep pass into the end zone; the flood | TOUCHDOWN, then "Stroud → N. Collins 42 yds" | The score ticks at the catch |
| Incomplete | The throw to where it was aimed; the ball falls and bounces; an ✕ | "Incomplete · deep right for J. Williams" | Same spot, the next down |
| Sack | Dropback, the rusher closes, a hit, the passer driven back | "SACK · D. Moore −8" (the defence's colour) | The new down |
| Interception | The throw is cut off where it was picked; possession flips (arrow and colours); the return runs back the other way | INTERCEPTED, then "A. Haulcy, 2-yd return" | The other side's ball |
| Fumble lost | The run or catch, the ball pops loose and bounces, a scramble, the recovery in the other colour | FUMBLE, then "C. Donaldson · recovered by CHI A. Booker" | The other side's ball |
| Punt | The punter steps back, a tall tumbling arc with hang time, the landing; then a return run, a fair catch (FC) or a touchback (the ball rolls in and is placed) | "Punt 64 yds · K. Turpin 24-yd return" | The other side's ball |
| Kickoff | The tee at the 35, a long arc; a touchback is placed, a return runs | "Touchback · CHI 35" or "D. Carter 23-yd return" | The receiving side's ball |
| Field goal good | The snap back, the kick toward the uprights, through; the uprights flash | GOOD, then "C. Santos 40 yds" | The score ticks at the uprights; then the kickoff |
| Field goal missed | The kick veers the way the words say (wide left or right) or drops short | "No good · B. Aubrey 40 yds, wide left" | The other side's ball at the spot |
| Flag before the snap | The flag is tossed in, lands at the line, the ball is walked off | "False Start · J. Scruggs · 5 yds" (the flagged side's tag) | The same down, the new distance |
| Flag that wipes out a play | The play runs as a ghost, the flag lands at the foul, the ghost is struck out, the ball is walked off | "Defensive Holding · IND K. Harris · 5 yds, auto 1st down" | The new down |
| Safety | Driven back into his own end zone; the end zone floods with the defence's colour | SAFETY, then "D. Jones sacked by W. Anderson" | The score ticks; then the free kick |
| Kneel or spike | A small dip, or the ball slapped down | "Kneel" | The clock runs |
| Timeout, two-minute warning, a quarter's end | No motion (see Situations) | "Timeout · DET · 2 left" | |

**Lanes are a fair picture, the numbers are exact.** The words say left, middle or right, and short or deep, so the throw goes to that
third of the field. The yards, spots, downs and names are ESPN's own. No play draws all 22 players or a route: nothing in the data
places them, and a made-up formation would be a false picture.

## Settled state (until the next play)

- The last play's trace, faint: the throw dashed, the run solid, a kick a dotted arc, a turnover's return in the other colour.
- The line of scrimmage and the line to gain for the next snap. The drive so far as a thin band in the offence's colour.
- The header: left, the next snap's down and distance with its spot; right, the last play's result line.

## Replay

- Tap the field to replay the last play. A small replay mark shows once it settles; the whole field is the target.
- History stays in the play list below. Tapping a row there to play it on the field is a natural next step, but it isn't in
  this round.

## Size

At 390 the strip today is 80 px (a 28 px line over a 46 px field). The new one is 28 px + 6 px + a 96 px field = **130 px**,
1.6×, under the user's ceiling of 2×. The height gives the field its width in lanes: left, middle, right, and the hashes.

## Accessibility

- At landing a polite live region says the result line in words: "Pass complete, Caleb Williams to Kalif Raymond, 12 yards,
  first down."
- Colour never stands alone: every turnover and score has its word.
- Reduced motion lands every play settled (above).

## Left out, and why

- 22 players, formations and routes: the data doesn't have them.
- A 3D camera or perspective field: at 96 px it costs readability for little.
- Sound and haptics: not now; later as an opt-in.
- Playing older plays from the list: the next step, not this round.
- College football: its words name directions differently, so it gets these once its reader parses them.

## Open questions (about the flow)

- Does the score bar hold a touchdown until the ball crosses the line? Recommended yes, and the play list's row the same.
- On catch-up, settle on the newest play (recommended), or play a fast reel of the batch?

## First-view requirements (Perception-First Design, 2026-11-30)

- **R1, one mover.** During a play only the ball (and whoever carries it) moves. Labels appear when it stops, and the landing
  adds at most three new facts (the yards, the down, the result line). No yard counter ticks along a run.
- **R2, the settled frame tells it all.** The trace's shape says the kind of play, its colour says whose, its end says how far,
  and a score or turnover always leaves its word. Most people see only this frame.
- **R3, one grammar.** Solid = carried, dashed = thrown, a tall arc = kicked, the team's colour = whose, the other side's
  colour = a turnover. Yellow belongs only to the rule's own marks (the line to gain, the flag): a first down is the line
  moving and a white plate, and the uprights are white. Every result line reads who · what · yards.
- **R4, intensity follows consequence.** Three tiers: routine (about 1 s, quiet), big (20+ yards: longer, a caption), and
  turnover or score (a hit-pause, the colour flip or the end-zone flood, a caption that holds). Direction toward the other end
  zone reads as good for the offence from the motion alone.
- **R5, true to time and honest.** Facts land in order when the ball stops (yards, first down, down and distance, result line,
  then score); a lane drawn from "deep right" looks approximate; the last play is one tap from replay.

## Round 2: the broadcast field (2026-11-30)

The user, on round 1's flat diagram: "I want us to redesign the field view to be animated, highly detailed and beautiful." Round 1
kept today's look and added motion; round 2 replaces the field itself. The mock: `.impeccable/mocks/field-3d` (local), published
at the same link as round 1 (its version 2).

- **The world:** a night game from the broadcast's high sideline camera, in 3D (three.js; the app would take the npm package and
  load it only in the live view). Floodlit turf with mowing stripes and grain, the yard numbers and hashes as painted (the far
  ones upside down), end zones in the team's colour with its name, gold uprights, pylons, the stands and a ribbon board in the
  home colour beyond the far sideline.
- **The broadcast's lines:** the line of scrimmage blue and the line to gain yellow, glowing, as every network draws them.
- **People:** figures with helmets, stride and shadows; the home side in its colour, the visitors in white (the NFL's own rule,
  and the fastest way to tell the sides apart). The named players come from the play's words (the passer, the catcher, the
  runner, the tackler, the rusher, the kicker, the returner); the rest of the twenty-two stand in a standard formation and move
  with the play (the line meets at the snap, the pocket forms, linebackers flow, coverage runs down). This bends PFD's R1 and R5
  by the user's direction; a toggle in the mock shows just the play.
- **The camera** frames the snap, follows the ball (widening for kicks), shakes on a hit and settles on the next snap; slow
  motion on picks, fumbles, sacks and touchdowns.
- **Moments:** a throw is a stream of light in the air, a run is painted on the turf in the runner's colour, a kick tumbles; a
  touchdown floods the end zone with confetti and the crowd's flashes; a good kick lights the uprights with sparks; a flag is
  tossed in beside the pile and the walked-off yards light across the field.
- **Kept from round 1:** nothing is told before the ball gets there; the result line; the lower thirds; one name at a time.
- **Size:** a 116 px field under the 28 px line, about 150 px, under twice today's 80.
- **Open for the build:** a fallback where WebGL isn't there (today's flat strip), the performance budget on older phones,
  and the two questions from round 1 (the score bar waits for the landing; catching up settles on the newest play).

## Round 3: possession at a glance, a still camera, an obvious walk-off (2026-11-30)

The user, on round 2: "some of these animations don't read well. Especially at a quick glance who has possession. The
dramatic horizontal movement is weird. The penalty yards back indicator is ugly and truthfully not obvious." PFD's round-3
requirements: the frame holds still during a play; possession in two fixed, unoccluded places in the side's colour with
an arrow, flipping the instant it changes; the broadcast's own marks; a walk-off drawn from the old spot to the new.

- **The camera holds still.** Each play's extent (where it starts, where the ball goes, the line to gain) is framed before the
  snap and held: no following, no shake, no zoom. A long kick pulls the camera back instead of chasing the ball.
- **Possession, twice:** a tag in the side's colour at the foot of the line of scrimmage ("◀ HOU"), its arrow the way they're
  going, moving with the line; and a football under the side's mark in the score bar. Both flip, with a pop, the moment the
  ball changes hands (the pick, the recovery, the punt's catch).
- **The walk-off:** the old line of scrimmage stays as a dashed blue ghost; a yellow arrow grows on the turf from the old spot
  to the new, in the direction it was walked, labelled with the flagged side's tag and the yards ("HOU 4 YDS"); the flag lies
  beside the pile, where the linemen don't hide it.
- **The yards join the name** ("MONTGOMERY | +10", "CLOWNEY | −8"); the ball keeps a soft glow so the eye can find it.

## Round 4: top-down, the ball only (2026-11-30) — supersedes rounds 2 and 3

The user, on the 3D field: "This 3D looks terrible. Let's not stray too far from what other apps use. We can add some flair
ourselves. But this should mainly be a bird's eye top down view of the field. Just a representation of 'where the football
is' so no makeshift players. Penalties color the field yellow when it was lost. I'm fine with 'arched trajectories' for throws
and straight lines forward for rushing. But there should be a clear 'who has possession, which way is the ball currently
going'." The mock: `.impeccable/mocks/field-top` (local), version 4 of the same link.

- **Top down, as the sports apps draw it:** the field from above (team-colour end zones with their names, yard numbers,
  hashes), the ball, and nothing else on it. No players.
- **Throws** are arcs; **runs, the run after a catch and returns** are straight lines forward along the ball's own line, in
  the carrier's colour; kicks are tall dotted arcs.
- **Possession and direction:** a tag in the side's colour on top of the line of scrimmage ("◀ HOU"), its arrow the way
  they're going, flipping with a pop the moment the ball changes hands; and the score bar's football under that side.
- **Penalties:** the field between the old spot and the new turns yellow, labelled with the flagged side and the yards
  ("HOU 4 YDS"); the old line stays dashed.
- **Kept:** nothing told before the ball gets there; the result line; the lower thirds and the end-zone flood; 130 px.

## Round 5 and built (2026-12-02)

The user's last notes on round 4: a slightly larger ball and type, then the ball half as big again (1.5×, "woops maybe too
big" at 2×); a penalty's side marked in the score (a yellow flag on its mark, a yellow edge), the yards on the field one
yellow plate signed for the offence ("−4 YDS" when it was flagged, "+5 YDS" when the defence was), the side's tag gone from
the field (it read "HOU HOU" beside the possession tag); a kick turning end over end with backspin, seen from the side.
The yards sit beside the ball on the side it was going, the 1st down plate beside its line away from the ball.

Built as the mock: `src/new/sports/field-motion.js` is its engine (a play's words and spots into a timeline, read at any
moment, drawn in SVG and a few laid-over plates); live-strip.tsx's Field lays out the strip and hands it the plays you've
reached (the one you've just reached drawn as it happens, a jump or opening the view settled; tap the field to replay);
live-view.tsx's score bar takes the football, the flag and the held score from it. Checked at 390 on real plays:
`node scripts/dev-test/watch-live.js --games=football/nfl:<event> --match="PENALTY on|TOUCHDOWN" --replay=400,900,1400`.
