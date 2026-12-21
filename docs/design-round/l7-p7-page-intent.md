## The finished lineup game's page: the structure (lane 7, part 7 (2))

Intent (`intent:wireframe`, a markdown structure spec: the loop has no one to ask for a board, and earlier parts wrote theirs so).
Evidence: the witness world at the end and archived states, W1 Lineup League (Fantasy league, shared ownership, 3 start of 5) and W4
Rivals (head to head); frames .ui-atlas/stories/game-types/l7p7-before/<state>-<who>/ (tabs-W1-*, tabs-W4-*, life-W1-*, waivers-W1).
The page answers one question once a game is over: **"How did my season go, and why?"** Today it answers "who won" well (the end
card, the Final ladder, the grid) and "why" not at all for your own team.

### Screen inventory

| Screen | Rung | Change |
|---|---|---|
| Final tab (end, archived) | structure | adds Your team's season and Left on the bench; keeps how they won, the ladder, the grid, the board |
| Castaways tab (end, archived) | structure | opens on Everyone once it's over; its Waivers link says what happened |
| Waivers page (a game that's over) | structure | says it's over and lists the season's moves |
| Standings tab (mid, final) | check only | the race graph is already over the ladder (lane 6's RaceChart): confirmed on frames, nothing new |

### What fails today

| Where | Today | Failure |
|---|---|---|
| Final | "Jordan won by 2 points", ladder, grid of everyone's points by episode | Your own team is gone: My team became Final, so who you started, who carried you and who you left out are nowhere |
| Final | "Carried · Ori scored 25 of Jordan's 62" on the end card's third card | Only the winner's carrier is said; yours never is |
| Final | Left on the bench hidden at the end (`!atEnd`) | The season's bench cost, the one regret a lineup game has, disappears exactly when the season can be judged |
| Castaways | opens on "Still in": at the end one row, the winner | The tab reads as broken; "Still in" means nothing once nobody plays |
| Castaways → Waivers | "Closed for now · Nothing to do this week · Your team plays as it is" | False: the game is over; says nothing of the season's moves |
| Scores | the episode stepper, "Your miss" | Built; unchanged |

### Zones of Final, top to bottom (one job each)

1. **How they won** (built): the champion's margin, since when, best night. One line.
2. **The ladder** (built): the final standings, you lit.
3. **Your team's season** (new; lineup, point-why, ownership, player-scoring's door). Job: *who made your season*. A row a castaway you
   held, most points for you first:
   - face, first name (whole), out ones dimmed with "Out Ep 9";
   - the line: how much they played for you and the one reason that scored most ("Started 9 of 13 · Immunity ×3");
   - who else had them, said only when it tells something: "Only you" (nobody else started them) or "Also Jordan's" / "Also Jordan
     and Sam's" with their faces small; nothing when everyone had them ("Everyone had her": one line at most, not per row);
   - the points they scored **for you** (while started), in the number column.
   - Benched all season: "On your bench all season · 4 points there" in the muted line, 0 in the column.
   - A row opens the castaway's sheet at this game's split (For, No points, Against: player-scoring's archived door).
   - Heading: "Your team" with the aside "points while you started them" so the column's number is defined once.
   - A watcher (casey) sees no section (no team); the person sheet keeps everyone's.
4. **Left on the bench** (built mid-season, now kept at the end): everyone's bench cost for the season, a row each, opening the episodes.
   It follows Your team because it is the same question asked of the whole couch.
5. **The season grid** (built): everyone's points by episode.
6. **The draft board kept** (built where there was a draft): prices for an auction (budget's archived cell).
7. **Play again** (built; never on an archived game).

Archived is the same page as the end with "Ended Ep 13" over the podium (built) and no gear: the look-in. Nothing in Your team or
the bench changes; both read the game's own table, which archiving never changes.

### Castaways once it's over

- The filter opens on **Everyone** (the season's whole cast, by points); Still in stays as a choice. Holders' plates ("3 players")
  stay: that's ownership's castaway-side view at the end.

### Waivers once the game is over

- Head: "Over · no more moves" with the muted line "Lineup League ended Ep 13" (the game's last episode). No "This week" plate, no
  window track, no order, no free pool.
- **The season's moves**, oldest first, a row a move in the shape Everyone's moves already uses ("Riley got Jelly · for Carter ·
  after Ep 4"), yours bold. None: "Nobody moved this season."
- How waivers work here stays (the rules are still worth reading).

### Head to head (W4) on the same page

Your team's season and the bench sit the same way (its lineup is a lineup). The record ladder's header gains its rule once: "Won · lost
· tied · a tie is half a win", so 2–1–6 above 3–2–4 reads as the rule, not an error (part 4's leftover).

### Hierarchy (the squint test)

At the end the first view is the end card (who won, your finish); the first thing under the tabs is the margin and the ladder. Your
team is one scroll down: the second question after "where did I finish". It must not outshout the ladder: rows at the ladder's height
or less, no bars.

### Considered and rejected

- **A My team tab kept at the end.** A fourth tab for one section; Final is where the season is judged.
- **A per-castaway bar chart.** The person sheet one tap down has the episodes; a row's number is enough here.
- **Ownership as a percentage ("owned by 75%").** Four people: names say it better than a rate.
