# Tonight · Impeccable only (2026-12-21)

A design pass on the show's Tonight tab with the `impeccable` skill alone (no Intent, no Perception-First Design, and no other
session's Tonight round read), so the user can compare it with the round that used all three skills and see whether those skills
are holding the design back.

## The brief (the user, 2026-12-21)

- "bold, informative, not tacky, but beautiful and modern"; three to four designs on Survivor in three stages: before an episode
  airs, mid-season after one, and the show complete; real data, pictures and art.
- Tonight is "more of a show overview and last-episode than a dumping ground for everything". The quick actions and actions due stay
  on Tonight. The game cards (the glances, the finished games' "YOU WON" cards) move to the Games tab, with no function or data lost:
  "the game cards should live in one spot".

## How Impeccable made it

1. **Context** (`impeccable context`): PRODUCT.md, DESIGN.md (Prime Time) and the game page's surface brief. Mode: Operate (a glance and
   a move on a phone, at night, with the TV the brightest thing in the room).
2. **Shape**: the brief above answered the discovery round (no question tool in the session loop, so the brief stood in for it).
3. **Concept**: Tonight is a whole surface inside an established world, so the world stays Prime Time and seven structures were ranked
   by resonance: the Broadcast Rundown, the Cast Board, the Season Spine, the Tribe Chart, the Couch Living Room, the Cover Story,
   the Night's Agenda. `impeccable concept-seed --scope surface --mode operate` (key 771336af) dealt 5, 2 and 6: the Couch Living Room
   (the roll's lead), the Cast Board and the Cover Story. The Rundown was added as Impeccable's own pick, for four.
4. **Challengers** (fused, then weighed on audience identification and product clarity): the gate board (competitive: its "a change
   stays lit until you've seen it" went to the tribe wall), the airport sign band (declined: its one-band-per-decision went to the
   rundown), the orienteering map (declined: "the course rides over the terrain" became the couch's faces riding the season track),
   the vertical video feed (declined: one item a screen hides the due move; its "one thing owns the viewport" went to the cover), the
   grid and variable-font specimens (declined: hierarchy by scale contrast alone went to the cover).
5. **Craft**: the craft floor, then code-led builds on the app's real components and reads.
6. **Critique**: two isolated assessments (a design review scoring Nielsen's ten, and the detector with browser evidence). The scores
   and the recommendation are in the story (linked from HANDOFF by the main session) and summed up below.

## The four directions

| | Structure | Signature | Before an episode | After one | The show complete |
|---|---|---|---|---|---|
| A · The couch | the couch first | the couch's faces riding the season's episode track, each episode's boot under its tick | the track, "Episode 6 tonight · in 11h", the strip, Watch along, the couch's words and GIFs on the last episode, what happened | the same, the couch's night first | the track full, the winner crowned, your games in one line |
| B · The tribe wall | the cast is the overview | everyone still in as a wall under their tribe, the last episode's news written on the faces; who left lit until the next | the strip, Watch along, the wall, voted out, best on the night | the wall after Ep 8 (merged), Devin lit | the final order: the winner large, the finalists, everyone by place |
| C · The cover | one picture owns the first view | the stage's one face at cover size: the show's art and the hour; who left; the winner | "Episode 6 · Tonight 8:00 PM · 11h 02m" over the art | Devin Way, voted out, as the cover | Sharonda Cox, Sole Survivor, as the cover |
| D · The rundown | the night's running order | a time rail with slanted time bands, reordered by the stage | Now, 8:00 PM Episode 6, Previously, the season | Last night first, then Now, Sunday, the season | the winner, your games, the finale, the season |

Every direction keeps the app's own strip (strip.tsx) for what's due, and none carries a game card. The Games tab (one build for all
four) adds Tonight's cards above Games as it is: the own-pace finish plates (pace-plate.tsx: "You won", See the final) and the last
episode's game board (night.tsx YourNight: each game's night, its lineup's points one tap open).

## The critique and the recommendation

The story: https://claude.ai/artifact/98yxD24CTVwNQFFizhD71u ("Tonight · Impeccable only", private).

Nielsen's ten, 0 to 4 each, error recovery n/a (no failure state drawn), so out of 36, from an isolated design review of every render
(before the fix batch): today's Tonight 23, A 24, B 23, C 23, D 23. The detector found nothing in the lab's code; the browser overlay
found the shared bounce easing (below) and tap targets under 44 px (fixed).

**Recommended: A, the couch.** The only direction that puts the couch first (principle 13's order: who and where, watch controls,
the last episode, its talk), keeps every Tonight function that isn't a game card, and serves someone behind best. Its faults were
craft and are fixed. Optional borrowings: C's stage cover (who left, then the winner) as the art behind A's track; B's final order
under the crowned winner at the end. The Games tab's next step: one card a game (its season card opening to its night; the finish
card as that card at the end), since each game now shows twice before an episode and three times at the end.

Fixed after the critique (one batch, one look): the winner no longer a red Out plate in the finale (A, D); A's next tile a lift, not a
white block, its end line naming who's behind, the recap door, trivia and bingo, the stat of the week and stats kept; C's couch line
and next airing; D's Now always first, one yellow, quiet time bands; B's and C's gone grids wrap; every tap target 44 px and named.

## Noticed, left alone (for the main session)

- A bounce easing, `cubic-bezier(.34, 1.45, .64, 1)`, in the shared `src/app/(new)/new.css` (the dock, the stamp, a line: lines
  327, 360, 455, 656, 660) against DESIGN.md's Motion ("no bounce"; the house ease-out is `cubic-bezier(.16,1,.3,1)`). Today's app.
- Today's Tonight shows the season's winner as a red Out plate in the finale's Last time (the episodes read lists her among the
  finale's outs, place 1). Red Is For Leaving says she's crowned, not out.

## Running it

```
node scripts/dev-test/tonight-lab-world.js up --stage=pre|after|complete      # the zt_nd couch at that stage
npx next dev -p 3032
BASE=http://localhost:3032 node scripts/dev-test/tonight-lab-shots.js --stage=pre --views=today,games-today,lab-A,lab-B,lab-C,lab-D,games-A
# by hand: /show/<seasonId>/tonight-lab?d=A|B|C|D[&tab=games][&stage=pre|after|complete], signed in as zt_nd_alex
node scripts/dev-test/tonight-lab-world.js down
```

The lab is `src/new/dev/tonight-lab/` behind `src/app/(new)/(in)/show/[seasonId]/tonight-lab/page.tsx`, which answers only in
development on localhost. No production screen changed. The shots carry real show pictures and stay in `.ui-atlas/` (ignored).

## What's not real yet

- The episode write-ups: the zt season has none, so no direction shows "In this episode"; each would carry it under what happened.
- Pre-watch is "tonight" only while it's before 8 PM Eastern on the day the world is brought up.
- The chat lines in A are the fixture's (timed to Episode 5's airing), so they read the same after Episode 8 and at the finale.
- Tonight's other plates (the reminder ask, Fill it in, Seen it?, catch-up strips, the final-stretch starters, stats) aren't drawn
  in the lab: each direction has a home for them under its first view, still to be placed.
