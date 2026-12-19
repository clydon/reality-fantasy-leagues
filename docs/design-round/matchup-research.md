# The matchup screen: how the established apps do a game's page (piece 1's research, 2026-12-19)

Rendered at 390 px with a browser on public pages (ESPN, theScore, Yahoo Sports) at 3 AM ET on a Saturday, so no game was live: the
live state is unseen. [V] seen on a rendered page; [D] described by a help page or review. Patterns, never looks.

**Section order**
- ESPN before kickoff [V]: header (records, the spread, network), tabs (Gamecast, Preview, Odds, Tickets), a video, a story, a fan poll;
  the Matchup Predictor about 1,100 px down; then Season Leaders, Odds, Tickets, Injury Report, Last Five, Standings, News.
- ESPN final [V]: header (score, records, Final), tabs (Gamecast, Recap, Box Score, Play-by-Play); highlights and the recap first, the
  line score at about 740 px; then plays, Game Leaders, Probabilities, Team Stats, a poll, Odds, Standings, News.
- theScore [V]: two tabs (Matchup, Recap once final), one scroll. Before: date, network, teams with records; Top Performers (season);
  Offensive and Defensive Stats; Team Comparison (Record, Away/Home, Streak); the previous meeting. Final: score, line score and the
  scoring summary all in the first view; then Top Performers, Team Stats.
- Yahoo [V]: records, time, network and the line in the header; before: a video, headlines, Stat Leaders, Odds, Injuries, Team
  Comparison, Recent Games; final: drives grouped by quarter, one line each, then leaders and win probability.
- Apple Sports [D]: a game card; swipe left and right between games, down to leave; a Stats tab; a drive tracker; odds can be
  switched off.

**Team stats** [V]: ESPN shows 8 rows (Total Yards, Turnovers, 1st Downs, Penalties, 3rd Down, 4th Down, Red Zone, Possession), then a
flat 25; each row value | label | value over one bar split in proportion, the away side hatched in its colour. Yahoo before kickoff:
6 per-game rows with each side's league rank ("7th"), an Offense / Defense toggle. theScore: 5 rows each for offense and defense with
ranks; rate stats split by rate.

**Line score and leaders** [V]: a 1 / 2 / 3 / 4 / T grid, about 110 px, right under the score (theScore, ESPN). Leaders one row a
category, away's player left and home's right, label centred (ESPN: Passing, Rushing, Receiving, Sacks, Tackles; "Season Leaders"
before kickoff).

**Picks**: ESPN's game-page poll [V] shows bare buttons and a countdown before, percentages only after. Yahoo [D]: "Tap the team you
think will win" on the game page. Sleeper [D]: change until each game's start. PickWho [D]: who picked whom after the lock. Splash [D]:
some pools show picks openly, others hide them until results.

**Win probability** [V]: ESPN's predictor before kickoff is two big percentages around a ring ("According to ESPN Analytics"); after,
a line through the quarters with a readout. ESPN adds Cover probability (a betting measure).

**What it means for us**
- One scroll whose top changes with the moment (theScore; ESPN's default tab): before, kickoff, your pick, who's favoured; live, score,
  clock, last play; final, score and line score. No tabs needed at our depth.
- The split bar in the teams' colours, numbers at the ends, label centred (ESPN, the user's reference); about 3 to 5 rows first.
- The predictor as one sentence and one bar, whole numbers ("Giants, about 3 in 5").
- Leaders as facing pairs, three categories.
- Avoid: odds in the header, odds tables, cover probability, tickets, video and news pushing the game down, 25 flat rows, decimals.
