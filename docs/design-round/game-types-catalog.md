# The game-type catalog

> **Status (2026-12-19): the planning session's catalog**, generated from `tools/game-types/catalog.cjs` by
> `node scripts/game-types-grid.js md`; never edit this page by hand. The plan around it: [PLAN-game-types.md](../PLAN-game-types.md).

Every module a game is drawn from, at its four sizes: **G** the glance line (a chip, the plate, the bell, the push), **C** the card
(the Games tab's closed card, the Games row, the watch along's row), **E** the expander (that card opened, the watch along's door, a card's
open), **F** the full tab on the game page. Each says what a grandma reads first and what a data lover finds one tap down.

## How you win

One leads every game: the plate, the chip, the card's second line, the Standings tab.

### Points race (`points-race`)

- **G:** "Tied 2nd · 1 point behind Jordan"
- **Chip:** "2nd". **A watcher's:** "Jordan leads · 1 point ahead of Riley"
- **C:** The rail: you, the leader and your neighbours at their totals (ties stacked "+2", at most 5 faces, names under), yours ringed in white; "21 points · 3 in Ep 5"
- **E:** The running-total line graph, the last six episodes: a line a person in their colour, you in white, the gap to the next place labelled at the line ends; a point tapped is that episode
- **F:** Standings: the line graph over the whole season (scrub an episode, the bars under it show that moment; at rest "now"), the bars, the season grid; a handicap is a head start on the line; reverse says "fewest wins" in the header
- **Grandma:** Your place and the gap in words; faces with names, no legend. **Data lover:** Every episode's total and change on the line, the bars "now", the grid's per-episode points, points for and against.
- **Turned on by:** `rank:total`, `dial:rank.by=total`, `twist:reverse`, `dial:rank.handicap.who=new`, `dial:rank.handicap.newTo=couch`, `dial:rank.handicap.newTo=show`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BB--`; Watch along: its door `B-BB--`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`
- Lane 1 (parts 1 to 7, 2026-12-20): Tonight's card (the place chip, the gap in words, your people), the watch along's chip, row and door, the Games row, Home's plate and champion plate, and the reveal's slide a game, built on every state (frames: game-types/after/<state>-<who>/).
- The season graph is RaceChart (src/new/sports/race-chart.tsx, canonical for shows and sports): the end card's second card and Tonight's opened ended card. Standings during the season still has bars and the grid: L2 draws the race over its rows (a row lighting its line).
- The finale's 'you win if ...' needs finale scenarios at a glance (BACKLOG 576 (i), (k)): the views say 'Finale next · 2 points behind Jordan'. The bell's lines have no frames (the witness world sends none).
- Lane 6 part 25 (S9, a golf season by place: golf-season-world.js, five tournaments, three played): a tour's season names each tournament by its own name (game-names.ts eventLabel: "TOUR Championship", the tag "Cedar Ridge"), never "Game 1"; the plate "Harbor Point · Starts Tue" over "1st of 4 · 1113.8 points · 4.4 ahead of Sam"; the race "Points, tournament by tournament", each step a tournament, the field faded behind your white line; the grid's columns the tournaments. Over: "Sam won · you 4th of 4", the whole season's race. The Games row "Season league · 4.4 points ahead of Sam · 1st"; the bell "Cedar Ridge Invitational · You're 1st" (held "Cedar Ridge Invitational's result is ready"), over "Season league is over · Sam won · you were 4th"; the reveal "Ready for TOUR Championship's results?". Letters unchanged: they're the shows' too. Golf has no watch along (no live view of a tournament's holes): its chip, row and door stay M for a tour.

### Streak ladder (`streak`)

- **G:** "1st · 5 in a row"
- **Chip:** "1st". **A watcher's:** "Riley leads · 6 in a row"
- **C:** Faces stacked by streak (at most 5; "Riley has 4" under the closest), out ones dimmed with "Run ended Ep 5"
- **E:** The run chart: a row a person, an episode a cell (stayed filled, the break a gap), the current run lit; yours white
- **F:** Standings: the ladder (Best streak over its column) and the run chart for the season; the pick grid in Picks
- **Grandma:** "5 in a row" and who's closest. **Data lover:** Every run and where it broke, best streak against current, the picks that broke each.
- **Turned on by:** `rank:streak`, `dial:rank.by=streak`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BB--`; Watch along: its door `B-BB--`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`
- No run chart anywhere yet (L4); the ladder and the pick grid are built (piece 6); every glance view says the run in words ('5 in a row · tied with Riley and Sam') since lane 1.

### Lives and still in (`still-in`)

- **G:** "Still in · 2 lives left"
- **Chip:** "2 lives". **A watcher's:** "4 still in · Riley has 3 lives"
- **C:** Faces with their hearts, out ones dimmed "Out Ep 5" (never folded away)
- **E:** The lives timeline: who lost a life when, the episode that cost it
- **F:** Standings: the ladder with hearts; the timeline for the season; last one standing marked at the end
- **Grandma:** Hearts, not numbers; who's out, dimmed. **Data lover:** Every life lost and the pick or moment behind it; who's safest by lives and streak.
- **Turned on by:** `rank:standing`, `dial:rank.by=standing`, `dial:score.by=survive`, `dial:rank.oneLeft=ends`, `dial:rank.oneLeft=plays`, `dial:rank.allOut=points`, `dial:rank.allOut=share`, `dial:rank.allOut=back`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BBB-`; Watch along: its door `B-BBB-`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`
- Hearts are built (league-page.tsx:434); no lives timeline.

### Head to head (`head-to-head`)

- **G:** While the episode plays, at your mark: "Beating Riley by 3 this week"; between episodes: "3rd · Riley next"
- **Chip:** "Up 3", "Down 3", "Won", "Lost". **A watcher's:** "Jordan leads · 4 wins, 1 loss"
- **C:** The people's matchup head: two faces, two scores (live while the episode plays), your side's white rule, "3 wins, 2 losses" under each face
- **E:** Both lineups side by side, starter against starter, each bench under it with what it left; the bye or the median said where there is one
- **F:** Matchup (this week), Schedule (every week's opponent, the result, the record, the playoff line; a bracket after the cut), Standings by record with points for as the tiebreak
- **Grandma:** "You're playing Riley this week, and you're winning." **Data lover:** Points for and against, the schedule ahead, the playoff picture, each slot's duel.
- **Turned on by:** `main:matchup`, `rank:matchups`, `dial:rank.by=matchups`, `dial:rank.odd=median`, `dial:rank.odd=bye`, `dial:rank.quiet=skip`, `dial:rank.quiet=tie`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BBB-`; Watch along: its door `B-BBB-`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`
- Lane 6 part 51 (sports frames; the shows' letters unchanged: redesign-map-world.js --h2h, the gallery's Head-to-head pick'em on the football week): Home's row and the Games sheet "Down 2 to Sam" (a pick'em's week race, results.ts match.live), before the week "All 7 picked · against Sam"; the watch along's chip "Down 2" and row "Down 2 to Sam" at your moment, the door the week against Sam pick by pick (WeekHere against: Sam's face on Sam's picks) under "No week decided yet"; no place before a week is decided (matchLead). Bell and reveal at the week's end not shot yet.
- Lane 6 part 16 (S3): the bell's week result witnessed on the taped season (sports-push-check.js --run=nfl-couch-own): held "Week 17's result is ready", shown "Week 17 · You won the championship" over "Fantasy football · beat Forgetter · 156.6 to 116.3"; a playoff round "playoffs round 1", never the seed's place (results' h2h.final). Own pace: a seat behind the week is never told it (BACKLOG 590's part 16 note).
- Built: this week's opponent, W–L, the Matchup tab (league-page.tsx:869, 1738). Missing: the season schedule, a bracket, the watch along's opponent line (BACKLOG 572.2), W/L in the reveal.

### Categories and roto (`categories`)

- **G:** "2nd · beat Cy · took 8 of 9" (live, this week so far: "Winning 5 of 9 against Bo", lane 6 part 42) · roto "3rd · 4 roto points behind Cy"
- **Chip:** "2nd" (the place; the fact beside it "Beat Cy · took 8 of 9") · roto "3rd". **A watcher's:** "Ann leads · 21 categories won, 15 lost" · roto "Ann leads · 1 roto point ahead of Cy"
- **C:** A strip of the categories, a cell each: won, lost or tied, yours white
- **E:** A two-sided bar a category (the shared split bar), each side's number at its end
- **F:** The categories table (units, which way is better, rates), roto's ranks a category and their sum
- **Grandma:** "You're winning 5 of 9." **Data lover:** Every category's value, unit and margin; roto points by category.
- **Turned on by:** `main:categories`, `rank:categories`, `rank:roto`, `dial:rank.by=categories`, `dial:rank.by=roto`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `------`; Watch along: chip + row `--BBB-`; Watch along: its door `--BBB-`; Games sheet row `B-BBB-`; Home plate + strip `B-BBB-`; Bell + push `B-BBB-`; Reveal's game slide `--BBB-`
- Lane 6 part 64: a week as it's played reads as categories on its page: 2 to 7 under the two faces (it said 0 to 0), each player's own line under his name ("2 PTS · 3 REB"), this week's strip under the score and every category's numbers in the card instead of last week's; the season's squares say how many each took; the last week's ask right under who you play, and on the watch along's row ("Behind Bo · 2 of the 4 you need"; who must slip stays the door's to say). At the end the chip's row says what decided it ("Bo won · 33 categories to your 22.5"), your place once. The bell before the start ("2 lineup slots need you · locks 10:45 AM") and the page once archived, shot.
- Lane 6 part 63: the final week, before it begins, says what it asks of you ("Final week: take 8 of 9 to win" on Home and the Games row, over last week's categories on the page: MatchupLogic.pairsAt); before the start (the lineup due) and the end shot on Home and the Games sheet; the recap's card at the end says "Took 1 of 9 against Bo" and opens the page on that game. Not a sport's: Tonight (its league's Games tab and Home are where its games show), the watch along before the start (it opens at the start), an archived game on a list (off every list, still in your record).
- Lane 6 part 45 (S4's door at the final, head to head with no playoffs): the season's last week says what it asks of you under this week so far: "Final week: Take 3 of 9 and you win the season" (the fewest categories that finish you 1st whatever anyone else does: your opponent takes the rest, the others all of theirs), "You've won the season, whatever happens", "You can still win it if Cy slips" (not in your hands: each other pairing's split checked), "1st is out of reach". categories-view.ts seasonStake, lastWeek (the span's end, else the season's last week: a season's length is stamped only with playoffs); game-glance.ts stakeWords. With playoffs the last week seeds them: not said yet. Roto's final week says nothing more (a category's ranks can't be settled by a count).
- Lane 6 part 45 (S4 roto behind live, mid): roto reads at your moment too (catsOn takes any categories game; the at read cuts the week being played at the last play you've reached). Proved on sports-cats-live.js --game=roto, now with a recorded MLB game's pitch-by-pitch through the middle of the 5th on the bench's cast, shot through sports-types-shots.js --at=top-<inning> (baseball's Where are you? is a half-inning): bo, holding scores, 17 roto points at the top of the 2nd, 19 at the top of the 5th. Someone whose mark is a week further back is held at their mark (momentMarkOf: never read at a week ahead), so the chip says the season through their mark.
- Lane 6 part 42 (S4's live line, mid): a week in progress is read apart as it stands (state-logic.js MatchupLogic.weekSoFar: its lines so far, the walk's own pairs, never in the record), categories-view.ts nowFor and glanceCats' `now`; the chip keeps the place, the row and the door's card say this week so far, the count yours ("Winning 5 of 9 against Bo", "Losing to Cy · taking 4 of 9", "Level with Bo in all 9"), the door over this week's strip ("This week so far:"). Proved on sports-cats-live.js's stand-in WNBA game, now with plays and a box (fake-espn.js basketballPlays) on the bench's cast. Behind live on your own clock the door says "This week's categories show when your clock reaches the final" (was "Points show"); this week at your moment is the next step (a gap: the server's live lines are live's).
- Lane 6 part 41 (S4 roto's chip and door, mid: sports-cats-live.js --game=roto puts sports-cats-world.js --games=roto's next week on a stand-in MLB game under way, baseball/mlb): the row says "1 roto point ahead of Cy" (modules.ts glanceLead's unit, and watch-yours.tsx's leadWords: both said bare points for roto, against game-glance's "roto points"); the door's card "1st of 3 · 22 roto points" over "Your place in each category, the season so far" and the page's strip (categories.tsx RotoStrip, rotoCells shared with the page's card), never a bare table of totals. This week's categories so far stay unread (no live lines without plays).
- Lane 6 part 40 (S4's chip and door, mid: sports-cats-live.js puts sports-cats-world.js's head to head on a stand-in WNBA game under way, its next week): the chip says the place ("1st"), the row the latest week in the glance's words ("Lost to the middle · took 2 of 9": game-glance.ts catsLead over categories-view.ts glanceCats, Home's read too); the door's card "1st of 3 · 21 categories won, 15 lost", then "Last week: Lost to the middle · took 2 of 9" over the week's strip (categories.tsx CategoryStrip), never the points table ("You 0 · Bo 0"). This week's categories so far ("Winning 5 of 9 against Bo") stay unread: a live line is the plays added up, and the stand-in writes no basketball plays. Roto's chip and door stay M (not shot).
- Lane 6 part 39 (S4's reveal, mid): a held week's reveal says its categories (episode-view.ts categoriesMatch): "You lost to the middle" over "Took 2 of 9 · Still 1st · 21 categories won, 15 lost" and the week's strip (categories.tsx CategoryStrip), never "by 5" or the starters' "0" points; a sport's reveal asks "Show <week>'s results?" ("Show results"), its kicker the week's own name, no "Nobody went home" beat. The chip and door need a categories season on a sport's live watch along: no world has one (sports-cats-world.js's games are the bench's zt-gb, which no live view reads).
- Lane 6 part 15 (S3, S4): the bell's week result (game-push.ts weekResultPush, game-pushes.ts tellWeek from the hourly job): "Week 4 · You beat Cy" over "Couch Cup · you took 8 of 9 categories · you're 2nd", roto "Week 4 · You're 3rd", the last week "Couch Cup is over", held "Week 4's result is ready"; witnessed on S4's world, the end unit-tested; S3's by points unit-tested (the redesign world's season league never drafts).
- Lane 6 part 13 (S4): the glance views (game-glance.ts catsWords; results.ts catsOf): Home's Games sheet row and sports row, the league's Games tab card say "2nd · beat Cy · took 8 of 9" and roto "3rd · 4 roto points behind Cy"; the page before anything's played (no record, no empty rows). The bell's week-result line for a season game is designed (l6-p13-s4-glance-shape.md), not built (S3's too); the end and archived aren't reachable in the bench world (unit-tested).
- Lane 6 part 12 (S4): the page's categories card (sports/categories.tsx): head to head's "You took 8 of 9 against Cy" over the strip, Every category's two-sided bars; roto's place and roto points over your points by category, Every category's table. The glance views (G "Winning 5 of 9") are next.

### Weeks won (`weeks-won`)

- **G:** "2nd · 2 weeks won"
- **Chip:** "2 weeks". **A watcher's:** "Sam leads · 3 weeks won"
- **C:** A crown row: an episode a cell, its winner's face in it
- **E:** This week's race as bars
- **F:** Standings by weeks won, each week's winner and margin
- **Grandma:** Crowns you can count. **Data lover:** Each week's points for everyone, the close calls.
- **Turned on by:** `main:week`, `rank:weeks`, `dial:rank.by=weeks`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BBB-`; Watch along: its door `B-BBB-`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`
- Lane 6 part 50 (sports frames; the shows' letters unchanged: sports-cats-world.js --games=weeks, the gallery's sp-weeks on the NFL, slates of 4, with sports-cats-live.js --game=weeks for a live week): the page's graph plots weeks won ("Weeks won, week by week"); Home's row and the league's Games tab "2nd · 1 week won · 2 behind Ann"; the watch along while a week is counted this week's race (chip "1st", row "Up 1.9 on Ann this week"), the door this week's points ranked ("1st this week") over "Season · 1 week won · 2 behind Ann", held as before ("Points show when your clock reaches the final"); the bell "Week 4 · Ann won the week" over "you scored 142.9 to Ann's 151.8 · 1 week won · 2 behind Ann"; the reveal "You won the week" over "1st · 3 weeks won", the ladder each one's weeks (the slide is shared: a show's, W15, "Sam won the episode" over "Tied 2nd · 3 episodes won · 1 behind Jordan", p50-show-held); the season's race plots weeks or episodes won for any game won by them, shows included. Frames p50-before, p50-before-live, p50-after, p50-after-live (weeks-ann, weeks-bo).

### Race to a target (`race`)

- **G:** "3rd · 8 points to the finish"
- **Chip:** "8 to go". **A watcher's:** "Riley is 4 points from the finish"
- **C:** The track: the finish line, faces at their values
- **E:** The line graph with the target as a line
- **F:** Standings with the finish marked, the pace each needs
- **Grandma:** How far to the finish. **Data lover:** Pace a week, episodes left, who can still get there.
- **Turned on by:** `main:race`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BBB-`; Watch along: its door `B-BBB-`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`

### Together (co-op) (`co-op`)

- **G:** "The couch has 2 lives left"
- **Chip:** "2 lives". **A watcher's:** "The couch has 2 lives left"
- **C:** The couch's shared hearts and its progress bar
- **E:** Who saved it each episode (everyone's answer, right or wrong)
- **F:** The couch tab: each night, everyone's answers, the lives over the season; the couch won or lost at the end
- **Grandma:** "We've got 2 lives left." **Data lover:** Each person's hit rate and saves.
- **Turned on by:** `main:together`, `rank:coop`, `dial:rank.by=coop`, `dial:score.saves=one`, `dial:score.saves=most`, `dial:score.saves=all`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BBB-`; Watch along: its door `B-BBB-`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`
- The couch tab shows hearts and nights, nobody's answers; "The couch won/lost" (glance.ts:310) is never shown.

### Worth (market) (`worth`)

- **G:** "2nd · worth 12.5 coins" (the market's own currency)
- **Chip:** "2nd". **A watcher's:** "Jordan leads · worth 15 coins"
- **C:** Your worth and its change, your top holding
- **E:** Holdings with prices and cash
- **F:** The market: holdings, prices over time, trades
- **Grandma:** One number and whether it went up. **Data lover:** Prices over time, every trade.
- **Turned on by:** `main:worth`, `rank:worth`, `dial:rank.by=worth`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BBB-`; Watch along: its door `B-BBB-`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`

### Objectives (`objectives`)

- **G:** "2nd · 3 of 5 done"
- **Chip:** "3 of 5". **A watcher's:** "Riley leads · 4 of 5 done"
- **C:** A checklist, ticks with the face who did it
- **E:** Each objective, who hit it and when
- **F:** The objectives table
- **Grandma:** Ticks. **Data lover:** Who completed what, count-once rules.
- **Turned on by:** `main:objectives`, `twist:objectives`, `dial:score.hits=objective`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BBB-`; Watch along: its door `B-BBB-`; Games sheet row `B-----`; Home plate + strip `B-----`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`

### Stages (`stages`)

- **G:** "2nd overall · the merge stage"
- **Chip:** "2nd". **A watcher's:** "Jordan leads overall · the merge stage"
- **C:** A stage track (done, now, next) and your overall place
- **E:** The stage's standings beside the overall
- **F:** Each stage's page and the overall standings
- **Grandma:** Which part of the game you're in. **Data lover:** Each stage's result and how it fed the overall.
- **Turned on by:** `main:stages`, `family:stages`, `dial:score.by=stages`, `dial:overall.by=points`, `dial:overall.by=places`, `dial:overall.by=wins`, `dial:get.groups.fallback=next-stage`, `dial:ask.fallback=next-stage`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BBB-`; Watch along: its door `B-BBB-`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`

### Couch teams (`teams`)

- **G:** "Team Orchid 2nd · you added 6 points"
- **Chip:** "2nd". **A watcher's:** "Team Lake leads · 4 points ahead"
- **C:** Team totals with their members' faces
- **E:** Your team's members and what each added
- **F:** Team standings, then people within teams
- **Grandma:** Which team you're on and where it is. **Data lover:** Each member's share, the mean or sum rule.
- **Turned on by:** `twist:teams`, `dial:rank.teams.made=draw`, `dial:rank.teams.made=choose`, `dial:rank.teams.score=sum`, `dial:rank.teams.score=mean`, `dial:rank.teams.unplaced=smallest`, `dial:rank.teams.unplaced=none`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BBB-`; Watch along: its door `B-BBB-`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`
- Only a picture before the start (first-look.tsx:64); the game data has teams, nothing draws them.

## What you hold

Your plays: the card's faces, the watch along's row, the My tab, Scores' rows.

### Lineup (`lineup`)

- **G:** Due: "Start 3 · locks Wed 8:00 PM"; set: "All set · locks Wed 8:00 PM"
- **C:** Your starters' faces with tonight's points (at most 5 faces); the bench only as bench-left's line, when a bench player outscored a starter
- **E:** Each starter's points and why, projected against actual where the game has projections; the bench's points ("Ori +2 on your bench")
- **F:** My team: Swap and Start in place with Undo; Best lately's swap; Your season
- **Grandma:** Faces with names; the yellow says who to start. **Data lover:** Every player's points by episode, the spark, what the swap would have earned.
- **Turned on by:** `base:lineup`, `dial:count=start`, `family:active-roster`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `B-BB--`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`
- The reveal shows only the first game's lineup across all games (episode-view.ts:363-387, 538).

### Left on the bench (`bench-left`)

- **G:** "6 points left on the bench" (the reveal, after your reveal a push)
- **C:** "Ori +2 on your bench" under your row
- **E:** Everyone's bench an episode: "Riley left 6: Ori +4, Devin +2"
- **F:** Scores: everyone's bench line under their row; Standings: a season column of points left on the bench, and the best lineup each could have started
- **Grandma:** One line saying who sat out and scored. **Data lover:** Bench cost for everyone over the season, the optimal lineup a week.
- **Turned on by:** `dial:count=start`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BBB-`; Watch along: chip + row `--BBB-`; Watch along: its door `--BBB-`; Games sheet row `------`; Home plate + strip `------`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`
- Yours is on Scores (league-page.tsx:1386); everyone's only in sheets (game-week.tsx:805, lineup-sheet.tsx:326); "Bench cost" in the person sheet; the "Left on your bench" award is filtered out (league-page.tsx:1334). BACKLOG 575 designs Scores' everyone's bench.

### Best ball (counted) (`best-ball`)

- **G:** "Your best 3 scored 14 points"
- **C:** Your roster's faces, the counted ones ticked, the rest dimmed
- **E:** Who counted and who just missed
- **F:** The roster with each episode's counted marks
- **Grandma:** Ticks on who counted. **Data lover:** The margin by which each missed, counted rate over the season.
- **Turned on by:** `base:best-ball`, `dial:count=best`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BBB-`; Watch along: its door `B-BBB-`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`
- badge:counted is a spec-only placement in the matrix: nothing draws "counted".
- Lane 6 part 20 (S6, NFL best ball on the explorer's world: sports-cats-world.js --games=bb): the page's Your team says Counted | Missed, ticks who counted in the latest week, "counted 3 of 4" under the position (week-view.ts statWeeksOf reads the engine's count); the bell's week "Week 4 · You're 2nd · Best Ball · your best 9 scored 175.7 · 126.9 points behind Ann" (held: "your result is hidden"). Left: Home's plate "All set for Wk 5" for a game with no move; the Games row's line cut behind Show all; the watch along's chip, door and the reveal for a sport's best ball.
- Lane 6 part 21: the watch along's row and door for a team game on its matchup carry best ball's "counts" (watch-yours.ts teamAnswers, live-view.tsx TeamHere: a tick on whoever's among your best this week); witnessed on the game-night draft (team-roster), not yet on a best-ball game on a real matchup.

### Your team (whole roster) (`team-roster`)

- **G:** "2 of 4 still in"
- **C:** Your team's faces, out ones dimmed "Out Ep 5"
- **E:** Each member's points or finish
- **F:** My team with each member's season; Outlast's race to the end
- **Grandma:** Faces; who's still in. **Data lover:** Each member's finish and points, how far each went.
- **Turned on by:** `base:outlast`, `main:team`, `family:classic-draft`, `dial:count=all`, `dial:score.by=place`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`

### Fresh picks (`fresh-picks`)

- **G:** "Jenna and Ori · 4 points"
- **C:** Your picks' faces with their points
- **E:** Everyone's picks this episode (sealed until the lock where the game hides them)
- **F:** My picks and the season's picks grid
- **Grandma:** The faces you picked and what they got. **Data lover:** Each pick's points, the couch's most-picked, the best pick each week.
- **Turned on by:** `base:picks`, `main:picks`, `dial:get.by=pick`, `dial:count=pick`, `dial:get.repeat=any`, `dial:get.repeat=cycle`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BBB-`; Watch along: chip + row `B-BBB-`; Watch along: its door `B-BBB-`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`
- Lane 6 part 44 (S7 Pick a few, sports frames; the letters stay the shows'): mid behind live the chip "Tied 1st", the row "Smith leads" over each pick's yards and rank, the door's card "Tied 1st of 3"; at the final the row "1 of 3 right", the right pick ticked with its yards, the final's card "Pick a few" over "Top: you and Sam".
- Lane 6 part 32 (sports): the reveal at the final lands in place (the page stays drawn while the shown game is read alone): your picks first ("Kelce +3", the misses faded with a dash), then one line, what they did and the lead ("1 of 3 right · Tied 1st with Alex": game-glance.ts oneGameFinal), the table kept at the final (sam, after Show on the matchup). The reveal while a game is on stays M.
- The watch along's row says "N playing" for picks scored by moments (watch-overview.tsx:403).
- Lane 6 part 23 (S7 Pick a few, sports only; shows unchanged): the watch along's chip "PICK A FEW", its row a chip a pick (surname #number, the stat at your moment and its rank, ticked or faded once settled: watch-yours.tsx namedAnswers, the leaders' personAnswer) under "Your 3 picks · nothing yet" / "Kelce leads"; the door lists them under the question and its worth; the Games row counts each pick ("Eagles at Jets · 8 picks", "2 of 4 right"); the bell "You and Alex tied for 1st · Pick a few on Bills at Chiefs · 1 of 3 right" (held: "Results ready: … · Your result is hidden"); the reveal is the shield's Show the score. Not shot: a chip with yards and a rank (the world's clock stays at Q1 behind live), the door's card head (scrolled under the overview).

### Pool pick (`pool-pick`)

- **G:** Due: "Pick who stays · locks Wed 8:00 PM"; set: "Your pick: Danny"
- **C:** Your pick's face and whether they stayed
- **E:** Everyone's picks this episode (shown as made, or sealed)
- **F:** My pick: the faces by tribe, used ones dimmed in place; Picks' grid
- **Grandma:** Tap a face; it's saved. **Data lover:** Who's safest, picks used and left, the couch's split.
- **Turned on by:** `base:pool`, `main:ladder`, `family:pickem`, `dial:score.means=staysIn`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`

### The draft board (`draft-board`)

- **G:** Before: "Draft Sun 7:00 PM · you pick 3rd"; on: "Your turn" / "Riley's up · you're next"; after: "Your 1st pick: Jenna"
- **C:** Your column (your picks in order), or the last three picks while it's on
- **E:** The round so far and who's left
- **F:** The board (rounds by people) kept after the draft, with how each pick has done since; the room; keepers marked
- **Grandma:** Whose turn it is, and your team so far. **Data lover:** Every pick by round and how it has scored since: who drafted best.
- **Turned on by:** `dial:get.by=draft`, `dial:get.order=snake`, `dial:get.order=blind`, `dial:get.order=draw`, `twist:draw`, `twist:redraft`, `dial:extras.draft.opens=any`, `dial:extras.draft.opens=start`, `dial:get.keep.cost=place`, `dial:get.keep.cost=round`, `dial:get.keep.cost=price`, `dial:get.keep.fallback=best`, `dial:get.keep.fallback=none`
- **Status** (before, draft, mid, final, end, archived): Game page `BBBBBB`; Games tab's card `BB----`; Watch along: chip + row `------`; Watch along: its door `------`; Games sheet row `BB----`; Home plate + strip `BB----`; Bell + push `-B----`; Reveal's game slide `------`
- The board exists only while a snake draft is on (league-moments.tsx:1061, 1295); nothing after the draft; Tonight has no draft guard.
- Lane 6 part 21 (S6, the game-night draft on the redesign world: --night): the page before the draft and on the clock (your picks as named faces, one yellow), the bell's turn line (dropped once its pick is made: notify-prefs.ts). Left: the board on a sport's page after the draft (who picked whom by round), Home and the Games row during a draft, a draft taking picks after its game has kicked off.

### Budget (auction) (`budget`)

- **G:** "$34 left"
- **C:** The budget bar beside your column
- **E:** What each player cost
- **F:** The board with prices; value for money since
- **Grandma:** Money left. **Data lover:** Price against points.
- **Turned on by:** `twist:auction`, `dial:get.order=auction`, `dial:get.budget.gone=zero`, `dial:get.budget.gone=last`, `dial:get.budget.fallback=fill`, `dial:get.budget.fallback=short`, `dial:get.budget.left=cash`, `dial:get.budget.left=lost`, `dial:get.budget.left=bids`
- **Status** (before, draft, mid, final, end, archived): Game page `-BBBBB`; Games tab's card `------`; Watch along: chip + row `------`; Watch along: its door `------`; Games sheet row `-B----`; Home plate + strip `-B----`; Bell + push `------`; Reveal's game slide `------`

### Waivers (claims) (`claims`)

- **G:** Open: "Waivers open · until Tue 8:00 PM"; owed: "Carter went home: pick a replacement"; claimed: "Claim: Ori · runs Thu"; closed: "Next waivers after Ep 6"
- **C:** The window drawn on the episode timeline she already knows (open from the episode to its close); when owed, "Carter went home: pick a replacement · 1 owed · 2 claims left", said only when it is true; your claim and your place in the order
- **E:** Who you can pick, shown not explained: exclusive, taken players greyed with their owner's face on them; shared, several faces on one player ("anyone can pick anyone"); everyone's claims after they run: who got whom
- **F:** Waivers: the window, the order, the free players by the rule (exclusive or shared), every claim and result
- **Grandma:** Is it open and until when; can I replace who went home; is a player free or taken. Seen, not read. **Data lover:** The order, every claim, what each bid, the window's every date.
- **Turned on by:** `dial:extras.waivers.own=exclusive`, `dial:extras.waivers.own=shared`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BB--`; Watch along: chip + row `------`; Watch along: its door `------`; Games sheet row `--BB--`; Home plate + strip `--BB--`; Bell + push `--BB--`; Reveal's game slide `--BB--`
- **Its cold-read test:** Is a window open, and until when? Can I replace someone who went home (how many owed, how many claims left)? Is the pool shared or exclusive (taken players greyed with their owner's face; shared: several faces on one player)?
- Today's Tonight row ("Add/drop window open · Couch Cup · 1 add/drop you haven't used · optional · until Tue 8:00 PM") answers the first question in a sentence and leaves the other two unanswered. The rule comes from the game's spec (private claims; a replacement owed to every holder), never one game's words. The waiver pages go to L2 and L3.

### Why it scored (`point-why`)

- **G:** "4.5 points · won immunity"
- **C:** The points with their reason under a face
- **E:** Each player's events or stat line with points ("2 TD · 84 yds")
- **F:** Castaways / Players: the stat table
- **Grandma:** One reason in words. **Data lover:** The full stat line, the scoring table.
- **Turned on by:** `dial:score.by=moments`, `dial:score.by=stats`, `dial:score.by=answers`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `------`; Home plate + strip `------`; Bell + push `--BB--`; Reveal's game slide `--BB--`
- Lane 6 part 25 (S9, golf by place): the place that scored leads a player's line, said as one ("Cedar Ridge: 3rd · 18 BIR · 49 PAR", "Won · 21 BIR"; box-words.ts statWords, game-view.ts athleteLines keeps it), never "3 POS" after the birdies; the tournament by its tag; no position every player shares ("G"). How it plays says the place scores ("from each player's stats and where they finish") and lists its table.

### A player's scoring (for, neutral, against) (`player-scoring`)

- **G:** On the lineup editor’s row: the last episode’s points split, "+4 · −1"
- **C:** A mini chart: one bar an episode, scored-for stacked above the line and scored-against below, so a run of minuses shows at a glance
- **E:** Each episode’s points as a number, then its moments split three ways: scored for (+, each with its points), neutral (0), scored against (−)
- **F:** The person’s sheet in a game that scores them: every episode as E, the season’s for and against totals; the sign of a moment comes from the game’s own scoring table, never from the moment’s name
- **Grandma:** The sign and the number first: green plus, red minus. **Data lover:** Every moment and its points, by episode, one tap down; for and against over the season.
- **Turned on by:** `dial:score.by=moments`, `dial:score.by=stats`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BB--`; Watch along: chip + row `------`; Watch along: its door `--BB--`; Games sheet row `------`; Home plate + strip `------`; Bell + push `------`; Reveal's game slide `--BB--`
- Today the person sheet lists each episode’s moments as a wall of words with no points ("Points an episode 1.8 · 3 of 16"); the lineup editor’s row shows only a total. Lane 2 builds it.

## What you answer

Questions, calls, bets and their payoffs.

### Your answers against the results (`answers`)

- **G:** "4 of 6 right · 2 waiting"
- **C:** Your answers with ticks, crosses and what's waiting
- **E:** Each question: your answer, the answer, the couch's split
- **F:** My answers and Answers
- **Grandma:** Ticks and crosses. **Data lover:** Hit rate, the couch's split, the hardest questions.
- **Turned on by:** `base:questions`, `main:ballot`, `family:questions`, `dial:get.by=none`, `dial:score.hits=every`, `dial:score.hits=pick`, `dial:ask.answer=person`, `dial:ask.answer=group`, `dial:ask.answer=yesNo`, `dial:ask.answer=choice`, `dial:ask.answer=pairs`, `dial:ask.settle=results`, `dial:ask.settle=moment`, `dial:ask.settle=role`, `dial:ask.settle=phase`, `dial:ask.settle=points`, `dial:ask.settle=fact`, `dial:ask.settle=players`, `dial:ask.settle=couch`, `dial:ask.settle=outside`, `dial:ask.settle.source=tvmaze`, `dial:ask.asked=each`, `dial:ask.asked=every`, `dial:ask.asked=phase`, `dial:ask.each=person`, `dial:ask.each=game`, `auxiliary:weeklyCard`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `B-BB--`; Watch along: chip + row `B-BBB-`; Watch along: its door `B-BBB-`; Games sheet row `B-BBBB`; Home plate + strip `B-BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`
- The watch along's row said "N playing" for a question sheet, and a Prop sheet "You picked NYJ". Lane 6 part 38 (sports only; shows unchanged): a sheet on one game says its tally ("Your 3 calls in", "2 of 3 right · 1 waiting": game-glance.ts tallyWords, the settled counted once your clock reaches the final), its chip's row a chip a call and its card a line a call (watch-yours.tsx sheetAnswers), its place from all its calls (moment-table.ts sheetShareAt). A show's question sheet still says "N playing".

### Calls through the episode (`live-calls`)

- **G:** "3 right tonight · 1 waiting"
- **C:** Your calls ticked or faded; Answer leading while one waits
- **E:** Every call tonight, everyone's answer
- **F:** The season's calls
- **Grandma:** Answer, then a tick. **Data lover:** Who calls best, each call's split.
- **Turned on by:** `base:calls`, `family:weekly-calls`, `dial:ask.answer=calls`, `dial:ask.settle=calls`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BBB-`; Watch along: its door `--BBB-`; Games sheet row `--BB--`; Home plate + strip `--BB--`; Bell + push `--BB--`; Reveal's game slide `--BB--`

### Stakes (confidence, chips) (`stakes`)

- **G:** "Won 12 of 21 confidence points"
- **C:** The stake beside each answer
- **E:** Stakes won and lost
- **F:** The sheet ordered by stake
- **Grandma:** Big ones first. **Data lover:** Points left on the table by stake.
- **Turned on by:** `dial:ask.answer=confidence`, `dial:ask.answer=chips`, `dial:ask.answer=split`, `twist:spread`, `dial:ask.odds=even`, `dial:ask.odds=pool`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `--BB--`; Home plate + strip `--BB--`; Bell + push `--BB--`; Reveal's game slide `--BB--`

### Bracket (`bracket`)

- **G:** "Champion alive · 11 of 15"
- **C:** Your champion's path
- **E:** This round
- **F:** The bracket tree, busted picks struck
- **Grandma:** Is your winner still in. **Data lover:** Every round, points possible.
- **Turned on by:** `dial:ask.answer=bracket`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BPBM`; Games tab's card `------`; Watch along: chip + row `--MM--`; Watch along: its door `--MM--`; Games sheet row `--BP--`; Home plate + strip `--MM--`; Bell + push `--MB--`; Reveal's game slide `--BP--`
- Lane 6 part 63: Tonight doesn't apply (a sport has none). The rest are a tour's, parked with tennis and golf (the user, 2026-12-20: the big four first).
- Words only (league-moments.tsx:130, 580).
- Lane 6 part 24 (S8, sports only: tennis-bracket-world.js, the recorded 2026 US Open's 128 on a stand-in board): the page titled "Bracket", the question and its worth once under it; held, your champion's face and Show the score (the one yellow; it asks first); shown, the plate "80 of 118 right", the card your champion and where they stand ("Still in · into the round of 16", "Out in the round of 64 to Khachanov", struck) over a round switcher (R128 to F, on the round on): each round its listed matches, the winner bold, your pick underlined, struck once out, and your picks not in a listed match; "87 points so far · 103 possible". Over, the place ("4th of 4 · 87 points"). The picker by surname, chosen as the lift. The Games row "Blockx alive · 69 of 123 right" (held "Your champion: Zverev · results hidden"); the bell "Alex won the US Open bracket · You were 4th · 61 of 127 right", held "Results ready: the US Open bracket". The watch along stays M: tennis has no live view of an event's matches (BACKLOG 590's part 24 note). Home's plate isn't shot.

### A line and where it stands (`live-line`)

- **G:** "Over 41.5 · 10 so far"
- **C:** The answer chip with its standing at your moment
- **E:** Progress toward the line
- **F:** Each answer and its settle
- **Grandma:** Winning or not, so far. **Data lover:** The number against the line, the pace.
- **Turned on by:** `dial:ask.answer=overUnder`, `dial:ask.answer=number`, `dial:ask.answer=order`, `dial:ask.answer=side`, `dial:ask.settle=final`, `dial:ask.settle=stat`, `dial:ask.settle=legs`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `--BB--`; Home plate + strip `--BB--`; Bell + push `--BB--`; Reveal's game slide `--BB--`
- Lane 6 part 40, the bell mid (built: decisions.md 'Lane 6 (sports), part 40'): a call that came true before its final (an Over past its line, a part's winner at its end: lib/sports/call-settle.ts, the watch along's ticks' rule too) is told from the hourly job to who made it alone, only while they see the score, once a call: "Your call came true: Jets won the 1st half" over "Eagles at Jets · 10 to 7" (game-push.ts callTruePush; came true only: one that failed comes with the final's line); behind live on their own clock, no push, the bell's line kept till their clock reaches the moment it came true (game-pushes.ts pushCallsSettled).
- Lane 6 part 38, the bell while a call is live (decided, not built: decisions.md 'Lane 6 (sports), part 38'): no push for how a call stands ("You're winning" would buzz every lead change and say the score past the shield); one only where a call settles before the final (an Over passing its line, a part's winner at its end), told only to someone who sees the score, as a squares pay is (game-push.ts squaresPayPush): "Over 41.5 came true · Eagles at Jets", held "A call settled: Eagles at Jets".
- Lane 6 part 30 (Call it after the final): the watch along at the end (the recap) carries Your calls, folded "Your calls · 4 of 6 right", the Calls row's door opening it, each call ticked or faded, the Over's bar full and green (live-view.tsx CallsAtEnd, watch-from.tsx Recap's yours); the row's chips keep their words (a side to win is its team, "BUF"; a team's or a line's chip never shrinks, a person's gives way, the rest scroll); an Under's bar is the room it has left. The recap's game a tie at the top says "Tied 1st · Tied with Alex" (built, not shot).
- Built on the sports watch along only (sports/watch-yours.tsx:84-168).

### A slate of games (`slate`)

- **G:** "5 of 8 picked · next locks 1:00 PM"
- **C:** Matchup heads with your pick
- **E:** The week's slate, results as they land
- **F:** Piece 2's slate: heads, the couch's picks, standings, what must happen
- **Grandma:** Tap who wins. **Data lover:** Each game's split, projections, the week's math.
- **Turned on by:** `main:slate`, `dial:closes=daily`, `dial:closes=weekly`, `dial:closes=game`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `------`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `B-BBB-`; Home plate + strip `B-BBB-`; Bell + push `B-BBB-`; Reveal's game slide `--BB--`
- Lane 6 part 64: the bell part-way through a week, for someone with picks left on the games to come ("4 picks left · first locks 4:25 PM · Week 12 picks: Rams at 49ers"), shot; a week's results come once, at its last final. Behind on one of its games on your own clock, the page says which ("You're behind on Bills at Chiefs") and places wait till you've caught up.
- Lane 6 part 63: one name on every view ("Week 12 picks"); the week over on Home ("You won · 7 of 7 right") and the Games sheet, and its page once archived, shot. Tonight doesn't apply (a sport has none).
- Lane 6 part 44 (S1 chip + row, mid and final; the bell before): the watch along's Pick'em row says the lead's own fact ("Tied 1st" over "With Sam"), and while another final of the week is hidden from you no place, the chip "–" over "2 results hidden" (the door counts the same; the game on your screen "Watching"); at the week's end "2nd" over "Jordan won", a team pick "✓ Won by 7". The bell before the locks "3 picks left · locks 1:00 PM".
- Lane 6 part 39: the Games sheet's row before the week ("Pick 3 more · locks Thu 1:00 PM", the first lock of the games still to pick, as the page's "3 left, first locks Thu 1:00 PM"; "All 7 picked") and at its end ("Week 12 picks · Jordan won · you were 2nd" shown; held "7 results hidden"). Archived stays M: an archived game leaves the lists by rule (the main session, 2026-12-20).
- Lane 6: a sport's Tonight is its league's Games tab (a sport has no Tonight: night.tsx leaves one-game games out); its rows, Home's Games sheet and Home's sports rows say a week in lib/sports/game-glance.ts's words ("3 results hidden", "Tied 2nd · 1 point behind Jordan", "You won · 5 of 7 right").
- Lane 6 part 30 (the week's Pick'em at its last final, redesign-map-world.js --phase=over: Jordan every game alone): the bell's week line held "Results ready: Week 12 picks · Your result is hidden", once shown "Jordan won Week 12 picks · You were 2nd · 3 of 4 right" ("You won Week 12 picks · 4 of 4 right · Alex 2nd" for Jordan); the reveal is the slate's two-step Show scores ("Week 12 over · 4 results hidden", places held), then "3 right of 4", "It's over: you finished 2nd.", the race game by game, the table, each game ticked. A mid-week reveal (some games still to come) not shot: its letter stays.

### Bets (a bank) (`bank`)

- **G:** "Bank 640 · 2 bets open"
- **C:** Open bets with what each pays
- **E:** Settled bets
- **F:** My bets and Bets
- **Grandma:** Money now, bets waiting. **Data lover:** Return on each kind of bet.
- **Turned on by:** `twist:bank`, `twist:parlay`, `twist:double-or-nothing`, `dial:ask.answer=ticket`, `dial:multiply.on=legs`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `--BB--`; Home plate + strip `--BB--`; Bell + push `--BB--`; Reveal's game slide `--BB--`
- Lane 6 part 49 (sports only; the shows' letters unchanged: redesign-map-world.js --bank, the gallery's sp-bank on three NFL games): the watch along's chip "250 riding" then "Bank 550", its row "250 riding on 3 bets" then "Bank 550 · up 50" over a chip a bet, its door your bets a line each with each stake and what it did, everyone's bank once one has moved (bank-view.ts: each bet at your moment); the recap "Bank 550 · up 50"; the bell "Jordan won the Betting pool on Bills at Chiefs" over "Your bank 550 · up 50 · tied 2nd of 3" (game-push.ts bankPush); the Games rows "3 bets · 250 riding", over "Bank 550 · up 50 · tied 2nd" (game-glance.ts bankGlance). Frames p49-before, p49-after, p49-after-final, p49-rows.

### Payoff rules (`payoff`)

- **G:** "Only one right: 6 points" · "The pot rolls over: 3 points next week"
- **C:** The payoff said beside the answer before and after
- **E:** How the pot split
- **F:** In each answer's row
- **Grandma:** What it pays, before you tap. **Data lover:** The split math.
- **Turned on by:** `twist:split-pot`, `twist:only-right`, `twist:rollover`, `twist:majority`, `twist:beat-bot`, `dial:ask.share=split`, `dial:ask.share=only`, `dial:ask.beat.by=bot`, `dial:ask.beat.none=plays`, `dial:ask.beat.none=void`, `dial:ask.shrink.per=episode`, `dial:ask.shrink.per=change`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `------`; Home plate + strip `------`; Bell + push `------`; Reveal's game slide `--BB--`

### Season calls (`season-calls`)

- **G:** "Your winner: Jenna · still in"
- **C:** The call, alive or busted
- **E:** Everyone's calls
- **F:** Season picks
- **Grandma:** Your winner, still in. **Data lover:** Every call's odds as the season narrows.
- **Turned on by:** `twist:finale-picks`, `twist:boot-call`, `dial:ask.asked=once`, `dial:ask.closes=finale`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `--BB--`; Home plate + strip `B-BB--`; Bell + push `--BB--`; Reveal's game slide `--BB--`

### Trivia (`trivia`)

- **G:** "3 of 5 trivia right"
- **C:** The quiet expander in Last time
- **E:** Each question, its answer, who got it
- **F:** —
- **Grandma:** A quiz, kept quiet. **Data lover:** Who knows the show best.
- **Turned on by:** `twist:trivia-too`, `dial:ask.answer=trivia`, `dial:ask.settle=trivia`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBB-`; Games tab's card `--BBB-`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `--BBB-`; Home plate + strip `--BB--`; Bell + push `--BB--`; Reveal's game slide `--BBB-`

## Cards, boards, events

Bingo, squares and what happens to a season (a merge, a bounty, secret roles).

### Bingo card (`bingo`)

- **G:** "1 bingo · 2 squares from the next"
- **C:** A mini card, the marked squares lit
- **E:** The card with each marked moment
- **F:** My card
- **Grandma:** A card you mark as it happens. **Data lover:** Which moments hit, who got bingo first.
- **Turned on by:** `base:bingo`, `main:card`, `family:weekly-bingo`, `dial:get.by=card`, `dial:score.by=lines`, `dial:card.from=moments`, `dial:card.from=bot`, `dial:card.from=host`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `--BBBB`; Home plate + strip `--BB--`; Bell + push `--BB--`; Reveal's game slide `--BB--`
- Tonight shows only a muted "+1"; the watch along says "N playing" though bingo is played during it.

### Squares board (`squares`)

- **G:** "Your square 7–3 · pays at halftime"
- **C:** Your squares' digits
- **E:** The grid with the period's winner
- **F:** The board: digits, owners, payouts a period
- **Grandma:** Your numbers, and when they pay. **Data lover:** Every square's odds from the score.
- **Turned on by:** `main:board`, `family:squares`, `dial:get.by=squares`, `dial:score.by=squares`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `------`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `B-BBB-`; Home plate + strip `--BB--`; Bell + push `--BB--`; Reveal's game slide `--BB--`
- Lane 6 part 64: the page at the final and once archived, shot ("You won 4 points · Q1, Q3, Final"); behind on your own clock it says nothing of the final until you're there.
- Lane 6 part 63: the end on the Games sheet shot ("You won 4 points"). Tonight doesn't apply (a sport has none), nor an archived game on a list.
- Lane 6 part 39: Home's sports row while a squares game is on, scores shown (redesign-map-world.js --squares --quarter=3 --shown=alex): "Eagles at Jets · 5 picks · Jets lead by 3 · 22 squares" (on someone else's square beside picks: your count, never whose: part 15's call); Bills at Chiefs' final pay says "You won the final score" (it said "the final", read as winning the game: payWords and payNames).
- Lane 6 part 31: the watch along's row says the board's own lead at your moment (squares-view.ts squaresLead, shared with the board): "On your square · 4–7" live, "Riley won 3 points · none for you" at the final, held behind live as the board is ("Your 22 squares"); its chip "Yours" (green) while the score is on your square, else the place. At the final a game's door opens its row in the recap (data-sport-card); Squares' row opens to its board with the final column paid. The reveal at the final is the page lifted in place: "You won 3 points · Q1, Half, Q3", "Final · Bills 27, Chiefs 24", the pays, the board, the points (riley, show-squaresBK). Left: the reveal while a game's on (mid).
- Lane 6 part 30: the watch along's door for Squares is its board (squares.tsx SquaresBoard inset, in the game's card): "On Sam's square · 7–3 · Live · a square wins at the end of the 1st quarter", the pays as tiles, faces on their squares, the score's square ringed; never the table of four at 0. Left: the row's kicker ("Nothing scored yet": the board's sentence needs the live score and the digits in the row's read), the chip, the door's final column and the reveal.
- Lane 6 part 15 (S5): the live glance "On your square · 7–3" (beside a matchup's picks "· on your square"; never counted as a pick); the bell: the final to everyone ("Bills at Chiefs · You won 3 points", held "Bills at Chiefs is over"), a pay to its winner who sees the score ("Bills at Chiefs · Your square won the half", within the hour: unwitnessed mid-game); the plate "Take squares · the score's last digits win" with faces in one row.
- Lane 6 part 14 (S5, sports): the page's board (sports/squares.tsx): taking squares before kickoff, the digits, the pays as tiles, the live square, who has what; held, the board and no points. The Games row's move "Take your squares" and "6 squares · digits at kickoff". The live glance ("Your square 7–3 · pays at halftime") and the bell are left (BACKLOG 590).

### What changed this season (`events`)

- **G:** "Merge tonight: tribes dissolved" · "Bounty on Jenna"
- **C:** A quiet tag on the episode
- **E:** What changed and whom it touched
- **F:** Marks on the line graph and the grid where the season turned; secret roles revealed at the end
- **Grandma:** One plain line when the game changes. **Data lover:** The timeline of every change.
- **Turned on by:** `twist:bounty`, `twist:roles`, `twist:top-twist`, `dial:score.bounty.on=votedOut`, `dial:score.roles.on=out`, `dial:score.roles.on=votedOut`, `dial:score.roles.deal=random`, `dial:score.roles.reveal=end`, `dial:score.twist.who=top`, `dial:score.twist.who=bottom`, `dial:score.twist.by=episode`, `dial:score.twist.by=total`, `dial:score.twist.tie=total`, `dial:score.twist.tie=none`, `dial:on.change=teams-formed`, `dial:on.change=pairs-formed`, `dial:on.change=split-into-individuals`, `dial:on.change=merge`, `dial:on.change=swap`, `dial:on.change=newcomer`, `dial:on.change=new-phase`, `dial:on.change=swap-all`, `dial:extras.changes.ok=auto`, `dial:extras.changes.ok=maker`, `dial:extras.changes.ok=vote`, `dial:extras.changes.unanswered=start`, `dial:extras.changes.unanswered=carry-on`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `------`; Home plate + strip `------`; Bell + push `--BB--`; Reveal's game slide `--BB--`

## Marks on others

Badges and lines a module carries: captain, ×2, the cut, extras, who else holds them.

### Captain (`captain`)

- **G:** "Captain Jenna · double points"
- **C:** A "×2" tag on the captain's face, "Captain" under the name
- **E:** "+9 (×2)" on the points
- **F:** Set your captain in My team
- **Grandma:** One face marked double. **Data lover:** Captain points over the season.
- **Turned on by:** `twist:captain`, `dial:multiply.on=captain`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `--BB--`; Home plate + strip `--BB--`; Bell + push `--BB--`; Reveal's game slide `--BB--`
- The CAPT badge is a white block (BACKLOG 575.3).

### Double points (`multipliers`)

- **G:** "Double points tonight"
- **C:** A quiet "×2" tag on the episode
- **E:** Points shown with their ×2
- **F:** The header chip; the episode
- **Grandma:** Double points, said once. **Data lover:** What the multiplier added.
- **Turned on by:** `twist:finale-double`, `twist:first-double`, `dial:score.times=episode`, `dial:score.times=from`, `dial:score.times=phase`, `dial:score.times=finale`, `dial:multiply.on=when`, `dial:multiply.on=joined`, `dial:multiply.on=rank`, `dial:multiply.on=streak`, `dial:multiply.on=picked`, `dial:score.multiply.joined=draft`, `dial:score.multiply.joined=pickup`, `dial:score.multiply.joined=replacement`, `dial:score.multiply.joined=swap`, `dial:score.multiply.per=team`, `dial:score.multiply.per=slot`, `dial:score.multiply.then=repeat`, `dial:score.multiply.then=ratio`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `--BB--`; Home plate + strip `--BB--`; Bell + push `--BB--`; Reveal's game slide `--BB--`

### The cut and the playoffs (`cut-line`)

- **G:** "Above the cut by 3"
- **C:** The cut on the rail
- **E:** The cut on the line graph
- **F:** The ladder's cut and playoff lines
- **Grandma:** Safe or not. **Data lover:** Who can still make it.
- **Turned on by:** `dial:rank.cut.at=every`, `dial:rank.cut.at=episode`, `dial:rank.cut.at=phase`, `dial:rank.cut.tie=keep`, `dial:rank.cut.tie=all`, `dial:rank.cut.quiet=cut`, `dial:rank.cut.quiet=skip`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BBB-`; Watch along: chip + row `--BBB-`; Watch along: its door `--BBB-`; Games sheet row `--BBBB`; Home plate + strip `--BBB-`; Bell + push `--BBB-`; Reveal's game slide `--BBB-`

### Group slots (`group-slots`)

- **G:** —
- **C:** Slot labels in the tribe's colour
- **E:** The slot rule ("one from each tribe")
- **F:** The lineup's slots
- **Grandma:** Each slot says who fits. **Data lover:** Slot by slot points.
- **Turned on by:** `twist:group-slot`, `dial:get.across.of=group`, `dial:get.across.of=gender`, `dial:get.across.then=keep`, `dial:get.groups.own=shared`, `dial:get.groups.own=exclusive`, `dial:get.groups.points=mean`, `dial:get.groups.points=sum`, `dial:get.groups.fallback=void`, `dial:get.groups.fallback=carry-on`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `------`; Home plate + strip `------`; Bell + push `------`; Reveal's game slide `--BB--`

### Who else has them (`ownership`)

- **G:** "Only you have Jenna"
- **C:** —
- **E:** "Also on Riley's and Sam's teams"
- **F:** Castaways' holders ("Everyone", "+2 more"); Scores' "Only Sam started Jenna"
- **Grandma:** Said only when it matters. **Data lover:** Ownership rates.
- **Turned on by:** `dial:get.own=exclusive`, `dial:get.own=shared`, `twist:only`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `------`; Home plate + strip `------`; Bell + push `------`; Reveal's game slide `--BB--`

### Extras left (mulligan, buyback) (`extras`)

- **G:** "1 mulligan left"
- **C:** A tally beside the move
- **E:** When each was used
- **F:** The tally and its history
- **Grandma:** How many you have left. **Data lover:** When each was spent and what it saved.
- **Turned on by:** `twist:mulligan`, `twist:buyback`, `twist:second-pick`, `twist:replacements`, `dial:get.second.fallback=void`, `dial:get.second.fallback=counts`
- **Status** (before, draft, mid, final, end, archived): Game page `--BBBB`; Games tab's card `--BB--`; Watch along: chip + row `--BB--`; Watch along: its door `--BB--`; Games sheet row `------`; Home plate + strip `------`; Bell + push `--BB--`; Reveal's game slide `--BB--`

### Used once already (`used`)

- **G:** —
- **C:** Used faces dimmed in place, "Used Ep 3"
- **E:** Who you have left
- **F:** My pick's faces
- **Grandma:** Greyed out, can't pick again. **Data lover:** Who's left by projected safety.
- **Turned on by:** `twist:never-twice`, `dial:get.repeat=never`
- **Status** (before, draft, mid, final, end, archived): Game page `B-BBBB`; Games tab's card `------`; Watch along: chip + row `------`; Watch along: its door `------`; Games sheet row `------`; Home plate + strip `--BB--`; Bell + push `------`; Reveal's game slide `------`

## Lifecycle cards

The game before it starts, at the draft, in its finale, at the end, and archived.

### Before the start (`before-start`)

- **G:** "Starts Ep 6 · 4 playing" · "Join from Ep 6"
- **C:** The rule as pictures, who's in, Join
- **E:** How it plays in three pictures
- **F:** The page's first look: no places until it counts
- **Grandma:** What it is, who's in, one button. **Data lover:** The scoring table one tap down.
- **Status** (before, draft, mid, final, end, archived): Game page `B-----`; Games tab's card `B-----`; Watch along: chip + row `B-----`; Watch along: its door `B-----`; Games sheet row `B-----`; Home plate + strip `B-----`; Bell + push `------`; Reveal's game slide `------`
- Lane 1: no places before the start for any kind; the page's plate folds the before-the-start card ('Starts with Ep 6 · Wed 8:00 PM', who's in as faces: BeforeLine) and How it plays leads Rules; Tonight's card says 'Starts Ep 6 · 4 playing' with who's in; the watch along's chip says 'New' on a game's first night.
- Home's plate leads with the move, so a game's start isn't on it; the bell has no frame. The before world's Outlast (Couch Cup, its start set to Ep 6 on a game played through Ep 5) still counts the earlier episodes on the watch along's chip ('2nd', 'Carter Out Ep 5'): L3 checks whether an Outlast started late does.

### The draft card (`draft-card`)

- **G:** "Your turn" · "Draft Sun 7:00 PM"
- **C:** The clock, whose turn, your next pick
- **E:** The last picks
- **F:** The Draft and Board tabs
- **Grandma:** It's your turn. **Data lover:** Who's left, by projection.
- **Status** (before, draft, mid, final, end, archived): Game page `-B----`; Games tab's card `-B----`; Watch along: chip + row `------`; Watch along: its door `------`; Games sheet row `-B----`; Home plate + strip `-B----`; Bell + push `-B----`; Reveal's game slide `------`
- The Games row and Home's plate say 'Your turn in the draft' (lane 1 part 4). Tonight's board isn't drawn while a season has no results (the draft world), so it has no frame there.

### The finale card (`finale-card`)

- **G:** "You win if Jenna wins"
- **C:** What must happen for you to win, in one sentence with the faces it hangs on
- **E:** Every scenario for everyone
- **F:** The finale panel
- **Grandma:** One sentence: what you need. **Data lover:** Every path to the win.
- **Status** (before, draft, mid, final, end, archived): Game page `---B--`; Games tab's card `---B--`; Watch along: chip + row `---B--`; Watch along: its door `---B--`; Games sheet row `---B--`; Home plate + strip `---B--`; Bell + push `---B--`; Reveal's game slide `---B--`
- The page's finale card says what it hangs on, no guess ('Still in for you: Ori, Sharonda, Mike': decisions.md, Lane 1 part 5). The glance views say 'Finale next · <the gap>'; 'you win if ...' at a glance waits on finale scenarios (BACKLOG 576 (i), (k)). Home's set plate shows only with no move due.

### The win / end card (`end-card`)

- **G:** After your reveal only: "You won" · "You and Riley tied for 1st" · "Riley won · you were 2nd"
- **C:** The podium (three faces), your finish, your season in one number
- **E:** The season's line graph and its bests (best week, best pick, most left on the bench)
- **F:** The Final tab
- **Grandma:** Who won and where you finished. **Data lover:** The whole season's graph and records.
- **Status** (before, draft, mid, final, end, archived): Game page `----B-`; Games tab's card `----B-`; Watch along: chip + row `------`; Watch along: its door `------`; Games sheet row `----B-`; Home plate + strip `----B-`; Bell + push `----B-`; Reveal's game slide `----B-`
- Lane 1: the page's end card is a three-card track (who won with the podium; your season with the race graph; the season's best) and Final takes Standings in; Tonight's card says 'You won' or 'Jordan won' with the podium and opens to the season's line; Home's champion plate until the next game on the show (closable); the reveal's game slides, a winner's slide and Your season. A watcher's end lines in the bell and the champion plate's watcher form need the hub to read couch games you don't play (BACKLOG 576 (l)); Your season's picture goes to L2 ((m)). No watch along once the season is over.

### The archived look-in (`archived`)

- **G:** "Ended Ep 12 · Riley won · you were 2nd"
- **C:** The podium and your finish
- **E:** The season graph
- **F:** The Final page read-only, with the record
- **Grandma:** Who won, back then. **Data lover:** The record kept whole.
- **Status** (before, draft, mid, final, end, archived): Game page `-----B`; Games tab's card `-----B`; Watch along: chip + row `------`; Watch along: its door `------`; Games sheet row `-----B`; Home plate + strip `------`; Bell + push `------`; Reveal's game slide `------`
- Lane 1: the Final page read-only ('Ended Episode 13'), a watcher's look-in never Join; the Games sheet's Archive group; Tonight leaves archived games out by design.

## The rules every module obeys

- **Ties:** "Tied 2nd" in words, "1st" on a chip; never "T2".
- **The lock:** Said once, where the move is ("locks Wed 8:00 PM"); a slate locks a game at a time.
- **Held results:** Nothing past your own mark draws; a held number is the hatch, never a guess. Before your reveal the bell, the push and Home say only "Episode 6 results are ready · 3 games"; a game's result, "You won" and the champion plate wait for your reveal (a finale's "You won" would say who won the show).
- **One move a screen:** The move when due comes first in every view; across games one yellow fill a screen, on the soonest lock, and other due games carry the needs-you dot.
- **Numbers and words:** One number with its unit at the glance; "points", never "pts"; times as "8:00 PM"; no codes ("T2", "VS", letters for faces); "Ep 6" until the user chooses.
- **Every number opens its why:** Every number at the card and expander sizes is a 44px target opening why it scored, for that person and that episode.
- **One mark a card:** At most one mark on a card, in this order: double points tonight, the cut, extras left, captain.
- **Sealed picks:** Others' picks show as made, at the lock or never, as the game says; secret roles at the end.
- **Watchers:** On the couch, playing none of it: who leads, the night's best, Join; nobody ringed.
- **Span:** A game over some episodes says its end ("Ep 3 to 8 · 2 left") and leaves when it ends.
- **Yours is white:** One mark for yours at every size; yellow only for the one move.

Dial values that change no module (they say themselves in Rules and the move's own control): `dial:get.fallback=miss`, `dial:get.fallback=skip`, `dial:card.fallback=spec`, `dial:card.fallback=void`, `dial:closes=start`, `dial:pool.where=stillIn`, `dial:pool.where=teams`, `dial:pool.where=positions`, `dial:pool.where=group`, `dial:pool.where=props`, `dial:ask.from=cast`, `dial:ask.from=team`, `dial:ask.fallback=void`, `dial:ask.fallback=carry-on`, `dial:ask.closes=start`, `dial:ask.settle.tie=none`, `dial:ask.settle.tie=all`, `dial:rank.ties=all`, `dial:rank.ties=split`, `dial:rank.ties=none`, `dial:score.means=scores`.

## Sideways swiping, by place

The user, 2026-12-19 ~11:05 PM (relayed): "I'm open to horizontal swipe scrolling if it's clear that that ability is there. Only if you conclude it's a valuable option." Only where it's plain to see (the next card peeking, a pager or dots, arrows).

- **The watch along's overview: one card a game:** no. Settled by the user (2026-12-20, "I'd take all your recs"): layout A, the chips over one row for the chosen game. The swipe pager (layout B, tried behind ?wa=swipe) was taken out.
- **The cast rail and the field:** keep. Already sideways; a cut-off face at the edge says there is more. Keep the peek at every count.
- **Scores' episode and head to head's weeks:** yes. The ‹ Ep 5 › arrows make it plain; a swipe moving between episodes or weeks is what the arrows promise. The data lover pages a season quickly.
- **The pill tabs:** no. The season grid, the cast rail and the line graph scroll sideways inside the tabs; a page swipe would fight them, and fantasy apps keep tabs as taps.
- **The win or end card:** yes. On the page and its sheet: three cards with dots (the podium, your season on the line graph, the season's bests), the first always naming the winner and your finish so the dots hide nothing; motion-rich (the user picks motion over calm when close). In the reveal they are three slides, never a carousel inside a deck that already swipes.
- **The reveal's slides:** keep. Already paged with its progress marks; a swipe is the same as a tap.
- **Home's hero plate:** no. A carousel hides the second move; the plate says the first and "Also Pool Party and 1 more" opens the rest.
- **Home's score strip:** keep. Already sideways with a game peeking.
- **The Games sheet's rows and matchups:** no. A list scans faster than pages when you have many games; the strip already pages matchups.
- **The Games tab's cards:** no. Stacked so every game shows at once; opening in place is the expander.
- **The watch along's door:** no. One game's card; swiping to the next game is the overview's job.
- **The bell:** no. A list of lines.

## Status by view and state

Counts of modules a view carries in a state: built / partly / designed / missing (n/a left out).

| View | Before the start | The draft | Mid-season | The final | Won / ended | Archived |
|---|---|---|---|---|---|---|
| Game page | 29 / 0 / 0 / 0 | 3 / 0 / 0 / 0 | 43 / 0 / 0 / 0 | 43 / 1 / 0 / 0 | 44 / 0 / 0 / 0 | 42 / 0 / 0 / 1 |
| Games tab's card | 16 / 0 / 0 / 0 | 2 / 0 / 0 / 0 | 36 / 0 / 0 / 0 | 37 / 0 / 0 / 0 | 17 / 0 / 0 / 0 | 1 / 0 / 0 / 0 |
| Watch along: chip + row | 15 / 0 / 0 / 0 | — | 37 / 0 / 0 / 1 | 38 / 0 / 0 / 1 | 16 / 0 / 0 / 0 | — |
| Watch along: its door | 15 / 0 / 0 / 0 | — | 38 / 0 / 0 / 1 | 39 / 0 / 0 / 1 | 16 / 0 / 0 / 0 | — |
| Games sheet row | 22 / 0 / 0 / 0 | 3 / 0 / 0 / 0 | 31 / 0 / 0 / 0 | 31 / 1 / 0 / 0 | 22 / 0 / 0 / 0 | 18 / 0 / 0 / 0 |
| Home plate + strip | 22 / 0 / 0 / 0 | 3 / 0 / 0 / 0 | 31 / 0 / 0 / 1 | 32 / 0 / 0 / 1 | 20 / 0 / 0 / 0 | — |
| Bell + push | 2 / 0 / 0 / 0 | 2 / 0 / 0 / 0 | 35 / 0 / 0 / 1 | 37 / 0 / 0 / 0 | 22 / 0 / 0 / 0 | — |
| Reveal's game slide | — | — | 40 / 0 / 0 / 0 | 40 / 1 / 0 / 0 | 22 / 0 / 0 / 0 | — |
