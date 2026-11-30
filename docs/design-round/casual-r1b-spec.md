# Round 1b: making a game, and picking with the stats a tap away

> **2026-11-30: superseded for its stats** by [PLAN-player-stats.md](../PLAN-player-stats.md) (the switch, the table and the player's
> card carried on today's app); its Make sheet by Make a game ([PLAN-make-a-game.md](../PLAN-make-a-game.md)).

Follows [casual-r1-spec.md](casual-r1-spec.md) (a sport is a show; craft B chosen, decisions.md 2026-11-27). The user,
2026-11-27: research how existing apps create games; and on a prediction sheet, "peek at ANY stat and then go back to the pick
you need to make itself, then move on to the next question and tab over again to stats", with picks kept; the same stats view
later for shows; bold, animated, as B.

## What the established apps do (research, 2026-11-27)

Full notes with sources: `.ui-atlas/stories/casual-r1b/research/create-games.md` and `stats-peek.md`.

**Making a game** (Yahoo, ESPN, Sleeper, PrizePicks, DraftKings, FanDuel, Kalshi, Polymarket, RunYourPool, OfficePools, Splash,
Kahoot, Jackbox, WhatsApp and Discord polls):
- **The first pick creates the game** (PrizePicks, Pick6, Kalshi, Polymarket: a tap opens a sheet with that side chosen; no setup
  screen). ESPN's bracket: fill it in, then "Create or Join a Group".
- **Start from defaults, change later** (Yahoo's copy settings, OfficePools' defaults, Sleeper's "start simple"). Avoid ESPN's
  settings frozen once submitted.
- **Length in the player's words** (Yahoo's "through the playoffs?"; OfficePools ends at the regular season unless changed).
- **Three to five short asks, rules optional** (Yahoo, ESPN; FanDuel three fields).
- **One invite link at the end, carrying everything** (Yahoo Draft with Friends, Splash, Kahoot); avoid group IDs and passwords.
- **Made inside the group that exists** (WhatsApp and Discord polls are posted to the chat).
- **Show what you made before it's final** (Pick6's review; prediction apps' sheet before confirm; WhatsApp's 15-minute edit).
- Avoid: location first (RunYourPool), fees on every card, jargon ("lock/unlock group"), no renew.

**Stats while picking** (PrizePicks, Underdog, DraftKings, FanDuel, Sleeper, ESPN, Yahoo, Kalshi, Polymarket, Splash):
- **None of them runs a numbered question flow**; they're lists with a **tray of your picks fixed at the bottom**, so coming back
  is never lost. A sheet that goes question by question has to design the way back itself.
- **A stats overlay opened on the question's stat** (Kalshi's Season Leaders: both teams' leaders side by side, by stat, with bars)
  is the only quick answer to "who leads in X". It covers the question, so it needs "Back to Q3", not an X.
- **Pick inside the stats** (Splash's player card takes More/Less on every stat): no need to go back to pick.
- **One or two numbers on each option** (PrizePicks' "hit in 4 of the last 5"; DraftKings' "% of bets") cut how often anyone peeks.
- **Last five as bars against the average** (PrizePicks' research card).
- **A toggle that swaps in place** (DraftKings' "Odds | Stats & Trends", Polymarket's "Market | Standings").
- TV: fantasy Survivor sites already keep confessionals, challenge wins and votes against: the same shape as a leaderboard.

## Job 1: making a game

**The page's one job:** from a game you care about to friends playing, in one tap for the shortest game and three for any other.

**Three ways in, one sheet:**
1. **A side's pill on any game card** (Round 1): the call starts the one-game Pick'em, as Kalshi does. No sheet.
2. **Start a game on** a game or series sheet (Round 1): opens the Make sheet with that length chosen.
3. **Start a game** on the league's page: opens the Make sheet at its shortest length.

**The Make sheet** (one screen, never a wizard of steps):
1. **The name, building as you choose** ("Broncos at Steelers · Prop sheet"), the game's three descriptors (A4).
2. **Three dials, each showing its default:** How long (the ladder, shortest first) · Whose players (from the length) · The game
   (Pick'em). A dial opens in place; the others stay.
3. **The game, shown not described:** each game type is a tile with a moving miniature of how it plays (two pills filling, a
   sheet of questions, a hand of player cards, a grid of squares), simplest first; the season-long league last, plain.
4. **A preview of what friends get:** the first questions as they'll see them.
5. **One button: Start and make my picks.** It drops you straight into the sheet (the first pick is part of starting). The game is
   posted to the couch's room for this league; Copy link sits under the toast.
- Everything in the Make sheet stays changeable until the first lock (Sleeper's "change later"); the sheet says so.

**Left out:** a step counter, a separate invite step, a rules page before starting (Manage this game holds them), the gallery's
48 bases for a sport (they stay behind "More kinds of game").

## Job 2: the sheet, with stats a tap away

**The page's one job:** make each pick with the numbers you want, without losing your place.

**Structure:**
- **The question, one at a time** (the user's flow), with its options. Each option carries the one number the question is about
  (a running back's yards a game and his last game; a castaway's immunity wins), so most picks need no peek.
- **Your sheet, fixed at the bottom:** a segment per question (filled when picked), "2 of 5", and Lock. A segment jumps to its
  question. It never leaves the screen, in the question or in stats.
- **Stats, one tap:** a **Pick · Stats** switch at the top. Stats opens **on this question's stat** (Q2 "most rushing yards" opens
  Rushing, sorted by yards a game, this game's two teams). Any stat is one chip away (Passing, Rushing, Receiving, Scoring, Team;
  MLB: Batting, Pitching; a show: its own stats by its own words). Any column sorts. "This game · Whole league" widens it.
- **The way back:** the switch's Pick side names the question ("Q2 · Rushing yards"), and your place in stats is kept when you go
  back and forth (the chip, the sort, the scroll).
- **Pick from stats:** a row that's an answer to this question has a pick ring; tapping it picks, and the pick flies into your
  sheet's segment. Rows that aren't answers (a lineman for rushing yards) have none.
- **A player's card:** a row opens a sheet with their last five games of that stat as bars against their average (PrizePicks),
  season line, injury; "Pick him for Q2" when he's an answer.
- **Review:** after the last question, every pick on one screen, each editable, then Lock (Pick6's review).

**Shows, the same parts:** a show's sheet ("Who wins individual immunity?") opens Stats on the show's stat for that moment
(Won the Immunity challenge), the cast grouped by its own groups (tribes, in their colours), the show's stats as chips. A
game's points never appear there (the user's rule: a game's scoring lives inside the game). Only what you've seen counts
(guard.ts seenThrough), so stats never spoil.

## The drill tree, with verdicts

| Level | Question people bring | Today | Verdict |
| --- | --- | --- | --- |
| Start a game (sports) | What can we play on this? | Gallery step 1 of 3, then rules | **Restructure**: one Make sheet, three dials, preview, start into picks |
| Game type | What is it like to play? | Tiles with a line of words | **New display**: moving miniatures of play |
| After start | Are my friends in? | "Tells the couch" | **Restructure**: posted to the room, Copy link, straight into your picks |
| The sheet | What do I pick? | All questions on one long page | **Restructure**: one question at a time, your sheet fixed at the bottom |
| An option | Who's likely? | A stat table for player questions only | **Keep and extend** (the table's ranking works, props-table round): one number on every option |
| Stats | Who leads in X? | None in the sheet | **New screen**: the Stats side, opened on the question's stat |
| A player | How has he been lately? | The athlete sheet | **New display**: last five bars against the average, pick from the card |
| Review | Is my sheet right? | Save under the page | **New screen**: every pick, edit, Lock |
| A show's sheet | Who's likely to win this? | Faces | **Restructure**: the same Stats side, the show's own stats |

## Returns

- Pick · Stats keeps each side's place. A segment of your sheet jumps to its question from either side.
- A player's card closes to the stats row it opened from. Picking from it returns to the question, picked.
- Back from the sheet keeps every pick (saved as you go; nothing is lost until Lock or the game's lock).

## Build steps it needs

| # | Step | Tag |
| --- | --- | --- |
| 1 | League-wide player stats by category, sortable (ESPN's by-athlete statistics: the NFL's 564 offensive players, MLB's 667 hitters and 875 pitchers for 2026) | Small add (a new read) |
| 2 | A player's game log for the last-five bars (ESPN's gamelog; the app already keeps box scores of followed games) | Free for kept games; Small add for the rest |
| 3 | Team season stats beside a who-wins (ESPN's summary: points a game, yards, allowed) | Small add |
| 4 | Saving picks one at a time as they're made (today a sheet saves on Save) | Build |
| 5 | The Make sheet: dials, live name, preview; a started game posted to the league's room with a link | Build (screens; the room exists) |
| 6 | Game-type miniatures (one per type, as data: the types are the gallery's bases) | Build (UI) |
| 7 | A show's stats by moment, seen-through guarded, in the sheet (season-stats.ts already counts them) | Free (a new place to show them) |

## Open questions

1. A one-question-at-a-time sheet, or a list of questions with the same fixed sheet tray? (The research leans list; the user
   described one at a time.)
