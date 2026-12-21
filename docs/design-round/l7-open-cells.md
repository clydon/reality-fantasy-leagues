# Lane 7: the open cells of the 14 kept tiles

Written by `node scripts/game-types-grid.js open` from tools/game-types/catalog.cjs (the statuses) and tools/game-types/tiles.cjs
(each tile's modules, and the modules its folded options add where they show differently). Shows only: sports cells are the
sports lane's. A cell is a module's at one view and one state; one shared by several tiles is listed once, under the most played
tile that draws it. P partly built, D designed, M missing. The thin views come first, then the tiles most played first.

Open: 543 cells (355 missing, 188 partly, 0 designed). Rerun after every part.

| View | Modules with an open cell |
|---|---|
| Bell + push | 32 |
| Reveal's game slide | 27 |
| Home plate + strip | 30 |
| Watch along: chip + row | 24 |
| Watch along: its door | 26 |
| Games sheet row | 27 |
| Tonight's card | 28 |
| Game page | 31 |

## Bell + push

| First tile | Module | Open states | Also drawn by |
|---|---|---|---|
| Fantasy league | Lineup (`lineup`) | before **P**, mid **P**, final **P**, end **M** | Head-to-head league; Salary cap |
| Fantasy league | Points race (`points-race`) | before **M**, mid **P**, end **M** | Survival pool › Picks for points; Prediction sheet; Outlast; Best ball; Confidence picks; Betting pool; Salary cap; Out of a hat; Rotating host; Season predictions; Secret Traitors |
| Fantasy league | Left on the bench (`bench-left`) | mid **M**, final **M**, end **M** | Head-to-head league |
| Fantasy league | Why it scored (`point-why`) | mid **P**, final **P** | Outlast; Head-to-head league; Best ball |
| Fantasy league | Waivers (claims) (`claims`) | mid **P**, final **P** |  |
| Fantasy league | The draft board (`draft-board`) | before **P**, draft **P** | Outlast; Head-to-head league; Best ball; Salary cap; Out of a hat; Secret Traitors |
| Fantasy league | Before the start (`before-start`) | before **P** | Survival pool; Prediction sheet; Outlast; Head-to-head league; Best ball; Confidence picks; Betting pool; Salary cap; Out of a hat; Rotating host; Season predictions; Together vs the show; Secret Traitors |
| Fantasy league | The win / end card (`end-card`) | end **M** | Survival pool; Prediction sheet; Outlast; Head-to-head league; Best ball; Confidence picks; Betting pool; Salary cap; Out of a hat; Rotating host; Season predictions; Together vs the show; Secret Traitors |
| Fantasy league | The draft card (`draft-card`) | draft **P** | Outlast; Head-to-head league; Best ball; Salary cap; Out of a hat; Secret Traitors |
| Fantasy league › Knockouts | The cut and the playoffs (`cut-line`) | mid **M**, final **M**, end **M** | Head-to-head league |
| Fantasy league › Knockouts | Lives and still in (`still-in`) | before **M**, end **M** | Survival pool › Last one standing |
| Fantasy league › Team battle | Couch teams (`teams`) | before **M**, mid **M**, final **M**, end **M** |  |
| Fantasy league › Race to a target | Race to a target (`race`) | before **M**, mid **M**, final **M**, end **M** |  |
| Fantasy league › A season of mini-games | Stages (`stages`) | before **M**, mid **M**, final **M**, end **M** | Fantasy league › Two halves; Fantasy league › A redraft on a shake-up |
| Survival pool | Pool pick (`pool-pick`) | before **P**, end **P** |  |
| Survival pool | Streak ladder (`streak`) | before **M**, end **M** |  |
| Survival pool › Last one standing | Extras left (mulligan, buyback) (`extras`) | mid **M**, final **M** |  |
| Survival pool › Picks for points | Fresh picks (`fresh-picks`) | before **P**, mid **P**, end **P** |  |
| Survival pool › Weekly goals | Objectives (`objectives`) | before **M**, mid **M**, final **M**, end **M** |  |
| Survival pool › Weekly goals | Weeks won (`weeks-won`) | before **M**, mid **M**, final **M**, end **M** |  |
| Survival pool › Head-to-head picks | Head to head (`head-to-head`) | before **M**, mid **M**, end **M** | Head-to-head league |
| Prediction sheet | Your answers against the results (`answers`) | before **P**, final **P**, end **M** | Confidence picks; Betting pool; Rotating host |
| Prediction sheet › The show's calls | Calls through the episode (`live-calls`) | mid **P**, final **P** |  |
| Prediction sheet › Over or under | A line and where it stands (`live-line`) | mid **M** | Season predictions › The order they go |
| Outlast | Your team (whole roster) (`team-roster`) | before **M**, mid **P**, final **P**, end **M** | Out of a hat; Secret Traitors |
| Outlast › Bounties | What changed this season (`events`) | mid **M**, final **M** | Secret Traitors |
| Best ball | Best ball (counted) (`best-ball`) | before **M**, final **P**, end **M** |  |
| Confidence picks | Stakes (confidence, chips) (`stakes`) | final **M** |  |
| Betting pool | Bets (a bank) (`bank`) | final **M** |  |
| Salary cap › Buy and sell | Worth (market) (`worth`) | before **M**, mid **M**, final **M**, end **M** |  |
| Season predictions | Season calls (`season-calls`) | before **P**, final **P** |  |
| Together vs the show | Together (co-op) (`co-op`) | before **M**, final **M**, end **M** |  |

## Reveal's game slide

| First tile | Module | Open states | Also drawn by |
|---|---|---|---|
| Fantasy league | Lineup (`lineup`) | final **P**, end **M** | Head-to-head league; Salary cap |
| Fantasy league | Points race (`points-race`) | final **P** | Survival pool › Picks for points; Prediction sheet; Outlast; Best ball; Confidence picks; Betting pool; Salary cap; Out of a hat; Rotating host; Season predictions; Secret Traitors |
| Fantasy league | Left on the bench (`bench-left`) | mid **M**, final **M**, end **M** | Head-to-head league |
| Fantasy league | Why it scored (`point-why`) | mid **P**, final **P** | Outlast; Head-to-head league; Best ball |
| Fantasy league | A player's scoring (for, neutral, against) (`player-scoring`) | mid **M**, final **M** |  |
| Fantasy league | Who else has them (`ownership`) | mid **M**, final **M** | Salary cap |
| Fantasy league | Waivers (claims) (`claims`) | mid **M**, final **M** |  |
| Fantasy league › Knockouts | The cut and the playoffs (`cut-line`) | mid **M**, final **M**, end **M** | Head-to-head league |
| Fantasy league › Knockouts | Lives and still in (`still-in`) | end **P** | Survival pool › Last one standing |
| Fantasy league › Team battle | Couch teams (`teams`) | mid **M**, final **M**, end **M** |  |
| Fantasy league › Race to a target | Race to a target (`race`) | mid **M**, final **M**, end **M** |  |
| Fantasy league › A season of mini-games | Stages (`stages`) | mid **P**, final **M**, end **M** | Fantasy league › Two halves; Fantasy league › A redraft on a shake-up |
| Survival pool › Last one standing | Extras left (mulligan, buyback) (`extras`) | mid **M**, final **M** |  |
| Survival pool › Picks for points | Fresh picks (`fresh-picks`) | mid **P**, end **P** |  |
| Survival pool › Weekly goals | Objectives (`objectives`) | mid **M**, final **M**, end **M** |  |
| Survival pool › Weekly goals | Weeks won (`weeks-won`) | mid **M**, final **M**, end **M** |  |
| Prediction sheet | Your answers against the results (`answers`) | mid **P**, final **P**, end **M** | Confidence picks; Betting pool; Rotating host |
| Prediction sheet › The show's calls | Calls through the episode (`live-calls`) | final **P** |  |
| Prediction sheet › Over or under | A line and where it stands (`live-line`) | mid **M** | Season predictions › The order they go |
| Prediction sheet › Match the majority | Payoff rules (`payoff`) | mid **M**, final **M** | Betting pool › Parlay; Betting pool › Split the pot; Betting pool › Double or nothing; Betting pool › Jackpot |
| Outlast › One from each | Group slots (`group-slots`) | mid **M**, final **M** |  |
| Outlast › Bounties | What changed this season (`events`) | mid **M**, final **M** | Secret Traitors |
| Best ball | Best ball (counted) (`best-ball`) | final **P**, end **M** |  |
| Confidence picks | Stakes (confidence, chips) (`stakes`) | mid **M**, final **M** |  |
| Salary cap › Buy and sell | Worth (market) (`worth`) | mid **M**, final **M**, end **M** |  |
| Season predictions | Season calls (`season-calls`) | mid **M** |  |
| Together vs the show | Together (co-op) (`co-op`) | final **M**, end **M** |  |

## Home plate + strip

| First tile | Module | Open states | Also drawn by |
|---|---|---|---|
| Fantasy league | Lineup (`lineup`) | end **M** | Head-to-head league; Salary cap |
| Fantasy league | Points race (`points-race`) | final **P** | Survival pool › Picks for points; Prediction sheet; Outlast; Best ball; Confidence picks; Betting pool; Salary cap; Out of a hat; Rotating host; Season predictions; Secret Traitors |
| Fantasy league | Left on the bench (`bench-left`) | mid **M**, final **M**, end **M** | Head-to-head league |
| Fantasy league | Before the start (`before-start`) | before **P** | Survival pool; Prediction sheet; Outlast; Head-to-head league; Best ball; Confidence picks; Betting pool; Salary cap; Out of a hat; Rotating host; Season predictions; Together vs the show; Secret Traitors |
| Fantasy league | The finale card (`finale-card`) | final **P** | Survival pool; Prediction sheet; Outlast; Head-to-head league; Best ball; Confidence picks; Betting pool; Salary cap; Out of a hat; Rotating host; Season predictions; Together vs the show; Secret Traitors |
| Fantasy league › An auction draft | Budget (auction) (`budget`) | draft **M** | Salary cap |
| Fantasy league › Knockouts | The cut and the playoffs (`cut-line`) | mid **P**, final **P**, end **M** | Head-to-head league |
| Fantasy league › Knockouts | Lives and still in (`still-in`) | before **M**, mid **P**, final **P**, end **M** | Survival pool › Last one standing |
| Fantasy league › Team battle | Couch teams (`teams`) | before **M**, mid **M**, final **M**, end **M** |  |
| Fantasy league › Race to a target | Race to a target (`race`) | before **M**, mid **P**, final **P**, end **M** |  |
| Fantasy league › A season of mini-games | Stages (`stages`) | before **M**, mid **P**, final **M**, end **M** | Fantasy league › Two halves; Fantasy league › A redraft on a shake-up |
| Survival pool | Streak ladder (`streak`) | final **P** |  |
| Survival pool › Last one standing | Extras left (mulligan, buyback) (`extras`) | mid **P**, final **P** |  |
| Survival pool › Picks for points | Fresh picks (`fresh-picks`) | end **P** |  |
| Survival pool › Weekly goals | Objectives (`objectives`) | before **M**, mid **M**, final **M**, end **M** |  |
| Survival pool › Weekly goals | Weeks won (`weeks-won`) | before **M**, mid **M**, final **M**, end **M** |  |
| Survival pool › Head-to-head picks | Head to head (`head-to-head`) | before **M**, mid **P**, final **P**, end **P** | Head-to-head league |
| Prediction sheet | Your answers against the results (`answers`) | end **M** | Confidence picks; Betting pool; Rotating host |
| Prediction sheet › The show's calls | Calls through the episode (`live-calls`) | mid **P**, final **P** |  |
| Prediction sheet › Over or under | A line and where it stands (`live-line`) | final **M** | Season predictions › The order they go |
| Prediction sheet › Match the majority | Payoff rules (`payoff`) | mid **M**, final **M** | Betting pool › Parlay; Betting pool › Split the pot; Betting pool › Double or nothing; Betting pool › Jackpot |
| Outlast | Your team (whole roster) (`team-roster`) | before **M**, mid **P**, final **P**, end **M** | Out of a hat; Secret Traitors |
| Outlast › One from each | Group slots (`group-slots`) | mid **M**, final **M** |  |
| Outlast › Bounties | What changed this season (`events`) | mid **M**, final **M** | Secret Traitors |
| Best ball | Best ball (counted) (`best-ball`) | before **M**, mid **P**, final **P**, end **M** |  |
| Confidence picks | Stakes (confidence, chips) (`stakes`) | mid **M**, final **M** |  |
| Betting pool | Bets (a bank) (`bank`) | mid **P**, final **P** |  |
| Salary cap › Buy and sell | Worth (market) (`worth`) | before **M**, mid **M**, final **M**, end **M** |  |
| Season predictions | Season calls (`season-calls`) | mid **P** |  |
| Together vs the show | Together (co-op) (`co-op`) | before **M**, mid **M**, final **M**, end **M** |  |

## Watch along: chip + row

| First tile | Module | Open states | Also drawn by |
|---|---|---|---|
| Fantasy league | Left on the bench (`bench-left`) | mid **P**, final **P**, end **M** | Head-to-head league |
| Fantasy league | Why it scored (`point-why`) | mid **P**, final **P** | Outlast; Head-to-head league; Best ball |
| Fantasy league | Who else has them (`ownership`) | mid **M**, final **M** | Salary cap |
| Fantasy league | The finale card (`finale-card`) | final **P** | Survival pool; Prediction sheet; Outlast; Head-to-head league; Best ball; Confidence picks; Betting pool; Salary cap; Out of a hat; Rotating host; Season predictions; Together vs the show; Secret Traitors |
| Fantasy league › Knockouts | The cut and the playoffs (`cut-line`) | end **M** | Head-to-head league |
| Fantasy league › Knockouts | Lives and still in (`still-in`) | before **M**, end **M** | Survival pool › Last one standing |
| Fantasy league › Team battle | Couch teams (`teams`) | before **M**, mid **M**, final **M**, end **M** |  |
| Fantasy league › Race to a target | Race to a target (`race`) | before **M**, mid **P**, final **P**, end **M** |  |
| Fantasy league › A season of mini-games | Stages (`stages`) | before **M**, end **M** | Fantasy league › Two halves; Fantasy league › A redraft on a shake-up |
| Survival pool › Last one standing | Extras left (mulligan, buyback) (`extras`) | mid **M**, final **M** |  |
| Survival pool › Picks for points | Fresh picks (`fresh-picks`) | before **M**, end **M** |  |
| Survival pool › Weekly goals | Objectives (`objectives`) | before **M**, mid **M**, final **M**, end **M** |  |
| Survival pool › Weekly goals | Weeks won (`weeks-won`) | before **M**, mid **M**, final **M**, end **M** |  |
| Survival pool › Head-to-head picks | Head to head (`head-to-head`) | before **M** | Head-to-head league |
| Prediction sheet | Your answers against the results (`answers`) | before **M**, final **M**, end **M** | Confidence picks; Betting pool; Rotating host |
| Prediction sheet › The show's calls | Calls through the episode (`live-calls`) | end **M** |  |
| Prediction sheet › Match the majority | Payoff rules (`payoff`) | mid **M**, final **M** | Betting pool › Parlay; Betting pool › Split the pot; Betting pool › Double or nothing; Betting pool › Jackpot |
| Outlast › One from each | Group slots (`group-slots`) | mid **M**, final **M** |  |
| Outlast › Bounties | What changed this season (`events`) | mid **M**, final **M** | Secret Traitors |
| Best ball | Best ball (counted) (`best-ball`) | before **M**, end **M** |  |
| Confidence picks | Stakes (confidence, chips) (`stakes`) | final **M** |  |
| Betting pool | Bets (a bank) (`bank`) | final **M** |  |
| Salary cap › Buy and sell | Worth (market) (`worth`) | before **M**, mid **P**, final **P**, end **M** |  |
| Together vs the show | Together (co-op) (`co-op`) | before **M**, final **M**, end **M** |  |

## Watch along: its door

| First tile | Module | Open states | Also drawn by |
|---|---|---|---|
| Fantasy league | Left on the bench (`bench-left`) | mid **M**, final **M**, end **M** | Head-to-head league |
| Fantasy league | Why it scored (`point-why`) | mid **P**, final **P** | Outlast; Head-to-head league; Best ball |
| Fantasy league | A player's scoring (for, neutral, against) (`player-scoring`) | mid **M**, final **M** |  |
| Fantasy league | Who else has them (`ownership`) | mid **M**, final **M** | Salary cap |
| Fantasy league | The finale card (`finale-card`) | final **P** | Survival pool; Prediction sheet; Outlast; Head-to-head league; Best ball; Confidence picks; Betting pool; Salary cap; Out of a hat; Rotating host; Season predictions; Together vs the show; Secret Traitors |
| Fantasy league › Knockouts | The cut and the playoffs (`cut-line`) | mid **P**, final **M**, end **M** | Head-to-head league |
| Fantasy league › Knockouts | Lives and still in (`still-in`) | before **M**, end **M** | Survival pool › Last one standing |
| Fantasy league › Team battle | Couch teams (`teams`) | before **M**, mid **M**, final **M**, end **M** |  |
| Fantasy league › Race to a target | Race to a target (`race`) | before **M**, mid **P**, final **M**, end **M** |  |
| Fantasy league › A season of mini-games | Stages (`stages`) | before **M**, mid **P**, final **M**, end **M** | Fantasy league › Two halves; Fantasy league › A redraft on a shake-up |
| Survival pool › Last one standing | Extras left (mulligan, buyback) (`extras`) | mid **M**, final **M** |  |
| Survival pool › Picks for points | Fresh picks (`fresh-picks`) | before **M**, end **M** |  |
| Survival pool › Weekly goals | Objectives (`objectives`) | before **M**, mid **M**, final **M**, end **M** |  |
| Survival pool › Weekly goals | Weeks won (`weeks-won`) | before **M**, mid **P**, final **M**, end **M** |  |
| Survival pool › Head-to-head picks | Head to head (`head-to-head`) | before **M**, mid **P**, final **M**, end **M** | Head-to-head league |
| Prediction sheet | Your answers against the results (`answers`) | before **M**, final **P**, end **M** | Confidence picks; Betting pool; Rotating host |
| Prediction sheet › The show's calls | Calls through the episode (`live-calls`) | end **M** |  |
| Prediction sheet › Match the majority | Payoff rules (`payoff`) | mid **M**, final **M** | Betting pool › Parlay; Betting pool › Split the pot; Betting pool › Double or nothing; Betting pool › Jackpot |
| Outlast › One from each | Group slots (`group-slots`) | mid **M**, final **M** |  |
| Outlast › Bounties | What changed this season (`events`) | mid **M**, final **M** | Secret Traitors |
| Best ball | Best ball (counted) (`best-ball`) | before **M**, mid **P**, final **P**, end **M** |  |
| Confidence picks | Stakes (confidence, chips) (`stakes`) | final **M** |  |
| Betting pool | Bets (a bank) (`bank`) | final **M** |  |
| Salary cap › Buy and sell | Worth (market) (`worth`) | before **M**, mid **M**, final **M**, end **M** |  |
| Season predictions | Season calls (`season-calls`) | final **M** |  |
| Together vs the show | Together (co-op) (`co-op`) | before **M**, final **M**, end **M** |  |

## Games sheet row

| First tile | Module | Open states | Also drawn by |
|---|---|---|---|
| Fantasy league | Lineup (`lineup`) | before **P**, mid **P**, final **P**, end **P**, archived **P** | Head-to-head league; Salary cap |
| Fantasy league | Left on the bench (`bench-left`) | mid **M**, final **M**, end **M**, archived **M** | Head-to-head league |
| Fantasy league | The draft board (`draft-board`) | before **P**, draft **P** | Outlast; Head-to-head league; Best ball; Salary cap; Out of a hat; Secret Traitors |
| Fantasy league | The finale card (`finale-card`) | final **P** | Survival pool; Prediction sheet; Outlast; Head-to-head league; Best ball; Confidence picks; Betting pool; Salary cap; Out of a hat; Rotating host; Season predictions; Together vs the show; Secret Traitors |
| Fantasy league › An auction draft | Budget (auction) (`budget`) | draft **M** | Salary cap |
| Fantasy league › Knockouts | The cut and the playoffs (`cut-line`) | end **P**, archived **P** | Head-to-head league |
| Fantasy league › Knockouts | Lives and still in (`still-in`) | before **P**, archived **P** | Survival pool › Last one standing |
| Fantasy league › Team battle | Couch teams (`teams`) | before **M**, final **M**, end **M**, archived **M** |  |
| Fantasy league › Race to a target | Race to a target (`race`) | before **M**, end **P**, archived **P** |  |
| Fantasy league › A season of mini-games | Stages (`stages`) | before **M**, end **P**, archived **P** | Fantasy league › Two halves; Fantasy league › A redraft on a shake-up |
| Survival pool | Pool pick (`pool-pick`) | before **P** |  |
| Survival pool › Last one standing | Extras left (mulligan, buyback) (`extras`) | mid **M**, final **M** |  |
| Survival pool › Picks for points | Fresh picks (`fresh-picks`) | before **P**, archived **P** |  |
| Survival pool › Weekly goals | Objectives (`objectives`) | before **M**, mid **P**, final **M**, end **M**, archived **M** |  |
| Survival pool › Weekly goals | Weeks won (`weeks-won`) | before **M**, final **P**, end **P**, archived **P** |  |
| Survival pool › Head-to-head picks | Head to head (`head-to-head`) | before **M**, final **P** | Head-to-head league |
| Prediction sheet | Your answers against the results (`answers`) | before **P**, final **P**, end **P**, archived **P** | Confidence picks; Betting pool; Rotating host |
| Prediction sheet › The show's calls | Calls through the episode (`live-calls`) | final **P** |  |
| Prediction sheet › Over or under | A line and where it stands (`live-line`) | final **M** | Season predictions › The order they go |
| Outlast | Your team (whole roster) (`team-roster`) | before **P**, archived **P** | Out of a hat; Secret Traitors |
| Outlast › Bounties | What changed this season (`events`) | mid **M**, final **M** | Secret Traitors |
| Best ball | Best ball (counted) (`best-ball`) | before **M**, final **P**, end **P**, archived **P** |  |
| Confidence picks | Stakes (confidence, chips) (`stakes`) | final **M** |  |
| Betting pool | Bets (a bank) (`bank`) | final **P** |  |
| Salary cap › Buy and sell | Worth (market) (`worth`) | before **M**, mid **P**, final **P**, end **M**, archived **M** |  |
| Season predictions | Season calls (`season-calls`) | final **P** |  |
| Together vs the show | Together (co-op) (`co-op`) | before **M**, final **P**, end **M**, archived **P** |  |

## Tonight's card

| First tile | Module | Open states | Also drawn by |
|---|---|---|---|
| Fantasy league | Left on the bench (`bench-left`) | mid **M**, final **M**, end **M** | Head-to-head league |
| Fantasy league | Why it scored (`point-why`) | mid **P**, final **P** | Outlast; Head-to-head league; Best ball |
| Fantasy league | A player's scoring (for, neutral, against) (`player-scoring`) | mid **M**, final **M** |  |
| Fantasy league | Who else has them (`ownership`) | mid **M**, final **M** | Salary cap |
| Fantasy league | The draft board (`draft-board`) | before **M**, draft **M** | Outlast; Head-to-head league; Best ball; Salary cap; Out of a hat; Secret Traitors |
| Fantasy league | The finale card (`finale-card`) | final **P** | Survival pool; Prediction sheet; Outlast; Head-to-head league; Best ball; Confidence picks; Betting pool; Salary cap; Out of a hat; Rotating host; Season predictions; Together vs the show; Secret Traitors |
| Fantasy league | The draft card (`draft-card`) | draft **M** | Outlast; Head-to-head league; Best ball; Salary cap; Out of a hat; Secret Traitors |
| Fantasy league › Knockouts | The cut and the playoffs (`cut-line`) | end **P** | Head-to-head league |
| Fantasy league › Knockouts | Lives and still in (`still-in`) | before **M**, end **P** | Survival pool › Last one standing |
| Fantasy league › Team battle | Couch teams (`teams`) | before **M**, mid **M**, final **M**, end **M** |  |
| Fantasy league › Race to a target | Race to a target (`race`) | before **M**, end **P** |  |
| Fantasy league › A season of mini-games | Stages (`stages`) | before **M**, end **P** | Fantasy league › Two halves; Fantasy league › A redraft on a shake-up |
| Survival pool › Last one standing | Extras left (mulligan, buyback) (`extras`) | mid **M**, final **M** |  |
| Survival pool › Picks for points | Fresh picks (`fresh-picks`) | before **M**, end **P** |  |
| Survival pool › Weekly goals | Objectives (`objectives`) | before **M**, mid **P**, final **M**, end **M** |  |
| Survival pool › Weekly goals | Weeks won (`weeks-won`) | before **M**, mid **P**, final **P**, end **P** |  |
| Survival pool › Head-to-head picks | Head to head (`head-to-head`) | before **M** | Head-to-head league |
| Prediction sheet | Your answers against the results (`answers`) | before **M**, final **P**, end **P** | Confidence picks; Betting pool; Rotating host |
| Prediction sheet › The show's calls | Calls through the episode (`live-calls`) | final **P** |  |
| Prediction sheet › Over or under | A line and where it stands (`live-line`) | final **M** | Season predictions › The order they go |
| Prediction sheet › Match the majority | Payoff rules (`payoff`) | mid **M**, final **M** | Betting pool › Parlay; Betting pool › Split the pot; Betting pool › Double or nothing; Betting pool › Jackpot |
| Outlast › One from each | Group slots (`group-slots`) | mid **M**, final **M** |  |
| Outlast › Bounties | What changed this season (`events`) | mid **M**, final **M** | Secret Traitors |
| Best ball | Best ball (counted) (`best-ball`) | before **M**, end **P** |  |
| Confidence picks | Stakes (confidence, chips) (`stakes`) | final **M** |  |
| Betting pool | Bets (a bank) (`bank`) | final **P** |  |
| Salary cap › Buy and sell | Worth (market) (`worth`) | before **M**, mid **P**, final **P**, end **M** |  |
| Together vs the show | Together (co-op) (`co-op`) | before **M**, final **P**, end **P** |  |

## Game page

| First tile | Module | Open states | Also drawn by |
|---|---|---|---|
| Fantasy league | Lineup (`lineup`) | end **P**, archived **P** | Head-to-head league; Salary cap |
| Fantasy league | Points race (`points-race`) | mid **P**, final **P** | Survival pool › Picks for points; Prediction sheet; Outlast; Best ball; Confidence picks; Betting pool; Salary cap; Out of a hat; Rotating host; Season predictions; Secret Traitors |
| Fantasy league | Left on the bench (`bench-left`) | archived **P** | Head-to-head league |
| Fantasy league | Why it scored (`point-why`) | archived **P** | Outlast; Head-to-head league; Best ball |
| Fantasy league | A player's scoring (for, neutral, against) (`player-scoring`) | archived **P** |  |
| Fantasy league | Who else has them (`ownership`) | end **M**, archived **M** | Salary cap |
| Fantasy league | Waivers (claims) (`claims`) | end **P**, archived **P** |  |
| Fantasy league › An auction draft | Budget (auction) (`budget`) | draft **P**, archived **P** | Salary cap |
| Fantasy league › Knockouts | The cut and the playoffs (`cut-line`) | archived **P** | Head-to-head league |
| Fantasy league › Knockouts | Lives and still in (`still-in`) | before **P**, archived **P** | Survival pool › Last one standing |
| Fantasy league › Team battle | Couch teams (`teams`) | before **P**, final **M**, end **M**, archived **M** |  |
| Fantasy league › Race to a target | Race to a target (`race`) | before **M**, end **P**, archived **P** |  |
| Fantasy league › A season of mini-games | Stages (`stages`) | before **M**, archived **P** | Fantasy league › Two halves; Fantasy league › A redraft on a shake-up |
| Survival pool | Used once already (`used`) | end **M**, archived **M** |  |
| Survival pool › Last one standing | Extras left (mulligan, buyback) (`extras`) | end **M**, archived **M** |  |
| Survival pool › Picks for points | Fresh picks (`fresh-picks`) | end **P**, archived **P** |  |
| Survival pool › Weekly goals | Objectives (`objectives`) | before **M**, mid **P**, final **M**, end **M**, archived **M** |  |
| Survival pool › Weekly goals | Weeks won (`weeks-won`) | before **M**, final **M**, end **P**, archived **P** |  |
| Survival pool › Head-to-head picks | Head to head (`head-to-head`) | before **M** | Head-to-head league |
| Prediction sheet | Your answers against the results (`answers`) | archived **P** | Confidence picks; Betting pool; Rotating host |
| Prediction sheet › The show's calls | Calls through the episode (`live-calls`) | mid **P**, final **P**, end **M**, archived **M** |  |
| Prediction sheet › Over or under | A line and where it stands (`live-line`) | mid **P**, final **P**, end **P**, archived **M** | Season predictions › The order they go |
| Prediction sheet › Match the majority | Payoff rules (`payoff`) | mid **P**, final **P**, end **M**, archived **M** | Betting pool › Parlay; Betting pool › Split the pot; Betting pool › Double or nothing; Betting pool › Jackpot |
| Outlast › One from each | Group slots (`group-slots`) | before **P**, mid **P**, final **P**, end **M**, archived **M** |  |
| Outlast › Bounties | What changed this season (`events`) | mid **P**, final **P**, end **P**, archived **M** | Secret Traitors |
| Best ball | Best ball (counted) (`best-ball`) | before **M**, archived **P** |  |
| Confidence picks | Stakes (confidence, chips) (`stakes`) | before **M**, final **P**, end **M**, archived **M** |  |
| Betting pool | Bets (a bank) (`bank`) | end **P**, archived **M** |  |
| Salary cap › Buy and sell | Worth (market) (`worth`) | before **M**, end **M**, archived **M** |  |
| Season predictions | Season calls (`season-calls`) | archived **M** |  |
| Together vs the show | Together (co-op) (`co-op`) | before **M**, final **P**, end **P**, archived **P** |  |

<!-- parts -->
## The parts

None done yet.
