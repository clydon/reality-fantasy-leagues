# Tonight · in motion (2026-12-21)

A third option for Tonight, as a proof of concept: the Impeccable-only pass's lab (docs/design-round/tonight-impeccable/) given motion
with two skills, the `impeccable` skill and LottieFiles' **motion-design** skill (MIT, guidance only, installed project-locally at
`.claude/skills/motion-design/` and kept out of git). No Intent or Perception-First Design, and the full-method Tonight round's notes
weren't read. The user saw a chart of trending agent skills and asked whether one was worth trying on the Tonight redesign; the main
session picked this one. Built on the app's own `motion` package (`m` under the root's LazyMotion); no new library; no MCP, no outside
call. No production screen changes.

The story: https://claude.ai/artifact/RUTZCaQuhq6fo5phDisyYw ("Tonight · in motion", private).

## The two directions, and why

- **A, the couch** (the Impeccable pass's pick): its signature is a diagram of state (each person's face standing on the episode
  they're up to), so motion can *explain* it: a face appearing at its old mark and riding to its new one says "Jordan caught up"
  better than any line. Motion here is functional.
- **C, the cover**: one picture owns the first view, so it has the one subject big enough for a moment (the motion-design skill's
  floor: over 40 px to move, over 100 px for detail). Who left and the winner are the episode's news, and a cover is where news lands.
- Not B (the tribe wall: dozens of faces, past the skill's 20 animated elements and its 1/3 density rule) and not D (the rundown: a
  list, where motion would be the generic stagger Impeccable refuses).

## The motion (src/new/dev/tonight-lab/motion.tsx)

**Personality: a broadcast package.** The skill's Energetic archetype (bold, an event, "snap from edge") held to the house's no bounce
(DESIGN.md, Motion): graphics wipe in on the forward lean, decelerate hard and land dead still. The skill's three constants:
- the signature curve: the house ease-out `cubic-bezier(.16,1,.3,1)` (the skill's ease-out-expo family), and a smooth in-out only for
  colour changing on screen;
- three durations (mobile, 0.8x applied): 160, 280, 480 ms, the news beat 600, the ambient settle 800;
- one entrance: a line rising out of its own baseline (a mask at the line's box, so type travels only its own height).

**When it plays.** Only when Tonight has news for you since you last looked: your own mark or the stage moved (a per-viewer note on
the device; `?replay=1` plays it as if you'd last looked an episode ago, `?look=settled` paints it settled). When only the couch moved,
only the faces that moved ride. Every other open paints settled, as DESIGN.md's "nothing plays on first paint" asks of an ordinary
paint. Under reduced motion nothing moves: a short fade and the end states.

**The moments.**
| Moment | Intent (emotion) | What moves |
|---|---|---|
| First paint | anticipation, then confidence | the art settles (scale 1.06 to 1, the ambient layer); the title rises out of its baseline |
| The answer line | "you moved" | "You've watched Episode 8": its number rolls up from your last look's (7 to 8); read as the final number by a screen reader |
| The couch's progress (A) | journey, rightward | the season's ticks wave in left to right (30 ms apart, under 0.5 s at 13 or 30 episodes); each face appears at its old mark and rides to its new one, yours last; at most three episodes' ride (the 1/3 rule) |
| The couch (C) | company | the faces slide in beside the answer, 40 ms apart |
| The due strip | mild urgency, once | drops its last 10 px into place, visible and tappable from the first frame |
| The episode's news: one left (C) | weight (departure) | the photo settles, the red Out tag snaps in from the left, the name rises line by line, then the colour drains (in-out, 600 ms) |
| Two left (C) | weight, twice | the faces arrive one after the other, first names rise, the colour drains from both |
| Who left (A) | weight, small | the just-watched episode's tile (both faces for a double boot) drains to grey and its red foot draws |
| Nobody left | calm | the headline arrives over the art, no red, no drain; A draws the episode's quiet dash |
| The winner | joy, upward | the photo blooms from grey into colour, the name rises, the green Sole Survivor tag snaps in last (no confetti) |
| The recap pager's swipe | depth, following the finger | each card's place on the rail is its own scroll-driven view timeline: the card you're on is whole, the one leaving steps back (opacity .5, scale .95, its outer edge held); off the main thread |
| Where you are in the pager | feedback | the marker under the episode numbers glides to the new one |
| The highlights | a list arriving as a list | the first time you come to rest on an episode, its winners, moments and most points cascade in (under 0.2 s) |
| Countdown (C, before) | a change, never a loop | the minutes roll over as they pass |

Never: a loop, a bounce, confetti, motion on yellow for decoration, anything past your mark (the roll stops at your own number; friends
ahead are only faces), or a control waiting on motion (everything is in place and live from the first frame).

## The checks

- **The motion-design skill's quality checklist** (reference/quality-checklist.md), after the fix batch: the story has the table.
  Failing or partial, honestly: A's departure tile (25 px) and faces (22 px) are under the skill's 40 px floor for motion; A animates
  about 30 elements on a news look (staggered), past the skill's 20; A's faces ride together (the 1/3 density rule within that group);
  the pager rail's height transition (from the Impeccable pass) is the one layout property animating; no counter-motion in A; 60 fps
  not measured on a real phone (headless Chromium only). The 800 ms ambient settle is past DESIGN.md's 600 ms cap, on purpose (the
  skill's ambient layer runs 2 s and more; this is its shortest form).
- **What moved, measured**: `scripts/dev-test/tonight-motion-film.js` records every inline style change and every WAAPI/CSS animation
  while a clip plays: transform and opacity only, plus that inherited height.
- **Impeccable critique** (two isolated assessments, on the settled stills, before the fix batch; error recovery n/a, so out of 36):
  A 26, C 23 (the Impeccable-only pass's v2 on the same directions without motion: A 25, C 22). The detector found nothing in the lab;
  in the browser only the app's own tab-bar bounce easing and a stats label's leading (app components, below). Nothing blocked a tap.
- **The fix batch** (one, then one look): play the package only when your mark or the stage moved (the couch alone rides its faces);
  the timing inside 600 ms but the ambient; A's news lands with the faces, not after the strip, and the finale doesn't drain beside the
  winner's bloom; the strip never invisible; the page never held blank for the decision; reduced motion shows the drained end state
  without the engine; a double boot is both faces in A's tile; a tile says who left to a screen reader; C's answer is the door to Where
  you are on every cover, the next episode its own line; a double boot's cover leads with first names; a pager card's cascade waits
  until the rail comes to rest on it.

## The verdict

The motion-design skill is a good vocabulary and checklist; the product decisions came from the product's rules and Impeccable's
critique. In the story's words.

- **What it added that Impeccable alone didn't:** a decision per moment from an emotion (a departure is weight: a slow in-out drain;
  a winner is joy: colour arriving, upward; nobody leaving is calm), where Impeccable's animate reference asks for "one focal moment"
  and stops; the three layers (primary, secondary, ambient), which is why the art settles and the tags and rules arrive as a second
  layer; numeric budgets (stagger under 0.5 s, nothing past a third of the screen in one move, under 20 elements) that capped the ride
  at three episodes and scaled the wave to 30; the four-act order (setup, action, reaction, resolution) that ordered the beats; and an
  auditable checklist. Impeccable alone, with DESIGN.md's "nothing plays on first paint", would most likely have drawn almost no first
  paint at all.
- **What it got wrong for this product, caught by Impeccable or the house rules:** its Energetic archetype wants 15 to 30% overshoot
  (the house: no bounce); its dramatic reveal (0.6 to 1.2 s) and ambient (2 s and up) ran past DESIGN.md's 600 ms (the critique caught
  it); it says nothing of how often a moment plays (the first build replayed on every couch move), of a control being invisible while
  it fades in, or of spoilers. Those came from Impeccable's critique and the project's rules.
- **Where it shows:** C's drain and bloom at cover size are the best moments; A's ride explains the couch; A's departure tile is too
  small for the weight it carries. Were this carried forward, the recommendation stays A with C's cover for the news (the Impeccable
  pass's), and the motion makes that stronger: the departure and the winner belong at cover size, the ride on the couch's track.

## Running it

```
node scripts/dev-test/tonight-lab-world.js up --stage=pre|after|complete|below-deck
GYS_CLOCK_FILE=.ui-atlas/ti/clock.json NODE_OPTIONS="--require <abs path>/scripts/dev-test/fake-clock.cjs" node node_modules/next/dist/bin/next dev -p 3031
BASE=http://localhost:3031 node scripts/dev-test/tonight-motion-film.js --stage=after --views=A,C --reduce=C
# by hand: /show/<seasonId>/tonight-lab?d=A|C&replay=1 (the news look), &look=settled, signed in as zt_nd_alex
node scripts/dev-test/tonight-lab-world.js down
```

The clips carry real show pictures and stay in `.ui-atlas/` (ignored). On Windows, `npx next dev` under Git Bash can fail with "Could
not determine Node.js install directory"; run `node node_modules/next/dist/bin/next dev` and give NODE_OPTIONS a `C:/` path.

## Noticed, left alone (for the main session)

- The app's tab bar icons (`src/new/ui/show-bar.tsx:208`) and `src/app/(new)/new.css` (lines 327, 360, 455, 656, 660) use the bounce
  curve `cubic-bezier(.34,1.45,.64,1)` against DESIGN.md's no bounce (the Impeccable pass noted it too).
- The Stats card's label (`src/new/show/stats.tsx:135`) has `line-clamp-2 block`: `block` undoes the clamp, so a long stat name runs
  to three lines and the two-column grid's rows start at different heights.
- Below Deck's art (a TMDB URL) fails the show colour's CORS read in the browser (`useShowColour`): the art shows, the colour falls back.
- C's Below Deck cover leads with the episode's headline and the first recap card repeats it; the card could lead with the title.
- At the finale, C's winner carries her tribe's colour under the photo, an orange-red close to Out's red.
- Were the motion chosen, DESIGN.md's Motion gains a named exception: the news look (first paint plays only when your mark or the stage
  moved), and the ambient settle's 800 ms.
