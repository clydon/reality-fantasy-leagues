# Round e3y, step 2: a game on a matchup, from wherever the fan is (page spec, Intent)

## The job

A casual fan who follows the Patriots (and plays season-long somewhere else) should, without being told, see that **they can start a
small game on the Patriots' next game**, and that it can be **just the Patriots** (their players, or their games). Success: from
where they already are, one tap reaches the next Patriots game's games, and the draft is among the first things they see there.

Today (e3y-start-walk.md): Home's only Start a game is the page's last button; it asks "Pick the show" and lists a one-game season as
if it were a show; a matchup's games leave the draft under "Every kind of game · 31"; the Patriots' page offers no game at all; "The
Patriots' season" sits one sheet deep under a single game.

## Who and when

- **The fan, the day of the game** (the common case): knows the matchup, wants something to play with friends tonight. Thinks "the
  Pats game", not "a league" or "a show".
- **The fan, mid-week**: following the team, browsing the schedule; a game a few days off.
- **The couch's other people**: shows-first; sports must not crowd their surfaces (the couch feed stays shielded).

## Entry points, ranked by where the fan already is

1. **The team** (their page, and Start a game's "your teams" rows): the fan thinks in their team; its next game is the door.
2. **Start a game, the first sheet**: the one button everybody can find; it must open on the fan's games before shows they don't
   watch.
3. **The matchup** (a game's sheet on the Schedule, a matchup's This game): the draft must be there, first.
4. **Home's Up next**: already a sports card when you play a game on it; its wrong-matchup bug goes to BACKLOG (not this design).

## Surface by surface

### Start a game, the first sheet (start-game.tsx PickShowSheet)

- Subtitle **"What's it on?"** (not "Pick the show": a game isn't a show to a fan).
- **Your teams first**, one row per team you follow whose league has a game to come: the team's mark, **"Bills at Patriots"**, its
  day and time ("Tue 12:54 PM"), and "1 game already" when the couch has one on it. A tap opens the matchup's This game.
- Under each team's row, quieter: **"Every Patriots game left · 4"**, opening The season on the team (TeamSeasonSquares).
- Then **Your shows**, as today, soonest first.
- Then the league itself (**"ZT National Football League · every game"**), last: the week and the season are bigger games.
- One-game seasons someone made ("Bills at Patriots, Dec 15") fold into their team's row instead of a row of their own.
- Left out: teams you don't follow; a search (Add a show or team does that).

### A matchup's This game (gallery-bold/menu.tsx MenuBody, matchup.tsx ThisGameSquares)

- **The Game-night draft first**, a wide card across both columns (the bite-sized fantasy game the user expects to be most used):
  - name **"Game-night draft"**; line **"Everyone drafts 3 from this game. Most fantasy points wins."**
  - **Draft from, up front** (control up front): three pills on the card, **Both teams · Patriots · Bills**, the one you follow
    second, Both teams lit; a tap on a pill opens the draft's setup with that Draft from already set. The card itself opens it
    on Both teams.
  - A couch of one: the card's line says "Play it with computer players", as the gallery's tile does.
- Then the quick games as today: Pick'em, Total points, Player over/under, Touchdown pool, Football squares, Your own.
- The chip's count is the squares shown (**This game · 7**), not 10.
- Left out: the rest of Fantasy leagues (season-long, "Needs setting up") stays in Every kind of game.

### The team's page (sports/team.tsx, schedule?team=)

- Under the header, before The season: a band **"PLAY THE PATRIOTS"**, two rows:
  - **"Next game · vs Bills · Tue 12:54 PM"**, line **"A draft, pick'em, squares or your own"** → the matchup's This game.
  - **"Every Patriots game left · 4"**, line **"Pick'em each game, or a draft each week"** → The season on the team.
- When you already play a game on the next one, the first row says so ("You're in Game-night draft") and still opens This game.
- No band when the team has no game to come.

### The game's sheet on the Schedule (sports/sheets.tsx)

- **"Start a game on this one"** line becomes **"A draft, pick'em, the total, a player's line, squares or your own"**: the draft named
  first, as This game now shows it.
- "Or a bigger game" stays.

## Words (exact)

| Where | Words |
|---|---|
| Start a game subtitle | What's it on? |
| Team row (start sheet) | Bills at Patriots · Tue 12:54 PM |
| Team season row | Every Patriots game left · 4 |
| Draft card | Game-night draft · Everyone drafts 3 from this game. Most fantasy points wins. |
| Draft from pills | Both teams · Patriots · Bills |
| Team band | PLAY THE PATRIOTS · Next game · vs Bills · Tue 12:54 PM · A draft, pick'em, squares or your own |
| Game sheet | A draft, pick'em, the total, a player's line, squares or your own |

## Left out of this round (and why)

- A new tab or a Home button: navigation stays the fantasy apps'; the doors are where the fan already is.
- The couch feed: shielded from sports (2026-12-06).
- Season-long leagues up front: the user's "casual first"; they stay in Every kind of game.
- Up next's wrong matchup, a team name's tap calling the pick'em: bugs, BACKLOG.
