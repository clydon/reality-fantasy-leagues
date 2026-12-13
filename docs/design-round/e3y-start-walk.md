# Round e3y, step 1: starting a game on a matchup, walked as a fan at 390 (2026-12-13)

The user, 2026-12-13: "I just want to make sure starting a game on a matchup (likely going to be the most prominent and used version of
this, because most people already have a different app for doing season long leagues) is extremely intuitive. This might involve a step
back and see if it's easy for a user to understand they can create a game. Also easy for them to understand 'I follow the patriots, I
can make a game out of just the patriot games' etc. remember casual first, so the smaller bite sized games are best to be upfront with
for the user (in sports)."

Walked on the 2025 tape (Week 15, Bills at Patriots), `e2e-play.js explore --mark=made --name=matchup-couch-own`, as Drive-by (a seat
who follows the Patriots and already plays the couch's Game-night draft). Frames: `.ui-atlas/e2e/start-walk/` (a- Home, b-/c-/d-/e-
Start a game from Home, f- the league's, g- Every kind of game, h-/i- the league's Schedule and Games, j- a game's sheet, k- a team's
name tapped, m-/n-/o- Add a show or team → the Patriots).

## Where a fan can start a game on a matchup today

| Where the fan is | Does it say "you can start a game here"? | What they get |
|---|---|---|
| Home, first view | No. Up next, On TV, Scores, Your shows. | — |
| Home, the foot | "Start a game", the page's last button (and a show suggestion's). | Pick the show: sports rows are "Bills at Patriots, Dec 15 · 1 game already" (a one-game season someone made) and "ZT National Football League 2026". No team, no "next Patriots game". |
| Start a game › a matchup (This game) | Yes. | Pick'em, Total points, Player over/under, Touchdown pool, Football squares, Your own. **The Game-night draft isn't there**: it's under "Every kind of game · 31" › Fantasy leagues (11), beside six "Needs setting up". The chip says "This game 10" over six tiles. |
| Start a game › the league | Yes, on the week's first game (Browns at Bears), Change to another. | This game / This week 3 / The season 10. The fan's team isn't the default game. |
| The league's Games tab | Yes: Next game, Bills at Patriots, Change; Pick'em, Squares, Game-night draft, More on it. | The one place the draft sits with the quick games. |
| The league's Schedule › a game | "Start a game on this one: Pick'em, the total, a player's line, Squares, or your own" (no draft in the words); "Or a bigger game: The week's games · The Patriots' season (4 games left · a draft, a lineup every week)". | The Patriots' games as a game exist, one sheet deep under a game. |
| The Patriots (Add a show or team › Patriots, or Every team) | No. Following, The season, Schedule (All games / Bills / All opponents), no game to start. | — |

## Noticed on the way (not this round's design; BACKLOG)

- **Up next shows the wrong matchup.** Home's Up next reads "Browns at Bears · Tue 12:54 PM · Draft: Waiting for Tinkerer to start the
  draft · Game-night draft", but the draft is on Bills at Patriots (both kick off at the same moved time on the restored tape: Up next
  seems to take the first game at that time, not the game's own).
- **Tapping a team's name on the Schedule calls the pick'em.** Tapping PATRIOTS on the Schedule's card made "Call it (Patriots)" with
  nothing asked and no Undo (Human guards: a mis-tap without a question has Undo).
- Home's "The couch is watching" offers "Patriots, 2026 season · Add to my shows" to a seat already following the Patriots.

## How the established apps put a one-game game up front (general knowledge, to check in a real browser before quoting)

- **DraftKings / FanDuel**: the lobby is by sport, then by game: each matchup (both marks, kickoff) is its own row, and the one-game
  contest (Showdown / Single Game) is found by tapping the game. Your favourite teams' games aren't pinned.
- **NFL app, ESPN, team apps**: a followed team's next game is the first card; everything about that game (preview, watch, pick) hangs
  off it.
- **Sleeper**: Create a league is a season; Picks (one-game props) is its own tab, listed by game.
- Borrowed: **the game (a matchup) is the door**, your teams' games first; the one-game games sit on the game, a draft among them.
