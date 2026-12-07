# A sports league's results and your picks record: the page spec

## The job

A league's Games tab answers two questions it can't answer today:
- **How did each game go for me?** For each finished game: what I picked, whether it was right, the points, and against the couch,
  who won.
- **Am I any good at this?** Across the season: how often my picks are right, which kinds of pick I'm good at, how the teams I back
  do for me, and how it's trending week by week.

Production's Week 13 Games tab (the user, 2026-12-06) lists five finished games under two matchups, each `Just you · Ended`. Not one
says a pick, a score or a result: "even tho I see the games I don't know the results. Did I win, lose, my picks?"

## The people and their moments

- **Joanna (forgets).** Monday lunch, she opens the NFL league for the first time since Sunday. She wants a yes or no for each game
  and her points, with no arithmetic and no tapping into each game.
- **Andrew (drives by).** Sunday 4:15, the early game just ended. He glances at the Games tab: did his Over hit? One look at one row.
- **Conor (tinkers).** Tuesday. He wants to know whether he's better at winners or at over/unders, whether picking his own Eagles is
  costing him, and whether his last four weeks beat his first four. He'll read a table and a chart if they're there.
- **The sports-shy member.** Plays a week's Pick'em with the couch, follows nothing. Needs the result in words, never a stat to decode.

## Familiar apps, and what's borrowed

- **Sportsbooks (DraftKings, FanDuel): My Bets, Open and Settled.** A settled slip leads with its outcome (Won, Lost, Push), then
  the selection, then the final score beside it. Borrowed: the outcome first on each row, the selection named, the final score on
  the matchup, and Push and Void kept apart from wins and losses.
- **Pick'em apps (ESPN Pigskin Pick'em, Yahoo, CBS):** a week reads as a record (`9-5`), the season as a record and a percentage,
  each game with a check or a cross on the picked team. Borrowed: right–wrong as the record's form, the percentage beside it, a
  week as one line.
- **Bet trackers (Bet Journal, BetLog, Betty, Sharp):** win rate broken down by bet type and over time, with charts. Borrowed: the
  breakdown by kind and the week-by-week chart. Left: profit, ROI and units. Points aren't money.
- **This app's own shows:** Round 3's Finished games page (`ArchivePage`, docs/design-round/round3-short-games-spec.md): a record at
  its head, kind chips with each kind's count, results grouped by when, opened from one row at the foot of the Games tab. The
  sports twin follows it, so a person who plays both finds it in the same place.

## Situations that change the page

| Situation | What it changes |
|---|---|
| Results open (scores shown, caught up) | Every row shows its outcome; the record counts it |
| Scores hidden (Hide sports scores), a final not seen yet, behind live on your own clock, a recording | That game's rows say `Result held` and its matchup no score. No colour, mark or points hint at the outcome. The record leaves it out and says how many are held |
| Final, not settled yet (a stat waiting, a call the bot or the couch settles) | `Settling` on the row; not in the record |
| No pick made | `No pick`; not in the record's right or wrong; the record counts it as missed |
| Push (the total hit the line), called off, a question voided | `Push` or `Called off`; neither right nor wrong |
| Shared with the couch | The place first: `You won`, `Tied with Riley`, `Riley won · you 2nd`; then your picks |
| One question (who wins, over/under, yes/no, a choice, a call) | Your answer named, with its mark: `Bucs ✓ +1`, `Over 44.5 ✗` |
| Many questions (a call sheet, a betting pool, a week's Pick'em) | `4 of 6 right · +9` |
| A pick of a player (Most yards: pick one) | The player named, with the mark |
| A draft of players, Squares | No pick is right or wrong: the place and the points only. Not in the picks record; in With the couch when shared |
| A longer game still running (a week's Pick'em mid-week) | Its row keeps its next time and adds `6 of 9 right so far` |
| Nothing finished yet | No record and no results section |
| A season's worth finished (60+ games) | The tab shows the newest game day's results; the rest live on Your picks, by week, a page at a time |

**The five lenses.**
- **Own pace:** a result is held per game, by the same rule that holds its score (useGameScore). The record counts only what's open
  to you, so it never moves before you've seen the game.
- **Shared draft and exclusive draft:** a draft has no picks to be right about. Its result is a place and points, counted in With
  the couch, never in the picks record.
- **Stages:** a week's Pick'em is a game of games. Each of its games' picks counts on its own in the record, and the week is one
  row (`9 of 14 right`), never fourteen.
- **Spoilers:** a held result shows nothing that implies the outcome: no green, no grey-out of the losing side, no points.

**The flavors.** This is the sports twin of the shows' Finished games. Competition shows keep their record of firsts (most of
their games are against the couch, by place). The picks record is universal: any game of questions grades each answer right or
wrong, so a show's prediction games could carry it later. That's out of scope here.

## The drill tree

| Level | Questions people bring | Data held today | Today | Verdict |
|---|---|---|---|---|
| **Games tab · Finished** | Did I win? What did I pick? | Each game's graded answers (answers.ts `verdict`, `mine`, `people[].earned`), the matchup's final | `2 finished` fold; rows `Just you · Ended` | **Restructure**: a results section, each row its outcome; the record line at its head |
| **A matchup's head** (finished) | What was the score? | sports_events' final, the week's read | Teams' marks, the matchup, `Final` | **Repaint**: the final score in place of the word `Final` (held when held) |
| **A game's row** (finished) | Was I right, and what's it worth? | as above | name, `Just you · Ended` | **Restructure**: the kind, then the outcome line (your answer, the mark, points; the place when shared) |
| **The record line** | How am I doing overall? | the same, over every finished game in the league's season | none | **New display**: `Your picks: 23–14 · 62%` and the last weeks as a strip; a door to Your picks |
| **Your picks** (pushed over the tab, as Finished games is for a show) | Am I good? At what? With which teams? Getting better? | the same | none | **New screen**, below |
| · its head | My record | | | right–wrong, the percentage, points, the current run (`3 right in a row`), missed |
| · By week | Am I getting better? | | | **New display**: a bar per week on one scale, right and wrong stacked; tap a week to list it |
| · By kind | What am I good at? | game names (sportsListName's kind) | | **New display**: a row per kind, a right–wrong split bar on one scale, the record and percentage |
| · Your teams | How do my teams do for me? | each pick's side (a team id), the couch's follows | | **New display**: a row per team you've picked, most picked first: its mark, `picked 6 · 5 right`; your followed teams marked `Your team` and kept in even when picked once |
| · With the couch | Do I beat my friends? | each shared game's places (season-games.ts archivedOf's table) | | **New display**: shown only with a shared finished game; Round 3's split bar per person (you ahead, level, them ahead) |
| · Results | Which games? | | | The finished games by week, newest first, each matchup's head and its rows as on the tab; filtered by a week, a kind or a team tapped above, with the filter named and one tap to clear it |
| **A game's page** (finished) | Why? Who picked what? | the result section, the couch's picks side by side | `+1 · Bucs won 24–17: you called it`, the picks with ✓ | **Keep**: it already answers why and shows everyone's picks; the list was the blind spot |
| **A week's Pick'em page** (finished) | Which did I miss? | each game's verdict (`each`) | the week's picks | **Keep** for this round; its row and record count its games |
| **This week tab's matchup foot** (`You're playing Pick'em (Chiefs)`) | Did my pick hit? | the same | the pick, no outcome | **Repaint** (ripple): the pick carries its mark once the game is final and open |

Every number on Your picks opens the results filtered to it (a week's bar, a kind's row, a team's row): every stat is a door
(game-data-display-intent, 2026-11-16).

## The content, in rank order

**The Games tab** (sections in order; the order of the first view is PFD's):
1. Live now, Coming up, Longer games: as today, a longer game adding `N of M right so far`.
2. **Results** (renamed from `N finished`): the record line, then the newest game day's finished matchups open, each head with its
   final score and its rows with their outcomes; then `All results` (the door to Your picks) when there's more than that day.
   - The newest game day stays open whatever else is on: it's the answer people came for after a game. Older days live on Your
     picks.

**Your picks** (pushed over the tab, `back` to Games), in order:
1. The head: `23–14`, `62% right`, then `+41 points · 3 right in a row · 2 missed`; `2 results held` when any are.
2. By week.
3. By kind.
4. Your teams.
5. With the couch (only when there's a shared finished game).
6. Results, by week, a page at a time (`Earlier weeks`).

**A finished row's outcome line**, by the game's shape:
- one answer: `[answer] ✓ +[points]` or `[answer] ✗`; a held one `Result held`;
- many answers: `[right] of [answered] right · +[points]`;
- shared: `You won` / `Tied with [name]` / `[name] won · you [place]` before it;
- none of yours: `No pick`; a push: `Push`; called off: `Called off`; waiting: `Settling`.

The mark is a glyph with words for a screen reader (`right`, `wrong`), never colour alone.

## Flows and returns

1. **Joanna, Monday.** The NFL league opens on This week; she taps Games. Results is in the first view: each of Sunday's games with
   her pick and a ✓ or ✗. She reads `Your picks: 9–5 · 64%` and leaves. No taps beyond the tab.
2. **Andrew, mid-afternoon.** Games tab: the early game's head says `Panthers 17 · Bucs 24`; his row says `Over 44.5 ✗`. A tap on
   the row opens the game's page, its result and the couch's picks. Back returns to the tab where he was.
3. **Conor, Tuesday.** He taps the record line: Your picks opens over the tab. He reads By kind (Over/under 5–6), taps it: the
   results list narrows to over/unders, the filter named at its head with a clear. He taps one: its game page. Back: Your picks,
   still filtered. Back again: the Games tab.
4. **Hide sports scores on.** The tab's Results rows say `Result held`; the heads have no score. The record line counts only what's
   open (`Your picks: 4–2 · 3 held`). A game's page keeps its own Show score.
5. **Nothing finished.** No Results section, no record line; the tab is as today.

## What's left out, and why

- A record across every sport, on the hub: this is one league's page; the hub stays light (couch-shielded-from-sports).
- Past seasons: one season is what the data holds today.
- Profit, ROI, units, odds beaten: points aren't money, and the round's frame rules out a sportsbook's pressure.
- A notification when a result lands: a separate surface (results-early-final's pushes), later.
- The couch's record leaderboard: With the couch says you against each of them; a ranking belongs to a game's own standings.

## Guardrails

- No pressure after a loss: no "win it back", no suggested next pick on a ✗, no streak that warns it will end. The run is a
  fact (`3 right in a row`), shown only while it's at least 3, never a push or a badge to keep.
- Losses show as plainly as wins; the record never hides a kind or a week that went badly.
- A held result never leaks through a total, a colour, an order, or a count that moved.

## Open questions

- "The performance of my teams": the teams you back in your picks (built as `Your teams`, your followed teams marked), or your
  followed teams' own win–loss records?
