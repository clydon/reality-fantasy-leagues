# Round e3x, part 2: the one game while it's played (BACKLOG 471, 10 to 12)

The review's halftime finding: the game page at halftime was the page before kickoff, pixel for pixel. No score, no quarter, no
stat lines, and nothing on the Games tab or Home. It wasn't worth opening on the couch.

## Intent: the job and the situations

**Job at halftime:** "How are we doing right now?", answered in one glance, without telling anyone a score they're holding back.

| Situation | What they get |
|---|---|
| Live pace, score shown (Show the score, a reveal, or Show sports scores on) | Points so far: their place, each total, each player's stats, the game's score and clock |
| Live pace, score held (the spoiler shield's default) | The game's card says Score held, with Show the score and Watch along. Every total is a dash: "Held: show the score to count the points as it goes." |
| Own pace | The game's card as the shield holds it. Totals are dashes: "Points come in when you show the result after the game." |
| Before kickoff | The game's card with its kickoff and "Watch along from kickoff", in the place of "Starts · Game 1 · Airs" (which repeated the kickoff) |

## PFD: the first view at 390

1. The game's name (its introduction folded away once the teams are drafted and the game is on).
2. Your place: "3rd of 4 · 19.1 pts so far · 3.7 behind Fan".
3. The game itself: "Live · 3rd quarter, 7:52", BUF 14, NE 24, and the watch along.
4. Standings so far, then your team, each player with what scored ("2 pass TDs · 35 rush yds · 64 pass yds").

Your place comes before the score. The TV shows the score, and the page's own news is how your three are doing.

## Impeccable: the parts reused

- `SportGameCard` (sports/sport-game-page.tsx) as it stands, plus one button in its held state.
- The table and Your team as they are: totals to one decimal, a second line under each player.
- No new colour.
- On the Games tab, the row's existing `so` words.
- On Home, one connected card under Scores in the strip's own card style.
- Colours: the page's look (people-look.tsx), now on a sport's page and in every face stack. Two seats that share a first letter
  get two letters.

## Left open

- Own pace live points.
- The joins folded into one notice, and the kickoff and halftime pushes.
- The held hero line.
- Positions as lineup slots, and a captain (new game shapes).
