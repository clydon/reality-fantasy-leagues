# Lane 6's glances: Intent (structure), 2026-12-20

Step 1 of DESIGN-PROCESS.md for lane 6 (sports) of PLAN-game-types.md: the slate, answers and live-line modules at the glance (G)
and card (C) sizes, on every view a sports game shows in. Then [l6-glance-first-view.md](l6-glance-first-view.md). Witnesses: **S1**,
the couch's NFL Week 12 Pick'em (7 games, a point a right pick, places by points); **S2**, the couch's Who wins on Eagles at Jets
(Sun 8:20 PM). People: alex (plays both; picked the Eagles), Riley and Sam (the Jets), Jordan (S1 only), casey (on the couch, plays
neither). Everyone holds sports scores by default: a score shows only after its own Show, per game, or once you watched it live.

## The job

A sports game's glance answers, in order: **is a pick due from me**, **how am I doing**, and **is there something I haven't seen
yet**. "How am I doing" is said only from games you've seen; a game you hold is said as hidden, with its Show one tap away, never
guessed around. The data lover's depth (every pick, the score, the split, the math) is one tap down on the game's page.

## What today's frames show (alex, 390 px, before/alex)

- **The league's Games tab** (league.png): under the Eagles at Jets head (which already says "Live"), five rows each say only
  **"Live now"**; the longer games say "Live now" and "Start the draft". Nothing says your pick, how it's going, or that a result is
  hidden. The Who wins row's name carries the pick, "CALL IT (EAGLES)", in tracked capitals.
- **Three names for S1:** "Pick'em · Week 12" (Games tab), "This week's picks · Week 12" (Games sheet), "This week's picks" (page).
- **The Pick'em page** (page-S1): "7 of 7 picked · next locks…", "Scores held · Show scores", then **Standings "T1" four times at 0**
  while every result is held (a fake standing) and "Get your last 7 right and 1st is yours." (a scenario computed from results).
- **The matchup page** (call-final/live/before): one state for held, live and final ("Started 9:57 PM", Watch along the one yellow,
  Show the score); the pick and the couch's sides on the head. Built and kept.
- **Home's Games sheet** and **Home** were shot loading (games.png, home-whole.png); their words in shots.json: "Bills at Chiefs ·
  Your 5 picks · 1 more". Home's sports rows skip question games; the watch along's row says "N playing"; no push or bell line for
  either game (the bell holds only "New league members").

## One model

**Where the game is, for this person:** before the first lock; picks open (some locked, some not); live; final; the week over; archived.
**Overlays:** *held* (a finished or live game in it whose score you haven't shown or watched) and *watcher* (casey).

**The held rule.** While any game a line depends on is held, the line says the hidden count and nothing built from results: no
place, no "right", no "so far", no colour, no order of faces by result. A place is never computed from the seen games alone (a place
that jumps when you show an earlier game reads as the app being wrong). The right slot becomes **Show**, which asks first in place
("Show 3 scores? Just for you"), as the matchup page's Show the score does.

**One word for the shield on glances: "hidden"** ("Score hidden", "3 results hidden"), matching the schedule's "Scores hidden";
"Held" is dropped from glances (BACKLOG 556: a newcomer read it as nothing).

**One name a game** (play-name.ts, decided in piece 3): S1 is "This week's picks" during its week and "Week 12 picks" after; S2 is
"Who wins". Under a matchup head the row says the kind alone ("Who wins"); everywhere else it adds the matchup ("Who wins · Eagles at
Jets"). The pick moves out of the name into the line.

**One row component** for the league's Games tab, Home's Games sheet and Home's sports rows (L1's R3): the name; one line (the move
when due, else the fact); the right slot (the chip, Show, or the needs-you dot). A matchup head already says Live, the kickoff and the
final, so a row never repeats them.

## The words (alex unless named)

**S1, This week's picks** (a slate leading a points race). Row: line, then the right slot. Chip: the watch along's chip on any
Week 12 game. Plate: the page's plate, Home's line and the bell's line after the push.

| State | Row line · right slot | Watch along chip · row fact | Plate / G | Push (title · body) |
|---|---|---|---|---|
| Before the first lock, picks due | Pick 3 more · locks Thu 8:15 PM · dot | Picks · 3 to pick | Pick 3 more · locks Thu 8:15 PM (the yellow) | Week 12 picks are open · 7 games, first locks Thu 8:15 PM |
| Before the first lock, all picked | All 7 picked · first locks Thu 8:15 PM | Picks · All in | All 7 picked · first locks Thu 8:15 PM | none |
| Picks open, one due | Pick 1 more · locks Sun 1:00 PM · dot | (as the row) | (as the row, yellow) | 1 pick left · locks Sun 1:00 PM · Week 12 picks: Steelers at Packers |
| Live or final, any held | 3 results hidden · Show | Picks · 3 hidden | 3 results hidden · Show scores | none |
| Mid-week, all seen | Tied with Riley · 1 point behind Jordan · 2nd | Picks · 2nd / the fact | Tied 2nd · 1 point behind Jordan | none (no push a game) |
| Mid-week, Sam behind, all seen | 2 points behind Jordan · 4th | Picks · 4th | 4th · 2 points behind Jordan | none |
| Week over, held | Week over · 4 results hidden · Show | Picks · 4 hidden | Week over · 4 results hidden | Week 12 picks are done · Your result is waiting; scores stay hidden till you show them |
| Week over, you won | You won · 5 of 7 right · 1st (green) | Picks · Won | You won Week 12 picks | You won Week 12 picks · 5 of 7 right · Jordan 2nd |
| Week over, a tie | You and Jordan tied for 1st · 1st | Picks · Tied 1st | You and Jordan tied for 1st | You and Jordan tied for 1st · Week 12 picks · 5 of 7 right |
| Week over, you lost | Jordan won · you were 2nd · 2nd | Picks · 2nd | Jordan won · you were 2nd | Jordan won Week 12 picks · you were 2nd · 4 of 7 right |
| Archived | Ended Week 12 · Jordan won · you were 2nd (Archive group) | — | the same, read-only | — |
| casey, watcher | Jordan leads · 1 point ahead of Alex (held: 3 results hidden) | no chip | the same | none |

**S2, Who wins · Eagles at Jets** (one answer against a result; the couch on two sides).

| State | Row line · right slot | Watch along chip · row fact | Plate / G | Push (title · body) |
|---|---|---|---|---|
| Before kickoff, pick due | Who wins? · locks 8:20 PM · dot | — | Who wins? · locks 8:20 PM (the yellow) | Who wins Eagles at Jets? · Riley and Sam picked · locks 8:20 PM |
| Before kickoff, picked | Your pick: Eagles · faces by side | — | Your pick: Eagles · kickoff 8:20 PM | none |
| Live, held | Your pick: Eagles · score hidden · Show | (at the watch along you're watching: never held there) | Your pick: Eagles · score hidden | none |
| Live, shown (or at your moment) | You're winning · Eagles up 4 · Winning | Who wins · Winning / You're winning · Eagles up 4 | You're winning · Eagles up 4 | none (no push a score) |
| Live, losing / level | You're losing · Jets up 3 · Losing; Tied at 10 · Tied | Losing / Tied | the same | none |
| Final, held | Your pick: Eagles · result hidden · Show | — | Your pick: Eagles · result hidden | Eagles at Jets is over · Your pick's result is waiting; it stays hidden till you show it |
| Final, shown, right | You were right · Eagles won by 7 · Right (green) | Who wins · Right | You were right · Eagles won by 7 | You were right: Eagles won · 24 to 17 · Riley and Sam had the Jets |
| Final, shown, wrong (Riley) | You were wrong · Eagles won by 7 · Wrong (red) | Who wins · Wrong | You were wrong · Eagles won by 7 | You were wrong: Eagles won · 24 to 17 · Alex had them |
| Archived | Ended Week 12 · you were right | — | the same, read-only | — |
| casey, watcher | Before: 3 picked · Join with your pick; live shown: Eagles up 4 · Alex winning; final shown: Alex was right · Eagles won by 7; held: Score hidden | no chip | the same | none |

The push's held lines go to everyone holding (the default); the result lines go only to someone whose shield is off, or who already
watched the final live. After a held push, Show on any view turns the bell's line into the result line; a second push never comes.

## Per view: what changes

| View | Job | Verdict |
|---|---|---|
| **League Games tab row** | The sport's Tonight: your stake on each game and whether it needs you | **Restructure**: "Live now"/"Ended"/"All set" go; the line is the table's; the pick leaves the name; Show in the slot when held |
| **Home's Games sheet row** | A launcher: every game, its move or how it's going | **Repaint**: the same row with the matchup in the name; sports rows get a line at all |
| **Home's sports rows** | Your sports games out front on Home | **Restructure**: question games (Who wins, More than 41 points?) included, the same row |
| **Watch along chip and row** | A two-second look: how each of your games on this game stands at your moment | **Restructure**: chips per the table; the row's fact and the couch by side as faces; never "N playing" |
| **Bell and push** | Picks open, a pick left, a result waiting, a result (shield off) | **New**: the table's lines; nothing per score, nothing per game of a slate |
| **The page's plate** | The same G at the top of the game's page | **Repaint** S1's plate; **restructure** its Standings when held: "Who's in" faces with "7 picked" each, no places, no zeros, no scenario line |

The couch's hub feed stays shielded: presence only ("Riley is watching Eagles at Jets"), never a pick, a place or a result.

## One tap down (E and F, the data lover's)

- **The row opens the game's page**; a number or chip there opens why it scored.
- **S1's page:** exact points for everyone, "5 of 7 right" each, each game's split with ticks, the games left and what must happen
  for you ("1st is yours if your 3 left are right"), shown only when nothing is held; the season's weeks on Your picks.
- **S2's matchup page:** the score, the box, the plays, the couch's sides, the chance and projected score before kickoff, records.
- **Held:** Show (asks first) on the row and the plate; Show all on the schedule.

## Left out of every glance, and why

- **Scores, ticks, places, "so far" counts and outcome colours while held:** the shield's promise.
- **"Live now", "Ended", "All set", a kickoff under a head:** the matchup head says them; "All set" says nothing.
- **"N playing":** a headcount tells nothing about your game; faces carry who's in.
- **Chance to win, projected score, records ("6W 4L 1T"), "+1 if right":** the data lover's, on the page (records also leak results).
- **"T1", "Held", a pick inside a name in brackets:** codes and words a newcomer can't read.
- **A push per score or per finished game of a slate:** one push a week for S1, one at the final for S2.

## Decisions

- **No place while anything it rests on is hidden.** Rejected: a place from the seen games only (it jumps on Show).
- **"Hidden" for the shield on glances, "Held" dropped.** Rejected: keeping "Held" (BACKLOG 556's cold read).
- **Who wins' chip is a word ("Winning", "Right"), never "Up 4"** (whose side?); the fact names the team.
- **One push at the end of each game's result, held by default.** Rejected: a push a finished slate game (seven a week).
