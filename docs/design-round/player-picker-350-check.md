# One player picker everywhere: shape and check (steps 3 and 4)

2026-12-04. Shape (Impeccable, Operate mode, the committed Night world): no new visual language. The round pulls the picker's row out
as `PlayerRow` (stats/pick-list.tsx) and its read as `usePlayerNumbers` (stats/sport-pick.tsx), and adds `useBrowseNumbers` (each
row's own position's number, with its unit, when a list mixes positions) and `browseLead` (the chip a position's players own, read
from the league's numbers rather than a list per sport). Every surface then draws the same row: the draft room (a star), Your moves'
pool and a sport's question (SportPick, a ring), the Players tab and Players by team (a chevron), Lineup · Stats (the sport's chips
after this game's).

The check: one look at the renders (`scripts/dev-test/story-player-picker.js` on nfl-slate-fixture's real 2026 NFL), against R1 to
R5 (player-picker-350-first-view.md) and Impeccable's critique heuristics, in this session. One batch of fixes, one confirming render.

## Found, and fixed in the batch

| Where | Finding | Fix |
| --- | --- | --- |
| The draft room | The list in the pool's own order (team, then name): guards at 0.0 among the stars | Best first by the number; the pool's order breaks ties; "best first" said |
| The Players tab, a position chosen | Each team's players in roster order | Best first within each team |
| The draft room's foot | "Tap a castaway" on an NFL draft | "Tap a player" (the show's word on a show) |
| Your moves' lineup on a sport | No Stats side at all (the server gives a sport's lineup no lead) | Its own points a game lead, then the sport's chips |
| Players by team and the Players tab, everyone | One headline column (touchdowns a game) read a quarterback's rushing touchdowns | Each row its own position's number, with its unit; one column with bars once a position's chosen |

## Held up

R1: a face plate and team mark on every row of every list rendered. R2: one right-aligned number with "N in G" and a bar on the
draft room and a chosen position. R3: the same row on all of them. R4: the line above says the number and the order ("Points a game
in this game · best first"; "Rushing yards a game · 2026"). R5: a row's name opens the player, the list kept behind.

## Open (listed, not chased)

- **The draft room's player sheet** (AthleteSheetBody) says "No games of theirs you've seen yet" and shows no numbers, under a row
  showing 25.6 points a game: it reads the season's kept games, not the league's. It wants the picker's PlayerSheet (the season, the
  weekly graph) with the draft's Queue and Draft at its foot.
- **"Episode 14"** in a sport's Your moves header ("Episode 14 · change anyone until their game starts"): the show's word.
- **The NFL season game's pool holds linemen** (G, OT: 2,265 free, a G chip): the pool's scope, not the list. Best first puts them
  last.
- **Not rendered**: a sport's question naming players with no stat, and Your moves' pool on a sport (none of the default sports games
  makes either: built from the same SportPick, unseen on a real game); "Everyone in this game" (a season game made today has no week
  scored; it keeps its faces and weekly points).
