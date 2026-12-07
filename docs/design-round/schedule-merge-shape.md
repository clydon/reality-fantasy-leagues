# A sports league opens on Schedule: This week retired, Standings and Playoffs inside it

## The decisions

The user, 2026-12-06:
- "Whats you thoughts about retiring the this week tab. it feels redundant. start with schedule (and scores), then games tab, players,
  chat?"
- On breaking the show's parallel: "to the user they are very different."
- "standings should probably go in schedule, the standings should be a playoff picture tab too so we know whos in the wildcard, whos
  clinched what, whos in the hunt."
- "your followed teams should be at the top of the schedule however."

## Where This week's parts went

| This week had | Now |
|---|---|
| Your move (the strip, the one yellow) | The top of Schedule (`MoveStrip`, league-page.tsx) |
| On now, Coming up, finished: each matchup with a stake as its card, your games under it (`StakeFoot`), who's watching, Join | Schedule's cards of those games carry the same foot inside the card |
| React to the win (the lap) | On its game's card in Schedule |
| The couch's matchups, folded | Schedule lists every game; its Couch's chip narrows to them |
| Longer games | The Games tab (already there) |
| Up next (a Pick'em offer on your team's next game) | The Games tab's Next game tiles (already there) |
| The room's latest line | Chat's tab badge |
| Standings (the couch's divisions) | Schedule's Standings pill (the full table, its Division and Conference switch) |

## The shape

- **The tab bar:** Schedule · Games · Players · Chat. A league opens on Schedule; `/league/<l>/week` redirects there keeping its query
  (the live view's `?page=live&event=`), `/standings` to `?view=standings`.
- **Schedule's head:** the move strip when one is due, then three pills (the app's filter-chip form: `foreground` fill when chosen,
  an edge otherwise, 44 px): **Scores · Standings · Playoffs**, each its own address (`?view=`), replacing the entry so Back leaves the
  tab. Playoffs shows only for a league whose format the app knows (standings.ts `playoffFormat`).
- **Scores:** as before (the week or day switcher, the filter chips, a day at a time), with **Your teams** on top: the chosen week's
  games of the teams you follow, in the days' order, each card saying its day (they don't repeat below). Only over All or Couch's (a
  narrower chip already says whose). In each day after it, the games you play on that game alone come first (a week's Pick'em plays
  every game, so it lifts none), then the rest in the day's own order. Both by a stake, never a state, so a place gives no result away.
- **Playoffs** (after NFL.com's and ESPN's playoff pictures): "If the season ended today", a conference at a time (the couch's first),
  in blocks under small caps labels: Division leaders, Wild cards (or In, for a league without division seeds), Play-in, In the hunt
  (games behind the last seed in), and Eliminated folded with its count. A row is the seed in 19 px condensed numbers, the team's
  mark, its name, under it its division lead, its bye and what it has clinched (in words, Safe Teal: "Clinched the division"), the
  couch's faces, and its record at the right. Your team's row has the grey lift. A row opens the team's schedule. Held exactly as the
  standings are (Hide sports scores, a game watched as if live): one card and one Show for both.

## Clinch letters

Kept raw (`StandingEntry.mark`) and said in words per family (`clinchWords`). Baseball's are as ESPN's recorded MLB table marks them
(`*` the best record, `x` a division, `y` a wild card, `e` eliminated); football, basketball and hockey as their leagues publish
their keys. A league without a known format draws no picture rather than a guessed line.

## Open

- The NBA's, NHL's and NFL's letters aren't checked against a recorded table with clinches yet (the recorded NFL table is Week 12,
  none clinched).
- The NHL's real format (three per division, two wild cards per conference) is drawn as its top eight seeds.
