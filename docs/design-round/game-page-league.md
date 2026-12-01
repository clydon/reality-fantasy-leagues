# The game page as a fantasy league page (show games)

> **Status (2026-12-01): Chosen; build from [show-games-build.md](show-games-build.md).** The user, after the landing page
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
   2 pts to catch Alex". Head to head shows "4–3–1 · 2nd · Jordan next", co-op the couch's lives. The header's buttons, as today:
   Rules (a league's settings), the gear (Manage this game, for whoever runs it) and ⋯ (things about the game, Leave last). The
   twists' chips stay under the kind line.
2. **An alert only when you're behind:** "Ep 7 and 8 are out", with today's reveal as its button: "I've watched Ep 7 · Reveal" at
   your own pace (revealed in place), or "Reveal Ep 7" and "Reveal Ep 7's early results" for the episode's reveal across your games.
   The page holds at your mark. A due move
   isn't an alert: it's your own tab, first, with the yellow dot. A lineup that can't be filled says so inside My team. Someone just
   watching gets "Join from where you've watched" as their first tab, named Join. (An earlier draft had a due alert on every tab; it went when
   yours moved first.)
3. **Pill tabs, named by job and generated from the game, yours first.** The user (2026-12-01): "Shouldn't edits to their upcoming
   week (or view of their current picks/lineup) be upfront?" Yes: ESPN opens on My Team and FPL on Pick Team. The first tab is your
   entry for the upcoming episode, seen and edited in place, with the last episode as one line at its foot that opens the second tab.
   The second tab is everyone's results. A yellow dot on your tab marks a due move. With your entry first, the alert banner is only for
   being behind or watching.

   | Kind of game | Tabs |
   |---|---|
   | Lineup, race, cut, stock market | **My team** · Scores · Standings · Castaways |
   | A draft that counts everyone (Outlast) | **My team** (your team, still in or out; nothing to set weekly) · Scores · Standings · Castaways |
   | Bingo | **My card** (this episode's card, ticked as it airs) · Scores · Standings |
   | Head to head | **My team** (with "vs Jordan") · Matchup · Standings · Castaways |
   | Picks (two a night, objectives, episodes won) | **My picks** · Scores · Standings · Castaways |
   | A pool | **My pick** · Picks · Standings · Castaways |
   | Questions | **My answers** · Answers · Standings |
   | Co-op | **My answer** · The couch |

   "Castaways" is the show's own word (show-words), the Players tab of a fantasy app. This page is for show games: a sports game
   keeps its own page (decisions.md, 2026-11-30, "A sports game's place").

## The tabs

| Tab | What it holds |
|---|---|
| Scores | ‹ Ep N ›, Final or Early, the night's three stories, everyone's plays with points, best first (round 3). Tap anyone for you and them. |
| Matchup | Sleeper's matchup: Ep N's pair, starter against starter, then the next episode's opponent ("theirs shows when it locks"). |
| My team | ESPN's My Team, for the upcoming episode and its lock: who's starting, the bench, the empty spot and why, who went home folded away. Each one shows season points, last episode and last five. Swap, Start and Edit lineup (always there, a bench or not) open the lineup sheet: game-glance's design (the rule, sparks, presets, "filled for you"), with today's **Lineup · Stats**, captain and group slots; Save, or closing saves (as today; saving never locks). There's no in-place swap. A castaway's name opens their sheet. Under it, everything else of yours today's page draws: side bets, the game's finale or in-place questions, a twist to choose, group slots, your lives and secret role, Week by week. At the foot: "Ep 8: −1 pts · 6th ›" (head to head: "tied Sam, −1 to −1 · 4–3–1"). |
| My pick, My picks | **Pick · Stats** under the head, as at every pick today: Pick shows the castaways you can still pick, right there, each with the question's one number, best first; Stats is the stats table on that number, rings on who you can pick. Choosing one lights "Pick Linnea" (not "Lock in": that's the strip's word for closing all your moves). A name opens the castaway's sheet, with Pick at its foot. The rule in a line, how many you've used, your picks so far. At the foot: last episode's line. |
| My answers, My answer | The upcoming question, answered in place ("Answer Devin"), and what rides on it (co-op: the couch's last life). |
| My card | This episode's bingo card (today's card), ticked as it airs. |
| Picks (a pool's second tab) | Everyone's picks, the last episode first (who picked whom, stayed or went), ‹ Ep N › to step back. |
| Answers (a question game's second tab) | Everyone's answers, the last episode first (who said what, the answer), ‹ Ep N ›. |
| Standings | The ladder (rank, gap, last episode lit on each bar, the spec's lines), then today's season grid under it (standings order, the latest episodes in view). Tap anyone for you and them. |
| Castaways | The stats table, as redesigned and chosen ([stats-table.md](stats-table.md)): what's counted (the game's Points, then the show's parts), who's listed, when (the span, with the season's turning points), the player nameplates for who has each castaway, a caption naming the sorted number, true bars; a castaway opens their sheet (bio, what they hold, every episode). Claiming from here is the coverage round's waivers design; until then, a waiver window is a link from My team to today's Waivers page. |
| The couch (co-op) | The hearts and the couch's nights. |
| Rules (a sheet) | Every moment and its points grouped, waivers, how this game plays, how the show works. |

## Kept from the rounds

- **Tonight's board** and **the Games tab's card** (round 2).
- **Every move as a sheet over wherever you are.**
- **What everyone played and the night's stories,** and **you and them** from any tap (round 3).
- **Watchers see everything players do**, nothing past their mark, and join from where they are.
- **The nudge.**

## The walk

`scripts/dev-test/walks/glance.js`, paths "league", "league-pool", "league-watch" and "league-stats" (the whole walk: 45 of 45 as
expected). They
cover landing on My team (Ep 9's lineup, the empty spot, Ep 8's line), Ep 8's line opening Scores, Standings to You and Jordan and
back, and Rules (+4). In the pool, the pick sits in place, and tapping Linnea lights "Pick Linnea". Watching, the first tab is Join,
there's no gear, and Standings stays a watcher's (nobody ringed). By the numbers: Stats, a ring that lights "Pick Linnea", her
sheet with Pick at its foot and Back to where you were, then Castaways sorted by idols and Devin's sheet saying what he holds.

## Decided (the user, 2026-12-01)

- **The first tab is yours,** your entry for the upcoming episode, edited in place.

## Chosen

The user moved on to building it (2026-12-01). Every question is answered: build from [show-games-build.md](show-games-build.md).
