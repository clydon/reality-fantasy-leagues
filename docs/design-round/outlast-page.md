# Outlast on the league page

## The job

Who's going to last. Each person drafted castaways to reach the end of the season; a castaway earns 1 point plus 1 for every boot
they outlast, so a team earns, each episode, one point for every castaway of theirs still in. The page answers, in this order:
where I stand; whose castaways are still in, mine beside everyone's; what the last boot did to each of us; who can still catch whom.

There are no lineups: nothing is set each episode. A team's whole story is its castaways, in or out, and when each went.

## The numbers the page draws

| Number | What it is | Where it comes from |
| --- | --- | --- |
| A castaway's points | 1 + the boots they've outlasted (counted live: still in after k boots = k + 1) | `CastFace.points` |
| Still in | A team's castaways not yet home: its points a boot from now on | `TableRow.team`, `CastFace.left` |
| A boot's points | Each person's +N for an episode = how many of theirs were still in after it | the season grid's square |
| Could reach | Points now + still in × boots left (every one of theirs outlasting everyone else) | derived; boots left = still in on the show − 1 |
| Went home | The episode a castaway left and their place | `CastFace.out`, `CastFace.place` |

Reverse Outlast (the earlier yours go home, the more you score) reads the same page with its own words: "still in" costs, a boot
lowers a still-in castaway's worth, and "could reach" is the floor.

## The tabs (familiar: My team · Scores · Standings · Castaways)

### My team

1. Your castaways, still in first, each: face, name, points (1 + boots outlasted), "still in" or "went home Ep N · Nth".
2. One line under them: "N still in: +N a boot", with the leader's still-in count beside it when someone leads ("Alex: 3 still
   in"). This is the race in a line: who gains on whom each boot.
3. Last episode's line (Ep 8: +1 · 2nd), opening Scores.

Left out: "Nothing to set each episode" (true of the game, said once in Rules), a sparkline of moment points.

### Scores (an episode)

1. The boot: who went home, their face, and whose team they were on ("Eric went home: Sam's").
2. Everyone's night as rows: place for the night, person, the night's points (+N = their still-in count after it), their still-in
   faces small, a castaway they lost marked.
3. The episode stepper, as every game's Scores.

Replaces "No lineup" on every row (a lineup game's empty state shown to a game with no lineups).

### Standings (the race)

1. The ladder: place, person, total, and the team as faces in one row, still in bright and first, out greyed with the episode
   they left under them. Everyone's teams, read down the column: the comparison the game is about.
2. Each row's second line: "2 still in · could reach 41".
3. The season grid below (each square how many of theirs were still in after that episode; a red dot, one went home), kept.

### Castaways

The stats table, with its Points chip in this game's points (place, not moments: 1 + boots outlasted so far), its owner plates
showing whose each castaway is. The rest of the chips (challenges, votes) stay as the show's stats.

## Drill-downs and returns

| From | Opens | Returns to |
| --- | --- | --- |
| A person's row (Standings, Scores) | You and them: both teams side by side, still in and out, each castaway's points | the tab, same scroll |
| A castaway's face | The castaway's sheet: whose they are, their boots outlasted by episode | the tab |
| An episode (My team's line, the grid's column) | Scores at that episode | My team |

## Situations

- **Mid-season** (the main one): every number above.
- **Behind on the show:** only boots they've seen; a castaway who's gone past their mark still reads "still in".
- **Shared draft** (the same castaway on several teams): faces repeat across rows; the boot line names every team it hit.
- **Exclusive draft:** each castaway on one team; the Castaways tab's plates show who has whom and who's free.
- **A stage that's an Outlast** (from the merge): counts boots from its own start; "could reach" from there.
- **Over:** Final (slice 4) with each team's last one standing named.
- **A watcher:** the same Standings and Scores, no My team.

## Open questions

- Does "could reach" earn its place in the first view, or only in the row's second line?
