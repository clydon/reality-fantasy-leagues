# The picture in every game's card (Play, slice 1): the shape

impeccable shape, on [play-shape.md](play-shape.md) (the Intent and first-view work) and [l7-p16-card-shape.md](l7-p16-card-shape.md) (the card
it goes in). Operate mode, inside Prime Time (DESIGN.md). Code: `src/lib/game/card-picture.ts` (what's drawn, pure), `src/new/show/card-picture.tsx`
(drawing it), `board.tsx` (where). Checks: `tests/card-picture.test.js`, `scripts/dev-test/card-picture-shots.js`.

- **Job.** In three seconds, without reading a rule: what this game does to people, and what it did to you this week.
- **One part everywhere.** The card, Play and the wall draw the same component; nothing is drawn for a promotion alone.
- **Chosen by the game's facts, never its name:** a cut, a market's worth, picks who stay, a team nobody chooses from, lives together, a sport's
  categories; else the race. A game mixed from two kinds gets its picture without anyone drawing it.

## Which picture

| Picture | When | What it shows |
|---|---|---|
| **cut** | the game sends the lowest out | a column each, as tall as their points **towards the next cut** (the engine's own count: since the last one where cuts come every so many episodes, else the total); the blade at the lowest; whoever goes falls under it and says Out |
| **worth** | ranked by worth | everyone's line, and whom you hold at today's price |
| **picks** | a pick that has to stay | a photo an episode; one that went home falls, struck in red; one a mulligan forgave is grey and stands; with two a night, the one it turned on; lives, or the best run |
| **team** | drafted once, nobody chooses who plays | everyone's people; whoever left greys where they stand, this week's with the red foot |
| **lives** | the couch together | the lives, and whom most of you said each night |
| **cats** | a sport by categories | a pull between two people, a stat a row |
| **race** | everything else | the season graph itself (`race-chart.tsx`): points, a bank, wins, or episodes won; a race to a number has its finish |

None before a point, for a game in stages, alone with only a race, or over (the reveal's end slide and the Final tab have that).

## Where, and how much

Judged on a couch with two games and one with twenty-three.

- **Closed, four or more season games: the low picture,** one band where the row of faces was: the cut (122 px), your own picks, whom you hold
  with prices, the lives. The list holds its height: the cut grows its card by about 70 px, the picks by about 60, the others by next to nothing.
- **Closed, three or fewer: the whole picture,** with up to four people in it (more is a list, for the opened card). Two games now fill the
  first view with what's happening in them. A kept team keeps your own people by name, and everyone else's stand under them.
- **A race is never on the closed card.** It says what "54.5 points · 6 ahead of Jordan" says, and pushed the second game off the first view. It leads
  the opened one.
- **Opened, nothing twice:** only what the card above doesn't say (everyone else's picks, a market's lines, the race). A cut, a kept team and the couch's
  lives have nothing more: the standings' rows say it.
- **Someone watching** gets the same, nobody ringed.

## The step after a reveal

The first time it's half in view after new results, a picture stands as it was last week for 420 ms, then this week's happens: a pick lands or falls, a
line draws its last leg, a cut's columns move and 560 ms later the blade drops. Once a game an episode on each phone (`night-once.ts`, key
`pic:<game>`). On the opened card a tap ends it; on the closed one a tap opens the game, as always. Reduced motion shows the end. Only transform
and opacity move (the graph's own line draws as it always has).

- **The key is the season graph's:** you in the ink, everyone else quiet; red is somebody going, or a pick that did, never a loss of points or a price that fell.
- **People are square tiles with their names;** the lab's round faces and glow are gone (DESIGN.md: a couch face is a square, a glow is decoration).
- **Rows are best first,** you among them. Past twelve on a cut, whoever went first is left out; past six rows of picks or teams, you and the best five; past
  thirteen episodes, the latest thirteen picks.
- **Assumption (unconfirmed):** three is where a list stops being "a few".

## The check (one cold read, one batch)

Taken: numbers over a cut's columns on the low picture too; the finish on a race; a price that falls is quiet; "Who you said goes home" over the couch's
nights; the struck photo is the pick that went home, and a life bought back is still a wrong pick; "best run 5" beside "7 right"; rows by place; nobody's team or money
said twice on one card.

Left for part (b): a lineup's, a best ball's and a race's closed cards are the same row of faces, which says no rule. Left with the redesign lane: "3 points
from safe" beside three level columns (PLAN-play.md, "Found on the way": the columns are the engine's, the words aren't).
