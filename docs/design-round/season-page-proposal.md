# A sports game's place: named by what it's about (proposal, 2026-11-30)

The user, 2026-11-30, on a team season's Tonight ("49ers, 2026 season"): "say im watching this game but i have no real allegiance
towards either team. i as a user am confused to see that title. Sure if im a fan of the Patriots i may want a Patriots season page,
but other games i dont ... lets think of what would make the most sense to the user and be the easiest to understand as a casual
player ... but intuitive for both fans of a team or just casual players." A proposal for the user's choice, nothing built.

## What's there today (the walk: WALKTHROUGH.md round 12, `season-doors`)

The engine files every sports game under a season of a "show". A game made on one game goes on the home team's season, so a
Pick'em on Cardinals at 49ers lives in "49ers, 2026 season", whoever you root for. Four of the doors to a game you play open that
season's own pages, not the game:

| Door | Today | Seen as a fan of neither side |
|---|---|---|
| The hub's score with your controller | The team season's Tonight | "49ERS, 2026 SEASON", Locked for Cardinals at 49ers, grey boxes loading |
| All games, a game's row | The team season's Games tab | "For ARI @ SF", "Start a longer game", "How 49ers, 2026 season works" |
| The league's Games tab, Your games here | The team season's Tonight | the same title |
| The bell's "started a game" | The team season's Games tab | the same |
| The game's sheet → its row → the game page | The game page, kicked "49ERS, 2026 SEASON" | "Your season", "The season" table with an ARI column, "Starts: Cardinals at 49ers, Week 1", "Game 1 · 1 question" |

Meanwhile the league already has the pages a sports fan expects (PLAN-sport-show.md: This week, Schedule, Games, Chat; "No team
pages": a team is the Schedule's `?team=`, with Follow), and the game has its sheet (score, Watch along, the couch's games on it).

## The idea: the league is the home, the game is the place

**PFD, short.** R1 (load): one name per place, the one you came for; no second set of tabs (Tonight · Schedule · Games · Players ·
Chat) inside the league's own (This week · Schedule · Games · Chat). R2 (first look): the title is what the game is about; a team's
name leads only where the game is about that team. R3 (fluency): sports words (a game, a week, a season), never a show's (episode,
"Your season" for one game, "Game 1"). R4 (bias): a casual fan's mental model is league → this week → the game; a fan's adds "my
team". R5 (decision): every door to a game lands on that game, one tap from its score and Watch along.

**Familiar apps.** ESPN and Sleeper: a game's page is the game (the matchup header, then your picks and the box); your team is a
separate page you get to by following it. A pick'em app (ESPN's, Yahoo's) names a weekly contest by the league and week ("NFL Week
12"), a season contest by its season. Nobody files a game under its home team.

1. **Doors go to the game.**
   - The hub's score with your controller: the game's sheet (on the league's This week).
   - All games, the league's Games tab, the bell, after joining: that game's own page.
   - A game page's Back with nothing behind it: the league's Games tab.
2. **A game's page is named by what it's about** (kicker, then the game's kind as its title):
   - one game: "Cardinals at 49ers · NFL Week 12", "Pick'em";
   - a team's season: "49ers · NFL 2026 season", "Every 49ers game";
   - a week's games: "NFL Week 12", "Survivor pool";
   - a league's season: "NFL 2026 season", "Season league".
   The title drops the long built name ("PICK'EM · CARDINALS AT 49ERS, WEEK 12": BACKLOG 305 closes with it).
3. **A one-game page is about the game** (the mock: `.impeccable/mocks/season-page/`): the game as its card with Watch along (the one
   yellow), the couch's picks side by side once locked, how it went for you, How it plays in game words. No season table, no
   "Starts … Week 1", no "Your season". Held: the score and how it went stay held; picks show (they aren't spoilers).
4. **A team's season pages stop being a place for sports.** Their links land on the league's: Tonight → This week, Schedule → the
   team in Schedule, Games → the league's Games tab, Chat → the league's Chat. A fan's page for their team is the team in Schedule
   (Follow the 49ers, their season, their schedule). The engine keeps filing games where it does; only the screens change.

**The lighter way (B):** 1 and 2 only. Every door lands on the game, and the game's page is named for what it's about, but a one-game
page keeps today's season-shaped body, and the team season's pages stay reachable by old links.

## Built (2026-11-30, the user: "ill take all your recs")

All four, with the naming rule (decisions.md 2026-11-30):
- **The title:** src/lib/sports/game-title.ts `sportsTitle` (tests/sports-game-title.test.js): the kicker from the season's game names
  and the league's short name (LeagueNow), the title a given name else the one question with the kind under it. game-page.tsx.
- **The doors:** the hub's score opens the game's sheet (scorebug.tsx); All games (couch-pages.tsx), the league's Games tab and its
  moves (sheets.tsx `gameDoor`, league-games.tsx), joining (join-game.tsx) and the started push (push-events.ts) open the game's page; its
  Back with nothing behind goes to the league's Games tab. The game's sheet names the couch's games by kind ("Alex's Pick'em").
- **The redirect:** a sport season's tabs (app/(new)/(in)/show/[seasonId]/(tabs)/[tab]/page.tsx → sports/season-door.ts): Tonight →
  This week, Schedule → the team in Schedule, Games → the league's Games (a `?game=` → its page), Chat → the league's Chat, a move's
  sheet → its game's page; Players and any link to the season's own pages (a reveal, the watch along, bingo, settings) stay.
- **The one-game page:** sports/sport-game-page.tsx (the game's card with Watch along, the couch's picks side by side, the result, How it
  plays) for a one-game game of one side, over/under, yes/no or choice question; any other keeps the page's body under the new title.
- **The GIF:** on the game's sheet once it's over and yours to see (team.tsx), kept on the home team's season (`/api/sports/game/seasons`
  now says each season's team).

Walked: WALKTHROUGH.md round 13. Not walked: a settled result with picks (the fixture's Pick'em has none); picking before kickoff on the
new page (the fixture's game is on). The fixture's game names say "Week 1" (no league calendar in the stand-in; a real league's say its week).

## Open questions for the user (answered: all the recommendations)

1. **A or B?** Recommended: A. B fixes the title and the doors; A also gives a one-game game a page about its game, and removes the
   second set of tabs.
2. **The team season's Tonight has a GIF for the game and Discuss / recap buttons.** With A, the game's sheet and the watch along's
   recap carry those: move the GIF to the game's sheet (recommended), or drop it for sports.
3. **A league's real name in the kicker:** "NFL Week 12" (the league's short name, as the scores say it). Recommended.
