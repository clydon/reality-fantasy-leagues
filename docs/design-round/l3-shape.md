# Lane 3: Impeccable (shape), 2026-12-20

The build spec for lane 3, part 1 (W3 Outlast), inside Prime Time (DESIGN.md), Operate mode, phone first at 390 by 844, from
[l3-intent.md](l3-intent.md) and [l3-pfd.md](l3-pfd.md). Assumptions are marked (A1 to A6): the session loop has no one to ask; each
is the user's to overturn on lane 3's story.

## The brief

- **Job:** an Outlast player, who decided everything at the draft, sees whose faces are still in, where that leaves them, who
  drafted best, and makes the finale's one call. In words a grandma reads; every pick and number one tap down.
- **The focal moment:** Standings opening on the race (yours the white line), the rows saying "2 still in · +2 each time someone
  goes home", and, under them, the board the draft left: four columns of faces, lit or grey, with "Riley drafted best".
- **Scope (part 1):** Outlast's Standings (the race, the rows' words, the grid, the board), Scores' episode (its words and its
  split), the plate's and My team's rule words, the watch along's row for an Outlast, the finale's "Who wins?" on W3 (the world),
  the merge tag on Scores. Untouched: the header, the tab strip, the draft room itself, the lifecycle cards' layout (lane 1).
- **Anti-goals:** no red but for leaving; no white block; no "pts", "boot" or "vote they outlast"; no fifth tab; no new type voice
  (the three voices: display italic caps for names and big numbers, sans for prose, tracked label caps for kickers).

## A. The draft board kept (draft-board F)

- **Where:** Standings, after the season grid, for any game drafted by a snake or a draw with a pick log (`draftLog`), once the
  draft is done; under Final at the end and when archived (StandingsTab `atEnd` renders it too). While the draft is on, the Board
  tab stays as it is.
- **Head:** `type-label` kicker "The draft board", then one sans line, 15 px semibold: "Riley drafted best · 18 points from their
  picks" (the column with the most; a tie "Riley and Sam drafted best · 18 points each"; nobody scored yet: "Who drafted best shows
  after the first results"). A1: the points a pick earned are the castaway's points in this game (the cast's `points`), whoever held
  them since: "how each pick has done", not what it gave its drafter.
- **Grid:** a 28 px gutter (round labels "1st", "2nd", "3rd" in `type-label`, muted), then one column a seat in draft order, each
  under its owner's `PersonTile` 28 and first name ("You" for yours); your column on the `chosen` lift (bg-foreground/[0.06], the
  white rule on top), A2. Each cell 44 px face (rounded 8), first name 11.5 px, then "6 points" muted 11 px; gone home: the face 40%
  greyscale and "Out Ep 5"; dropped or traded: "Dropped Ep 1" (A3: the cell stays, the drafter's choice still shown); a keeper adds
  "Kept"; an auction adds "$12" (part 2). Column foot: the seat's sum, `type-num` 17 px, "points" under it at 10.5 px.
- **The best pick:** the single cell with the most points, ties to the later pick ("a steal"), named under its face "Best pick"
  in the `text-good` label colour (A4), no ring.
- **More than five seats:** the columns scroll sideways inside the panel with the sixth peeking 24 px and the panel's right edge
  fading (swipe-when-visible). Cells are buttons opening the castaway sheet (the episode null: their season).
- **No log** (a draft from before it): each seat's picks in a column with no round labels and one muted line "Picks shown in no
  particular order". A dealt draw: the kicker "Dealt at random".

## B. Outlast's points, one sentence, one number

- **The rule** (Rules' line in games.ts and Standings' foot): "Each castaway earns a point every time someone goes home before
  them, so the more of yours still in, the faster you climb." Reverse: "Each castaway earns more the earlier they go home."
- **The short form** (Standings' rows, My team's head, the watch along's door): "2 still in · +2 each time someone goes home"
  (reverse "2 still in · 2 fewer each time someone goes home"); the final's "1 still in: +1 a boot" becomes the same form.
- **Scores' episode line:** "Carter went home · 14th / Off your team. Everyone still in earned a point." stays (it's true per
  castaway). Each row whose number holds more than its still-in points gets a quiet second line under the faces: "+2 still in · +4
  side bets" (A5: only when the game has side bets and the rest is exactly them; otherwise no split, never a guess).
- **The season grid's Outlast square is the episode's points** (the engine's step, the number Scores and the race show), the red
  dot kept for "one of theirs went home"; the count still in moves out (it's on the row). So each row sums to its total.

## C. The race on Outlast's Standings

`RaceChart` at the top of OutlastStandings while the season runs (as the Ladder's: 2+ episodes, not once it's over), caption
"Points after each episode", the rows' swatches beside each total (RaceSwatch), a row tapped lights its line. The episode's "went
home" faces follow it.

## D. The watch along's row for an Outlast (team-roster C)

The faces are the team you hold and the ones who went home while yours: a castaway traded or dropped isn't there, so the count is
"2 of 3 still in" on every view. Under each face: "Still in" or "Out Ep 5" (never the season total as "+6"); a live "+1" only when
someone goes home on your clock and yours earned it (the live read already says it where it has it; no new read).

## E. The finale's "Who wins?" (season-calls), the world first

game-types-world.js gives W3 the real Couch Cup's question (`{ id: 'winner', ask: 'Who wins?', answer: 'person', points: 3, settle:
{ by: 'results', take: 'winner' }, asked: 'once', closes: 'finale', pick: 1, from: 'cast', opens: { last: 1 } }`, set with
S.setGame), so the final state shows the call due everywhere it's built, and the end shows it settled. Lane 1's composer already puts
a due move before the lifecycle card; this part looks at every view in the final and end states and fixes what doesn't say it
(A6: "Who wins? · locks Wed 8:00 PM" as the move; "Your winner: Jenna · still in" once set; "You called it · +3" or "Sharonda won ·
you called Jenna" after).

## F. The merge tag (events)

On Scores' episode head, beside "Final": a quiet `type-label` tag "Merge" (bg-secondary, the tag style of "Double points") on the
first episode played after the merge (`postMerge` turns true), and over its column in the season grid a 2 px rule in `--edge`
with "Merge" under the column's head. Nothing on glance views.

## States

Before the draft and while it's on: unchanged (lane 1). Mid-season: A to D, F. The final: E's due call over the finale card. The end:
the board under Final, E's settled call on the end card. Archived: the same, read-only. A watcher (casey): the board and the race,
nobody white; no call. Behind (sam): the board's points and the race as far as sam has seen (the GameView is their copy).

## Assumptions

A1 a pick's points are the castaway's in this game; A2 your column lifted; A3 a dropped pick keeps its cell; A4 "Best pick" in the
good colour; A5 the split only for side bets; A6 the call's words.
