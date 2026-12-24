# The picture in every game's card (Play, slice 1): the shape

impeccable shape, on [play-shape.md](play-shape.md) (the Intent and first-view work) and [l7-p16-card-shape.md](l7-p16-card-shape.md) (the card
it goes in). Operate mode, inside Prime Time (DESIGN.md). Code: `src/lib/game/card-picture.ts` (what's drawn, pure), `src/new/show/card-picture.tsx`
(drawing it), `board.tsx` (where). Checks: `tests/card-picture.test.js`, `scripts/dev-test/card-picture-shots.js` (gone with the tab's cards, 2026-12-24).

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
| **lineup** | a team you choose from, a best ball, or a few picks a night | who played and who sat last episode, what each made; whoever has gone; ×2 on a captain; under a cap or an auction, the price on the photo's corner |
| **match** | head to head | the last match, both sides' people and scores; everyone's W, L and T by episode; the playoffs once they're seeded |
| **won** | ranked by episodes won | whose each episode was |
| **track** | first to a number | everyone on the way to one line |
| **asked** | questions | right or wrong an episode: whom they said (a tick or a cross), or how many they got, or its points; the bot's row; a pot growing until someone takes it |
| **bank** | bets | what each episode's bets did to it, and what was on them |
| **cards** | bingo | a small card an episode, its lines in green |
| **calls** | a season call, locked and open | whom each of you named, still in or gone home |
| **race** | what most of those open to | the season graph itself (`race-chart.tsx`): points, a bank, wins, or episodes won; a race to a number has its finish |

A game with two of these gets both where there's room (a race's track, then its lineup), and a rule laid over any kind is a line under its picture:
what bounties have moved, and that somebody holds a secret role, never who before the game says.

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

Left with the redesign lane: "3 points
from safe" beside three level columns (PLAN-play.md, "Found on the way": the columns are the engine's, the words aren't).

## Part (b): the kinds that shared the race

- **What counted is bright, what didn't is quiet;** a tick is only ever a right answer. Green is a gain, never a place. Grey is somebody who has gone
  home, so a wrong guess is dimmed and crossed, never greyed. In a reversed draft gone is good, so those keep their colour.
- **One small line over the picture says what it is** ("Played Ep 8", "Who won each episode", the question itself): the first cold read of the
  frames without their names was lost on the ones that had none.
- **Low** (four or more games): yours alone, one band of 45 to 110 px. A lineup's card is about 30 px taller than its row of faces was, a race's about
  50. **Whole** (three or fewer): everyone, up to four. "Your bench had 4 more points in it" is only said where anyone on it could have played
  (no captain, no slots).
- **Opened:** everyone else's (answers, cards, runs of matches), or the season's lines; a priced team, what each cost against what they've made you.
- **The step:** the episode's people are up, then their points land.
- **A crowd:** past four on one night's square, three and "+7"; on a track, three high, the best of them.

**The check:** one cold read by someone who hadn't seen the rules, on the 20 closed cards with their names cut off; ten faults, nine taken in one batch
(the track's faces short of the line they'd crossed, faces over each other, grey meaning two things, nothing saying what the numbers were). Left:
that a price on a photo is a price, which the opened card's columns say.
