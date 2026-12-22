# The game page, every kind of game, before and after: PFD evaluation (lane 8 part 4, perception-first-design:evaluate)

Read from the 11 before and 11 after sheets at 390 px (t3 at 320), against R1 to R5 (l8-p4-page-pfd.md) and the brief (A1 to A18).
Three causes were looked up in the code and are marked so; everything else is what the frames show.

## The score

| Layer | Before, first view | After, first view | Before, whole page | After, whole page | Why (after) |
|---|---|---|---|---|---|
| L0, cognitive load (×1.5) | 62 | 74 | 46 | 62 | The empty zero grids, the doubled ladder and the unnamed faces are gone. A card says "No bounty has paid yet", a couch team's people are totalled twice, and going back an episode shows two ladders that disagree. |
| L1, first impression | 46 | 66 | 46 | 66 | Ten kinds of game now have a shape of their own before the start. From the middle on, four still open on the same line graph or a plain ladder. |
| L2, processing fluency | 60 | 70 | 56 | 66 | One panel, one row, one tag. But a race, a ranking and a guillotine each change their picture between states. |
| L3, perception bias | 52 | 60 | 48 | 62 | Paid against now, "3 short", "right 7 of 13", bars against the most a night could pay. Five things on the page read untrue (fixes 1 to 5). |
| L4, decision architecture | 44 | 78 | 48 | 72 | The finale card is the best thing here. Over, six of the fourteen kinds don't say when it was won. |
| **Overall** | **54** | **70** | **49** | **65** | (L0 × 1.5 + the rest) / 5.5. No caps applied. |

**Before 51, after 68** (the two views averaged).

## The requirements

| | Before | After | Still fails on |
|---|---|---|---|
| R1, one place a fact | fails | **Mostly passes** | Couch Cup gone back an episode (t1); Tribe Lineup mid and finale (people's totals in the cards and again on the graph); Race mid (d1, a card with nothing in it) |
| R2, its own shape first, at zero too | fails | **Half** | The Market before the start (c1: the same faces list as any game); Sure Thing mid, finale and Final; One From Each finale (d2: graph, then who went home; the tribes start at 975 px); Guillotine's Final (c4) |
| R3, the same picture in all states | fails | **Partly** | Race (track, line graph, track); Sure Thing (steps, graph, ladder); Guillotine (a track before, none at the end); Weekly Goals (goals before, episodes won after) |
| R4, yours beside something | lineups and sheets only | **Mostly passes** | Weeks Won and Weekly Goals tied cells; Tribe Lineup's "Your tribe"; a watcher's "Alex leads · by 2" |
| R5, what wins it, then when it was won | fails | **Finale passes for players; over, half** | No win line for a watcher (t2, but for Together). No moment on the Final of Weekly Goals, Weeks Won, Together, Tribe Lineup, The Market, Secret Roles |

## The strongest three

1. **The finale line.** "You win unless Riley outscores you by more than 10" (d2) turns a place into something to root for, above the tabs,
   in the first view of every player's page. "You've won it: nobody can catch you" (t3) is as good.
2. **Zero has a shape.** A track with a white finish, two stages, eight empty cells, who plays whom, three hearts (ab1, c1): these pages
   were the same four grey names. You can tell the games apart with the words blurred.
3. **Numbers with something beside them.** "Paid $46 · down $45" (d1), "18th" under the one short bar of the ranking (d2), "Cut after Ep 8" in full
   colour in place of a red OUT (c4).

## The first view and the whole page

- **First view (844 px).** Your place shows in every one at 390, since the plate or the end card says it. That answers the PFD's open question.
  Your own row is below the fold on One From Each (finale and Final), The Market's Final, and Tribe Lineup at 320.
- **Final gives the first 500 px to the end card**, about 60 px of it empty under the faces, so the own part gets 300. The winner, the margin and
  your total are then read in the card, the line, and the ladder.
- **Whole page.** Under the first block the old order stands: bench, grid, your team. Those are fine for the data lover, and no longer
  repeat the ladder but for the cases above.
- **Not judged:** the tab a page opens on is My team, so before the start and mid-season the own part is one tap away. No after frame shows
  that tab before the start. Guillotine, stages, head to head and the bank have no after frame mid-season.

## Fixes, by effect

1. **One From Each, every state: the tribe under a face contradicts the game.** You hold Toka, Toka and Dina in a game of one from each
   (c1); Jordan has Savu, Toka, Toka at the end (c2). In the code the tag looks up the castaway's tribe (`page-season.ts`, `places`),
   not the place they were picked for. Show the place they fill, the one they were in when picked. If those really can repeat, drop the tag.
2. **Couch Cup and One From Each, gone back an episode: two ladders that disagree.** "After Ep 8" says you're 1st on 34, and 300 px below
   you're 1st on 43 (t1). The one ladder with the faces should change to that episode; nothing opens inside the graph. On every graph, the
   numbers at the line's end should also move to the chosen episode (Lineup League: 78.5 beside a ladder saying 49).
3. **Weekly Goals and Weeks Won, tied cells: one face and "4 tied" reads as that person's win.** Your fox stands alone over five of the ten
   nights won, though two or three others won them too. A watcher sees Alex's alone on a three-way tie (t2, Ep 3). In the code, three or more draw the first face only.
   Draw the count in the cell ("4", then "tied" under it), or a two by two of small faces.
4. **Weekly Goals, the rule line: "hit the most goals" isn't what wins.** The places go by episodes won (9, 8, 6, 4), and the goals are the
   small line. In `page-parts.ts` a card of goals swaps the words for `weeks`. Say "Pick 3 each episode · win the most episodes". In the
   opened goal, "nobody on the show did it once" (under "4 of 5") reads as never: "Asked 6 times · one night nobody did it".
5. **Tribe Lineup: "Your tribe" is one cell, Ep 5, still alone at the finale and at the end** (d1, t3, c2), under a title that promises the season.
   Draw a cell an episode, "–" where the tribe gave nothing, or leave the part out while there's one. Its graph should have two lines, the
   teams', since the people's totals are in the cards above. A watcher's plate says "Jordan leads by 35.8"; the lead is the team's, 13.
6. **Sure Thing, Standings and Final: its own picture is last.** "Where you had whoever went home" starts at 1,190 px (d2) and 1,060 px (c3), under a
   graph and a grid every game has. Put it first in both, the graph after the ladder. For a watcher (t2) it's missing: show the leader's.
7. **Six Finals don't say when it was won.** Weekly Goals, Weeks Won and Together have no line at all; Tribe Lineup, The Market and Secret
   Roles have only the margin. "You won it in Ep 13, 1 ahead of Sam", "Sam took 1st in the finale", "Saved in Ep 13, with 1 life left".
   For a race, "led since Ep 11 · best night" should be "got there in Ep 13", and then not be said again in the panel.
8. **Race to 85, mid and finale: it opens as a line graph.** Blurred, d1 is Lineup League. Keep the track first in every state, faces at 41,
   37 and 33 of 85, and the graph under the ladder. Then Guillotine's Final: the track it had before the start, with who was cut at each step.
9. **A watcher's finale.** "Alex leads · by 2" has no unit, and the card has no line (t2). Say "Alex leads by 2 episodes" and "Riley wins
   unless Alex outscores Riley by more than 3". The Join tab shows an empty grey block: check it isn't stuck loading.
10. **Empty and tight places.** Race mid: no card until a bounty pays (the brief's A10; in the code it says "No bounty has paid yet"). The Market
    before the start needs a shape: a bar a person, cash and people. At 320 (t3): "Ep 9Ep 12" run together, Sure Thing's grid cells touch,
    "Could have had 13.5 p…" is cut, and Castaways runs off the tabs.

## What it rests on

Cowan (2010) for how much is held at once (fixes 2, 5); Sweller (1988) for load the design adds (2, 5, 10); Lindgaard et al. (2006) for the
first 50 ms (6, 8); Reber & Schwarz (1999), familiar reads as true, which cuts both ways when a clean tag is wrong (1, 3, 4, 8); Clark
(2013) for the cost of a broken expectation (1, 4); Pirolli & Card (1999) for a title that promises what's under it (5, 7, 9).
What a person takes from a lone face over "4 tied" is a practitioner's reading, not a study's.

Left out on purpose: the skill's HTML rebuild and its insight log (images only, no source touched). The teams on Tribe Lineup differ
from sheet to sheet, so they're taken as separate test games, not a fault.

> *Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
