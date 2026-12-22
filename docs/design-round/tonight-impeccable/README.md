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

## Version 2: the real season, and what Tonight is for (2026-12-21, the re-shoot)

The main session read the first story and kept the four directions, but not the data: the season under the frames was the fixture's
(an alphabetical boot order, three made-up tribes, Sunday airings), and the user knows Survivor 51 ("Devin, Eric, and Sheronda are
never 'out'. They were final 3. Sheronda won."). Then the user added what Tonight is for (9:30 AM): "Remember we have text recaps,
one or more or none can be eliminated (reality shows like Below Deck). And a big usage of tonight is to determine what episode you've
watched/what's next, where other people are at, recap of the last episode, maybe swipe between recaps you already seen, highlight
moments/stats, etc".

**The data, as it happened.** The zt couch now plays Survivor 51 from the show's own research (`scripts/dev-test/real-season.js`,
reading only the show's tables from a local copy that holds the whole season, `restore_finale`): the 21 real castaways as billed, Toka
and Savu, the merge in Ep 7, every accepted elimination in order (Rob quit and Patt blindsided in Ep 3, Alexis then Linnea in Ep 5,
Kristin and Kilby on one vote in Ep 8, Lewis's coin flip in Ep 9, Thien An 6th in Ep 12), 354 accepted events, the write-ups and
headlines, and Wednesdays at 8 from 23 September. What the research hasn't got yet comes from a fill file kept out of the repo
(`.ui-atlas/ti/s51-fill.json`): the 13 titles (TVMaze's listing, the app's own listing source); the finale's exits (Mike voted out
3-1, Jelly 4th by fire, Devin and Eric the finalists, Sharonda the unanimous winner: CBS/Paramount+, TVLine and AOL recaps; Eric 2nd
and Devin 3rd as the brief has them, since no vote split them); and the couch's chat lines, each only reacting to what the research says
happened. The frames run on each stage's real moment: the dev server's clock and the browser's are moved there
(`scripts/dev-test/fake-clock.cjs`), so "Episode 4 tonight" is Wednesday 14 October and every date on a screen is the real one.

| Stage | The moment | What alex has seen |
|---|---|---|
| Before an episode | Wed 14 Oct 2026, 4:58 PM: Ep 4 tonight at 8 | Ep 3 (Rob quit, Patt blindsided 6-5); 17 left, Toka 9, Savu 8 |
| Mid-season, after one | Thu 12 Nov, 7:30 PM | Ep 8, "Load the Ark, Two by Two" (Kristin and Kilby voted out together); 10 left, merged |
| The show complete | Sun 20 Dec, 7:30 PM | the finale (Wed 16 Dec): Sharonda won |
| Nobody leaves (Below Deck 13) | Tue 10 Nov, 7:30 PM | Ep 5, "Knot So Innocent": no one left (the research says so); Ep 6 Monday |
| Someone who only watches | the mid-season moment, as casey | casey is on the couch, in no game, at the others' mark |

**What each direction gained** (Impeccable shape, then craft; the brief stood in for the discovery round, no one to ask in the loop):

- **The first answer.** Each says "You've watched Episode N" and what's next and when before anything else, in its own voice (A over
  the art above the couch's track, B and D in the header, C on the cover), then where the couch is.
- **The last episode as a recap pager** (`recap-pager.tsx`, one part all four place): a card an episode, oldest to newest, opening on
  your last with the one before peeking 24 px at the left, arrows and the episode numbers under it; only episodes you've seen. A card
  leads with its headline (else its title), then the write-up (five lines, Read it all), who left (nobody, one, several; a finalist
  and the winner never read as out), the episode's winners, its moments from the season's stats (the rarest first: "Received praise
  from a charter guest: Moe"), and the night's most points where someone plays. Names are whole: "and 4 more", never cut.
- **Nobody leaving.** B's wall says "The crew members" with no group rule; D's season says "Nobody's gone" and skips "to go" when a
  season's length isn't listed; C's cover is chosen by how many left: one face, two side by side (Kristin and Kilby), or the episode
  itself, its headline over the show's art (Below Deck).
- **A watcher.** The cast comes from the season's stats when no game carries one; D starts on the episodes when nothing is ever due.
- **The two copy fixes.** A's finale line is one thing or the other; the games' line wraps, every game whole ("1st in Couch Cup").

**The critique on the real season** (Impeccable critique, two isolated assessments, on every v2 frame; out of 36, error recovery n/a):
today's Tonight 21 (was 23), A 25 (24), B 24 (23), C 22 (23), D 22 (23). The review picked A too: the only direction that answers
all three (what you've watched, what's next, where the couch is) in the first view and keeps the talk and the stats. The detector found
nothing in the lab's code; in the browser, the shared bounce easing again and a two-line `type-label` at its documented 1.2 leading.
One batch after it, one look: "You've watched Episode N ›" is the door to Where you are in all four (as today's mark is); B and D say
where the couch is right under it; the pager takes the height of the card you're on; three moments a card; A's track marks a seen
episode nobody left in. Left: the finale has no write-up yet (a data gap, not written up from the results); the track needs another form
at 20 to 30 episodes; the Games tab's one card a game.

**Recommended, again: A, the couch,** with C's cover when nobody leaves (the episode's headline over the art) and B's final order at the end.

## Running it

```
node scripts/dev-test/tonight-lab-world.js up --stage=pre|after|complete|below-deck   # the zt_nd couch on the real season, the clock set
GYS_CLOCK_FILE=.ui-atlas/ti/clock.json NODE_OPTIONS="--require $PWD/scripts/dev-test/fake-clock.cjs" npx next dev -p 3032
BASE=http://localhost:3032 node scripts/dev-test/tonight-lab-shots.js --stage=pre --views=today,games-today,lab-A,lab-B,lab-C,lab-D,games-A
BASE=http://localhost:3032 node scripts/dev-test/tonight-lab-shots.js --stage=after --who=casey --out=.ui-atlas/ti/shots-casey --views=lab-A,lab-B
# by hand: /show/<seasonId>/tonight-lab?d=A|B|C|D[&tab=games][&stage=pre|after|complete], signed in as zt_nd_alex
node scripts/dev-test/tonight-lab-world.js down
```

The lab is `src/new/dev/tonight-lab/` behind `src/app/(new)/(in)/show/[seasonId]/tonight-lab/page.tsx`, which answers only in
development on localhost. No production screen changed. The shots carry real show pictures and stay in `.ui-atlas/` (ignored).

## What's not real yet

- Tonight's other plates (the reminder ask, Fill it in, Seen it?, catch-up strips, the final-stretch starters) aren't drawn in the lab:
  each direction has a home for them under its first view, still to be placed.
- The finale has no write-up in the research yet, so its card says "No write-up for this one yet" (the facts on it are the fill's).
- The swap into three tribes in Ep 4 isn't in the research's cast (only the starting tribes are), so no frame shows a swapped tribe:
  the before stage is the night of Ep 4, and the others are after the merge. The merged tribe is "Merged Tribe" (no name in the research).

## Noticed in the research, left alone (for the main session)

- Survivor 51's Ep 12 write-up and headline say nobody went home ("Mike Won Immunity, No One Was Voted Out"); the accepted result and
  the listings say Thien An was voted out 4-2. The frames drop that write-up rather than show it.
- Ep 1's headline says "Aaliyah Fell 2-1"; the research's votes and another run's write-up say 6-2. The headline is left off.
- The local app database has Survivor 51 only through Ep 9's headlines and Ep 5's results; the whole season is in `restore_finale`.
- Below Deck 13 has no episode count, so the app can't say how many are left.
- Today's Tonight at the finale puts Devin, Eric and Sharonda under red OUT plates (the user: "never 'out'"); on Below Deck it says "You
  finished it" while Episode 6 is still to come; a finished Rivals card reads "You won · By -2.5 points".
- On a shared vote (Kristin and Kilby, Ep 8) a player's read and a watcher's read order the two places differently.
- An episode you've seen carries no title in the episodes read (only an aired, unrevealed row does); the lab's page reads titles
  itself, up to your mark.
