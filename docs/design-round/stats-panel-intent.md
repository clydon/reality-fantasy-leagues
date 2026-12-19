# The stats panel and the watch along's Stats tab: the page spec (piece 3b, Intent)

## 1. The job
Say who is likely to win, how the game is going or how it went, as two teams' numbers read across: three rows for anyone, every
number a tap away, and nothing past what the person has chosen to see.

## 2. The drill tree
| Level | Door | The non-fan asks | The sweat asks | Data that exists | Today | Verdict |
|---|---|---|---|---|---|---|
| 0 The panel | The matchup screen, in place of Favoured, Going in, the line score and Team stats; the watch along's Stats tab | Who's likely to win, who's winning, how did it go | The season against this game; his pick's team against the other | The line (game-line.ts); ESPN's box (matchup-game.ts); the plays at your moment (GameState.lines, score); schedules (pick-matchup.ts); ESPN team statistics (new read) | Five blocks in three orders on the matchup (insight.tsx); nothing in the watch along | **Restructure**: one part, a head, three rows, View team stats, two team doors |
| 1a View team stats | Its control under the three rows | Nothing: three rows answer her | Every number, grouped | 16 football box rows; the season's (new); at your moment, what the plays count | "All team stats" in place, the game only | **Keep in place** (the user: "an expandable section"); **new display**: live and final, each row's season figure under the game's |
| 1b A team's players | The panel's two doors, "Giants players", "Bills players" | Who's on it, who's good | Who's hurt; every player's line; his own players | ESPN roster with injuries (pick-matchup.ts roster(), cached a day); season lines (leaders.ts); Sleeper projections (NFL); the box's players; st.lines at your moment; the Players card's table (stats-table.tsx) | Four hurt plates a team in a More; the watch along's Players card, both teams (W3) | **New screen**: a sheet, one team's players for this game |
| 2 An athlete | A player row; a leader | Who is he | His last five against his average; his season | Player log (usePlayerGames), headshot, number | PlayerSheet | **Keep**: it already graphs the last five against the average and opens on the column it came from; it gains a held state (section 7) |
| Leaders | Their own section after the panel | Who's doing it | Each side's best passer, rusher, receiver | The box (game), ESPN's summary (season going in), st.lines (your moment) | Season leaders in Going in; Leaders so far; Game leaders folded | **Keep** ESPN's mirrored pairs (matchup-research.md), out of the panel; before kickoff, off the screen (section 4) |
| Injuries | The team sheet's top; a status tag wherever a player shows | — | Is anyone big out | The roster's injury report; in-game statuses (live-status.ts) | A More fold, four plates a team | **Restructure** into the team sheet |
| The team's season | The team sheet's head, "Giants' season" (matchup only) | Are they good | Form, margins, every meeting | Schedule, standings | The team page; no door from the matchup | **Keep** the team page; the door is new |

## 3. Per situation
**The panel's shape, every state:** a head (one display), three rows (split bars), View team stats, then the two team doors, each with
its mark, on its own side as the bars read (away left, home right). No score, records or names of its own: the hero and the watch
along's header say them once. **Row 1** is the forecast against the score; **rows 2 and 3** are the sport's two lead stats, the same
slot before (a game this season) and after (this game), so the season and the game read in one place. Football's: Total yards and
Turnovers. A sport with no box map: points scored and allowed a game before kickoff (schedules give every sport), nothing after.

| Situation | Head | Row 1 | Row 2 | Row 3 | Below |
|---|---|---|---|---|---|
| Before kickoff, shown | Each team's chance to win (lead split) | Projected score | Yards a game | Turnovers a game | View team stats (the season): Offense, Defense, Discipline |
| Before kickoff, shield holding records | The chance | Projected score | One held row in place of rows 2 and 3, carrying the one Show (the shield's: the hero's records, the season rows and the team sheets' season lines together, as today's records Show) | | View team stats draws after the Show |
| Live, shown (matchup; watch along at live) | The line score | On pace to score | Total yards | Turnovers | View team stats (this game); Leaders so far |
| Final, shown (and the watch along at the end) | The line score | Projected and scored, each side's score with its projection beside it ("Projected 24 · Scored 27"), the bar split by the score | Total yards | Turnovers | View team stats; Game leaders, folded to one row |
| Held after kickoff (matchup) | None | Projected score | One covered row (the still hatch), no control of its own | | Nothing more: the screen's Show the score, under Watch along, is the one Show and leads |
| Watch along, your own clock behind live | The line score to your moment: quarters reached, the one you're in so far, the rest dashed | On pace at your moment | Total yards from the plays reached | Turnovers from the plays reached | View team stats: only rows the plays count; Leaders so far at your moment |

- **View team stats, football.** Before kickoff (the season going in): Offense: points a game, passing and rushing yards a game,
  first downs, 3rd down %, red zone %, time with the ball. Defense: points allowed a game, yards, passing and rushing yards allowed,
  sacks, takeaways. Discipline: penalties and their yards a game. Live and final: today's 16 box rows (matchup-game.ts FOOTBALL) less
  the lead two; Passing and Rushing yards move to Offense; Turnovers' parts (interceptions thrown, fumbles lost) stay in Defense.
- **The matchup screen's order.** Before kickoff: hero and pick line, the panel, More picks, the games it's part of, Watch along's
  quiet row. Live: hero, Watch along, the last play, the panel, Leaders so far, More picks, the games. Final: hero, More picks'
  outcomes, the panel, Game leaders, the games, Every play. Held: hero, Watch along and Show the score, More picks, the panel, the
  games. The matchup never runs your own clock: behind on it, the matchup is held, and Watch along is the way to your moment's numbers
  (one clock in one place; the matchup would otherwise read the whole play log to agree with the phone's clock).
- **The watch along at your moment.** The rows come from the plays you've reached (GameState.lines summed by team, the PEN and TMO
  kinds): passing and rushing yards, sacks, interceptions, lost fumbles, penalties. Box-only rows (first downs, 3rd and 4th down, red
  zone, yards a play, plays, time with the ball) draw once your clock reaches the end, when the box is yours. Turnovers counts the
  lost fumbles the plays carry (FUML is `partial` in football.ts, about 9 in 10 live: BACKLOG 302); the end replaces it with the box's.
  On pace uses playedAt at your last play. At live the Stats tab reads the box, as the matchup does.
- **A team you picked.** Your team's door carries the Yours mark (DESIGN.md: the white rule). Nothing else changes: the bars stay
  even-handed in both teams' colours and never reorder. Picks that differ across games mark neither (the hero says it). No pick: plain.
- **Basketball (no box map).** Head: the line score in the league's periods (regulationOf: four quarters, two halves in men's
  college); before kickoff the chance and projected score (the line covers basketball) and points scored and allowed a game; live,
  On pace alone; final, Projected and scored alone. View team stats does not draw (nothing to open). The team doors open the sheet
  with the sport's own chips where its player stats are read (the watch along's plays, every sport); the matchup's live box players
  wait for the sport's box map, as its team stats do. Baseball and soccer have no game clock: no On pace.

## 4. What leaves the panel, and why
- **The last five**: off the matchup. The hero's record says the season in words; the team page's season bars hold every game by
  margin, a tap from the team sheet's head. Five W/L squares are a second record to decode for the non-fan.
- **The season's leaders before kickoff**: off the screen. They head each team sheet, and More ways to play already shows the same
  two faces with their season yards as answers. Live and final the leaders stay a section after the panel (players, not team stats).
- **Injuries**: into the team sheet's top, Out first; a hurt player shown anywhere (a leader, an answer, a row) carries his tag.
- **The last meeting**: off the matchup. Most pairs don't meet in a season, the one meeting is weeks old and a result under the
  shield, and the team page's Against view already lists every meeting.
- **Projected score while live**: dropped; On pace is it, updated. It returns at the final beside the score.
- **Points a game and allowed a game** (football): first in Offense and Defense. Passing and Rushing yards: Offense.
- **The last play**: stays on the matchup above the panel (it is the feed's, not a number); in the watch along it is Plays'.
- **Never in the panel**: odds, the total as a betting line, betting words (game-line.ts), a live win-probability line.

## 5. Return paths
- **View team stats** opens in place: the rows drop in under the three, the control at their foot says Fewer team stats, and closing
  brings the view back to the three rows. Not a history entry: Back leaves the page, never the fold (Next 16 keeps no replaceState:
  held in memory). It stays open through a sheet and back, and per tab in the watch along.
- **A team's players** is a sheet over the page or the watch along. Swipe down or Back closes it to the panel as it was, scroll kept.
- **An athlete from the team sheet** replaces the sheet's body (PlayerSheet's `back`): "Back to the Giants" returns to the list at its
  chip and scroll; swipe down closes both to the panel. **From a leader**: PlayerSheet over the page; closing returns to it.
- **The team's season** (matchup only) closes the sheet and pushes the team page; Back returns to the matchup at its scroll, the panel
  as left. The watch along's team sheet has no such door: leaving a game you're watching is the close button's.
- **In the watch along** the clock runs on under any sheet; its numbers advance with your moment.

## 6. The Stats tab in the watch along
- **Tabs, Plays · Stats, pinned at the top of the top pane** (under the game-so-far bar and the field strip), the game page's
  connected strip. **Plays** is today's pane whole: the Players card pinned first (W3, the user's Round 7), calls, your games, the
  Recap at the end, the feed. **Stats** is the panel, Leaders so far and the two team doors.
- **Plays opens first, every time the view opens**: it holds your picks and what the couch is doing, and the Recap at the end. The
  tab you pick is kept for that game through the visit. Nothing switches the tab by itself, with one exception the person makes: a
  call's line in the chat opens Plays and brings its card into view (SHOW_CALL). While you're on Stats, a call waiting on you puts the
  due dot on Plays; no other dot, count or badge on either tab.
- **The chat below keeps everything**: the couch, Reddit's lines, the input, its filter, the call lines, the seam and its drag. The
  strip sits inside the top pane, so the seam resizes both tabs.
- **No tabs** while Watch from is choosing or Welcome back holds the game: the choice alone, as today.
- **Rejected:** Stats as a section. The feed runs to 80 plays, so a section after it is out of reach, and one before it pushes the
  live plays out of a pane about 390 px tall; as a fold card, a 16-row table sits inside a stack of one-line cards. Your games above
  both tabs: with three games folded, Stats would start about 200 px down a 390 px pane.
- **The team sheet repeats the Players card's table for one team** (the same stats-table view, Who set to the team, When to This
  game at your moment); the card itself stays as built.

## 7. Spoilers and dark patterns
- **Results, held:** a score, a line score, On pace (it uses the score), a game stat, a leader and who leads, a game line, the order
  a list sorts in by any of them, a record, the last five, a season average, a season line, a meeting. **Not results, shown:** the
  chance, projected scores, players' projections, the pre-game injury report, the roster itself.
- **Before kickoff under the shield**, season numbers draw nowhere (panel, team sheet, athlete) until the one Show; the team sheet
  sorts by position, then projection.
- **Behind on your own clock**, nothing counts past your moment: no overtime column until you reach it, no box-only row before the
  end, no in-game status before its play, and season figures are the season going in (taken before kickoff, or this game's box taken
  out) so a moved average can't tell the final. The athlete level opened from a game you haven't finished counts nothing from it
  (PlayerSheet's `hide`).
- **Held after kickoff**, the team doors and Leaders don't draw; the covered row has no control, so the screen keeps one Show.
- **Dark patterns:** the panel has no yellow and no call to act; View team stats is never gated; no tab nudges with dots for
  changes; no betting words or odds; a pick never reorders or lights the bars.

## 8. Open choices for the user
None: each choice above falls inside the rules (DESIGN-PROCESS.md, "What wins when they disagree"), and the Players card stays as
the user's Round 7 set it.
