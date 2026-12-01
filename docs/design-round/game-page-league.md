# The game page as a fantasy league page (show games)

> **Status (2026-12-01): Designed and mocked, waiting on the user.** The user, after the landing page
> ([game-page-landing.md](game-page-landing.md)): "we are starting to stray from a comfortable typical fantasy style app navigation.
> We want the navigation to be natural and familiar and informative." It supersedes the landing page and the earlier tabs. Story:
> https://claude.ai/artifact/Bd3BfLyQPkBLysQpvaTKgB. Mock: `.impeccable/mocks/glance`, `league-<game>[~tab]`. Nothing built.
> BACKLOG 318.

## Why

The landing page solved "important information gets buried" with inventions (a moment slot, pills that switch a view). Fantasy apps
solve it in a way people already know:

- **Tab names that predict their content.** Every app uses the same few.
- **A badge on the tab that needs you.**
- **An alert banner for a lineup problem.**

Familiar beats clever for navigation (the project's own rule: study how established apps do a familiar job first).

| App | Inside a league | What's flagged |
|---|---|---|
| Sleeper | Matchup · Team · League · Players | A red badge on Team for a lineup problem |
| ESPN | My Team · Matchup · Scoreboard · Standings · Players | A lineup alert banner |
| Yahoo | Matchup · My Team · Players · League | A badge and alerts |
| FPL | Points · Pick Team · Transfers · Leagues | The deadline banner |
| Splash (pools) | My Picks · Standings · Stats | The pick deadline |

## The page

1. **The header.** The game's name and its kind in two words. Under it, your line, as ESPN's team header: "6th of 6 · 3.5 pts ·
   2 pts to catch Alex". Head to head shows "4–3–1 · 2nd · Jordan next", co-op the couch's lives. Rules is a button in the header,
   as a league's settings are.
2. **The alert,** only when something needs you, in the one yellow: "Ep 9 · Pick who stays · Make your pick", or a lineup short.
   - A quiet alert covers a problem that isn't due: "2 of 3 starting · only 2 of your 5 still in · Edit lineup".
   - Behind: "Ep 7 and 8 are out · Watch Ep 7".
   - Watching: "Join from where you've watched".
   - No alert when the tab you're on already holds the move, so nothing is said twice.
3. **Pill tabs, named by job and generated from the game.** A yellow dot marks the tab that holds a due move. The first tab is the
   episode's contest, and it opens first.

   | Kind of game | Tabs |
   |---|---|
   | Lineup, draft, race, cut, stock market | **Scores** · Team · Standings · Castaways |
   | Head to head | **Matchup** · Team · Standings · Castaways |
   | Picks (two a night, objectives, episodes won) | **Scores** · Picks · Standings · Castaways |
   | A pool | **Picks** · Standings · Castaways |
   | Questions | **Questions** · Standings |
   | Co-op | **Questions** · The couch |

   "Castaways" is the show's own word (show-words), the Players tab of a fantasy app. A sport's says Players.

## The tabs

| Tab | What it holds |
|---|---|
| Scores | ‹ Ep N ›, Final or Early, the night's three stories, everyone's plays with points, best first (round 3). Tap anyone for you and them. |
| Matchup | Sleeper's matchup: Ep N's pair, starter against starter, then the next episode's opponent ("theirs shows when it locks"). |
| Team | ESPN's My Team: starting for the next episode, the bench, who went home, each one's season points and last five episodes, Edit lineup. A start that can't be filled says so and where to replace. |
| Picks | The next pick (Make your pick), then the last episode's who picked whom, and your pick history. |
| Questions | The next episode's questions (Answer), then the last episode's who said what. |
| Standings | The ladder (rank, gap, last episode lit on each bar, the spec's lines). Tap anyone for you and them. |
| Castaways | Everyone still in by points, with whose team each one is on, or who picked them in a pool. Waivers work from here. |
| The couch (co-op) | The hearts and the couch's nights. |
| Rules (a sheet) | Every moment and its points grouped, waivers, how this game plays, how the show works. |

## Kept from the rounds

- **Tonight's board** and **the Games tab's card** (round 2).
- **Every move as a sheet over wherever you are.**
- **What everyone played and the night's stories,** and **you and them** from any tap (round 3).
- **Watchers see everything players do**, nothing past their mark, and join from where they are.
- **The nudge.**

## The walk

`scripts/dev-test/walks/glance.js`, paths "league" and "league-pool": 35 of 35 as expected. They cover the first screen (your line,
the alert, four pills, Ep 8's scores), Team, Standings to You and Jordan and back, Rules (+4), and a pool landing on Picks with the
pick once and the yellow dot.

## Open questions (for the user)

1. Is this the game page? Recommended: yes.
2. Which tab opens first: the episode's contest, as Sleeper and FPL do, or Team when you have a lineup, as ESPN does? Recommended:
   the contest. The alert and the yellow dot already say when your lineup needs you.
