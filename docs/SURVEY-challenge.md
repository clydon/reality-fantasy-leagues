# The Challenge: what a program can read, season by season

Looked at 2026-12-24, with no reader and no AI: every season's page on Wikipedia and on the fan wiki (thechallenge.fandom.com), through each one's API, 50 seasons. Counts only; no season's results are in here.

## The short of it

- **Seasons 5 to 42, All Stars 1 to 4, USA 1 and 2 and World Championship can be read by program from two wikis kept by different people.** Both have a chart of everybody by episode: won the daily, safe, sent in and came back, sent in and went home, quit, taken
  out by a doctor, removed, and how the finalists finished. All Stars 5 has Wikipedia's alone so far (the fan wiki has it under another name, not found yet).
- **Wikipedia has more:** a guide of each episode (the daily's name and winners, who was sent in and by whom, the elimination game, who won it and lost it) for nearly every season from 5 on, and from about 20 on **who voted for whom** in most.
- **Seasons 1 to 4 have no chart.** They're missions a team wins or loses, with hardly anybody sent home: a page of missions, which a program reads (`missionsOf`), and a reader for the write-ups.
- **There's no dataset.** One on GitHub (2020) scrapes prize money and nothing else.
- So this is Survivor over again: **program first, one reader a season for the gaps**, not a whole reading. My advice is to change the readers' plan to that.
- **TVmaze** has all 42 seasons with their dates (show 2100), USA (60545) and World Championship (66950). TMDB has photos.

## What holds it up

1. **The rulebook can't say a season that changes shape** (docs/SHOW-GAPS.md, row 2; branch `every-show`). Nearly every season from 25 on does. Casts, photos and the reading of the charts don't wait for it.
2. **Somebody who's out comes back** (row 1). Seen in the charts, a real exit and then in the game again: **26, 28, 30, 32, 36, 37 and 38.** 30 and 32 are built on it (a house for those who lost, who can win their way back). 33 is said by one wiki and not the other: to be looked at.
3. **Somebody new comes in partway, for somebody who left** (row 6 beside it): the pages of 4, 5, 8, 11, 14, 15, 17, 19, 21, 23, 24, 26, 27, 28, 30, 32, 33, 36, 37, 38, 39, 41, 42 and All Stars 1 to 4 speak of a replacement. How many really have one is counted when each is read.
4. **A pair where one leaves and the other stays with somebody new,** so the team isn't the same two all season (36, 37, 38, and as a rule of the season in 41). A cast of pairs (row 9) is two who play as one to the end. That's its own thing to be able to say.

## Season by season

People in it; the chart (rows by episodes, and whether a row is a person or a pair); votes; what's odd.

| Season | People | Chart | Who voted for whom | Its shape | Held by |
| --- | --- | --- | --- | --- | --- |
| 1 | 5 | none | no | one team, missions they win or lose together | nothing to play |
| 2 to 4 | 12, 12, 13 | none; the guide says whose each mission was | no | two teams, missions, nobody voted out | |
| 5 Battle of the Seasons | 32 | 16 pairs × 11 | no | pairs, in two teams | |
| 6 Battle of the Sexes | 36 | person × 15 | no | two teams | |
| 7 The Gauntlet | 28 | person × 14 | no | two teams | |
| 8 The Inferno | 20 | person × 15 | no | two teams | |
| 9 Battle of the Sexes 2 | 36 | person × 15 | no | two teams | |
| 10 The Inferno II | 20 | person × 15 | no | two teams | |
| 11 The Gauntlet 2 | 32 | person × 16 | no | two teams | |
| 12 Fresh Meat | 24 | 12 pairs × 15 | yes | pairs | |
| 13 The Duel | 20 | person × 15 | no | each on their own | |
| 14 The Inferno 3 | 20 | person × 15 | no | two teams | |
| 15 The Gauntlet III | 33 | person × 8 | no | two teams | |
| 16 The Island | 20 | person × 7 | yes | each on their own, then teams | shape |
| 17 The Duel II | 28 | person × 10 | no | each on their own, dailies in pairs or teams | shape |
| 18 The Ruins | 28 | person × 9 | no | two teams | |
| 19 Fresh Meat II | 26 | 13 pairs × 9 | yes | pairs | |
| 20 Cutthroat | 30 | person × 9 | yes | three teams | |
| 21 Rivals | 28 | 14 pairs × 8 | no | pairs | |
| 22 Battle of the Exes | 26 | 13 pairs × 8 | no | pairs | |
| 23 Battle of the Seasons | 32 | person × 11 | no | eight teams of four | |
| 24 Rivals II | 32 | 17 pairs × 10 | yes | pairs | |
| 25 Free Agents | 28 | person × 11 | yes | drawn afresh each week, then each on their own | shape |
| 26 Battle of the Exes II | 26 | 14 pairs × 10 | no | pairs | a return |
| 27 Battle of the Bloodlines | 30 | person × 10 | yes | pairs in two teams | |
| 28 Rivals III | 28 | 14 pairs × 10 | no | pairs | a return |
| 29 Invasion of the Champions | 26 | person × 10 | yes | teams, then two sides, then each on their own | shape |
| 30 Dirty 30 | 30 | person × 10 | yes | drawn afresh, with a house to win back from | shape, returns |
| 31 Vendettas | 28 | person × 12 | yes | drawn afresh, then each on their own | shape |
| 32 Final Reckoning | 34 | 17 pairs × 14 | yes | pairs, with a house to win back from | returns |
| 33 War of the Worlds | 34 | person × 14 | yes | pairs, then each on their own | shape |
| 34 War of the Worlds 2 | 32 | person × 14 | yes | two teams | |
| 35 Total Madness | 28 | person × 14 | yes | each on their own, dailies drawn afresh | shape |
| 36 Double Agents | 30 | person × 16 | yes | pairs that change | pairs, a return |
| 37 Spies, Lies & Allies | 36 | person × 17 | yes | pairs that change, then teams | shape, pairs, a return |
| 38 Ride or Dies | 34 | person × 17 | yes | pairs, then two teams, then pairs | shape, returns |
| 39 Battle for a New Champion | 24 | person × 17 | yes | teams, pairs and each on their own by turns | shape |
| 40 Battle of the Eras | 40 | person × 16 | not in a table | four teams, then drawn afresh, then each on their own | shape |
| 41 Vets & New Threats | 34 | person × 17 | yes | pairs that change, then more | shape, pairs |
| 42 Cutthroat (on the site) | 24 | person × 12 | yes | three teams | |
| All Stars 1 to 4 | 22 to 25 | person × 7 to 11 | 1, 2 and 4 | mostly each on their own | shape (2, 3) |
| All Stars 5 | 26 | 13 pairs × 10 | yes | pairs | the fan wiki's page |
| USA 1, USA 2 | 28, 24 | person × 11, 13 | 2 | 1: pairs drawn afresh; 2: three teams, then each on their own | shape |
| World Championship | 30 | person × 10 | yes | pairs | |

"Its shape" is as the pages describe it and is checked again when a season is read. "Shape" in the last column waits for the rulebook.

**With nothing holding them** (one shape all season, nobody back): 5 to 15, 18, 19, 20, 22, 23, 34 and All Stars 5. **Eighteen seasons,** each said by today's rulebook (`src/lib/game/sources/challenge-rules.js`). Four more were counted here at first, and wait: 27 goes from pairs to two teams and back,
World Championship's first episode is each on their own, and in 21 and 24 one of a pair went and the other got somebody new.

## How well the charts read (2026-12-24, later the same day)

Every season from 5 on reads on Wikipedia and on the fan wiki, All Stars 5 too (its page there is "The Challenge All Stars: Rivals"). A cell is read by its colour's own sentence in the legend under the chart, on its own page, never by its word: WIN is the daily on one season and the elimination on another.

- **The two wikis** say the same of what happened in all 18 seasons above, wherever both speak. They're kept by different people and surely read each other, so that's one check and not two.
- **Wikipedia's cast table** dates every exit by episode: it meets the charts in 17 of the 18. Season 6 has three exits an episode off.
- **Whose day it was is the guide's to say, not the chart's.** On most team seasons the chart marks only the few who came out of a day with something (the Tribunal, the day's leaders, the Life Saver's winner), and on 7, 8, 10, 14 and 18 nobody at all. The guides name the team, on both wikis.
- **Readings made without them:** season 42 as the site has it (every elimination winner, 18 of the charts' 19 exits) and the tape of 40 (every elimination winner, every exit before the finale). The tapes of 39 and 41 differ in a handful each, not settled whose slip.
- **The listings number an old season's episodes otherwise** (a clip show or a launch special first), so a wiki's episode is matched to the listing's by its title and its night.
- **Photos:** the fan wiki has a portrait of everybody for nearly every season; the listings credit almost nobody.

## The seasons that change shape (2026-12-24, evening)

Seventeen, made on `every-show`'s rulebook: each its own `stages` in `challenge-rules.js`. Teams made up for one day are `takesPart: "drawn"` (17, 25, 31, 35, All Stars 1 and 4, USA 1's weekly pairs), and on those the chart marks everybody in the team that won.
Pairs come from the page's own table of them (27, 33, World Championship) or a chart of partners by week (All Stars 2); USA 2's teams from its chart of sides by week, somebody changing places included. Somebody new partway: 27, 29, All Stars 3 and 4. All Stars 3 is each on their own all season and needed no stage.

## The seasons with a way back, or a pair that changes (2026-12-24, night)

Ten, on `returns` and `told-from`: 21, 24, 26, 28, 30, 32, 36, 37, 38 and 41. The charts say more than was thought:

- **A way back has a chart of its own** on both wikis ("Redemption progress", "Ex-ile progress"): who won it, who lost there for good, and in which episode (`Wiki.wayBackOf`). Where there's none (28, 36, 37, 38) the chart has somebody out and then there again, and the season's notes say why.
- **Who's with whom** is a chart too where pairs change all season (36, 37, 41: "Team progress", a partner a cell), and has teams in it once there are teams.
- **A pair of whom one had to go** is two rows: the one who stayed is in the next. Losing together is the other thing: that's somebody out, who comes back.
- Every exit, return and elimination was held against a write-up by somebody else (one reader a season). They agree on all but what's in the makers' `exits.json`: which of a week's two episodes it was.

## The plan for the readers

1. **A reader of the charts** beside `wiki-survivor.js`, for both wikis: what each word on a chart means is the same on all of them but for a few (a legend under each says so). Proved on 42, which the site has, and on 39, 40 and 41, which are on tape, moment by moment, before any other.
2. **Each season's own rules from its data,** as Survivor's are, once the rulebook can say its shape.
3. **One reader a season for what neither has,** each question asked once for the whole cast, with the write-ups in the same go. Two for the cast only where the two wikis don't name the same people.
4. **Newest first of those nothing holds:** 34, World Championship, All Stars 5, 27, 24 and down; then each group as what holds it is built.
