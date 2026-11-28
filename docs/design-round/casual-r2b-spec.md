# Round 2b, the live view: a fresh pass

Round 2's live view grew to fourteen things in the first view (the user, 2026-11-27: "getting cluttered"). This pass keeps every
requirement and finds each one fewer pixels. The Tonight button, the start sheet and the sync sheet stay as Round 2 drew them.

## What it must still do

| Requirement | Where it came from |
| --- | --- |
| Your place in your game, at a glance, moving as results land | Round 2 brief |
| Every number moves only from a result you can see uncovered and settled | Round 2 check (the spoiler leak) |
| Friends' results arrive covered, a fake blur naming nothing; tap to reveal; Reveal all | The user, 2026-11-27 |
| Score a moment in one tap after choosing it; the likely next moment first; tribes only before the merge, only the tribe at Tribal | Round 2; the rulebook |
| Undo your own; Not right and Hide on a friend's | Round 2 |
| Which is right?, two equal answers, the last confirmed counts | The user, 2026-11-27 |
| Draft until research, by noon tomorrow | PLAN-casual-first.md Part B |
| Your other games tonight, in view | Round 2 check |
| Results at their moment on the episode's bar | Round 2 |
| The clock: live (the airing's), your own (tap it to fix), catching up (final results) | Round 2's ways in; Setting your place |
| Pause with the TV | Setting your place |
| Reactions and Bingo (today's watch-along content) | Today's app |
| Motion that carries the data; one moving thing at rest; dopamine on a climb, never a drop | Craft B; the user |

## What goes

| Was | Now |
| --- | --- |
| Four tabs (Live, Picks, Reactions, Bingo) | None. Picks is a tap on your game; Reactions is a button beside Score it; a Bingo game is a game card like the others |
| The 5-row standings table | A race strip: everyone's face on one line, placed by their points; you ringed. The table is a tap away |
| Score it's four permanent buttons (a quarter of the screen) | One button at the thumb naming the likely next moment; the sheet it opens switches moment |
| "What's happened" heading, "1 so far", footer "From the couch · research confirms by noon tomorrow" | The Draft tag carries it (tap: "the couch's results; research confirms by noon") |
| The other games' line | Game cards you swipe, the next one peeking; dots |
| The Synced banner | A toast over the bar that folds into the clock |
| The clock's label line ("your clock · synced at 21:30") | One word under the episode: Live, Your clock or Catching up |

## The first view, in order

1. **Your place** in the first game: the big ordinal, ▲ when you climb, your points.
2. **The race strip** under it: who's ahead and by how much, without reading a table.
3. **Tonight's results**, newest first, at most three, older folded ("2 earlier").
4. **Score it** at the thumb, naming the next moment ("Score Immunity").

The episode bar and the clock sit above as the frame, quiet.

## First view (PFD)

- R1 (load): at most five things to take in: the clock and bar, your place, the race, three results, one button.
- R2 (first impression): one hero (your place) per screen; nothing else above 20 px type.
- R3 (fluency): one card shape for every game; one line shape for every result; covers the same blur every time.
- R4 (trust): Draft says it once, on the card; the race moves only with what you can see.
- R5 (decision): one primary action, Score it, naming what's next; everything else is a tap on the thing itself.

Motion: at rest only the clock ticks. On a result: its line drops in (320 ms), its pin pops on the bar, the race faces slide to
their new points (600 ms), the ordinal rolls, ▲ pops; a chyron crosses the card for a beat, only on a climb.
