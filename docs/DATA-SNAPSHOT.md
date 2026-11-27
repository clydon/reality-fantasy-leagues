# Data snapshot: what a design can show

> **For a design round, and the user.** The user, 2026-11-27: a snapshot of everything we can get, "so the model doesn't have to
> overthink what is possible for us to obtain and can feel unobstructed". Before designing a screen, read its part here: what
> data exists, a real example of each, and what using it costs. **It's a floor, not a ceiling.** A design that needs something
> not listed says so in its spec, and the build plans it (the user's rule: open the engine's limits, never shrink a design
> around them). **Sports first**, for Round 1 of [PLAN-casual-first.md](PLAN-casual-first.md); shows get their part when the
> night round starts. Made 2026-11-27 from real answers; the real data stays on this machine, out of the public repo.

## The three tags

| Tag | Means | For a design |
| --- | --- | --- |
| **Free** | The app already has it: shown somewhere, or read and kept unused. | Use it. |
| **Small add** | ESPN sends it and the app doesn't read it yet, or the app can work it out from what it has. | Use it. The spec says which, and the build adds a line to a reader. |
| **Build** | New engine or server work. | Use it when the design needs it. The spec names it as a build step. |

A fourth word, **Never**, marks what the user has ruled out: ESPN's logos.

## Where the real data is

- `node scripts/dev-test/data-snapshot.js` asks ESPN the app's own questions through the app's own reader
  (src/lib/server/sports/espn.ts) and marks every field the reader touches. About 35 calls, under a minute, no database, no app
  server. Options: `--leagues=football/nfl,baseball/mlb` (any ESPN league the app has), `--team=baseball/mlb:10`.
- It writes `.ui-atlas/data-snapshot/<date>/` (ignored by git, since it holds real athletes' names). In it, `index.md` lists
  every call, its sections, and what the app doesn't read yet. Per league, each call has its `.raw.json` (ESPN's answer),
  `.read.json` (what the app makes of it) and `.fields.txt` (every field once with an example, `READ` where the app reads it).
- Mocks render real data at 390 ([DESIGN-PROCESS.md](DESIGN-PROCESS.md)). Until a Small add's reader exists, its raw file is the
  mock's source.
- Run it again on a game day to catch a game in progress. The 2026-11-27 run had none on, so in-game examples here come from
  the code and finished games.

## The moment it shows (2026-11-27)

- **NFL, Week 12 (Wed Nov 25 to Tue Dec 1).** Final: Packers at Rams (Wednesday, on Netflix) and Thanksgiving's three (Bears at
  Lions, Eagles at Cowboys, Chiefs at Bills). Next: Broncos at Steelers, Friday at 3 PM. Then ten Sunday games and Monday night,
  Panthers at Buccaneers.
- **MLB, in its off-season.** The World Series ended Oct 28 (Game 5, Brewers 4, Rays 1). **2027's schedule is out**, with
  Opening Day on March 25 (Blue Jays at Yankees). The app's own series rule found a June series still to play, **Orioles at
  Yankees, June 8-10, 2027**, and a finished one, **Guardians at Yankees, June 2-4, 2026**, which Cleveland won 2-1.

## A league

| What | Real example | Tag |
| --- | --- | --- |
| Its names | "National Football League", "NFL" | Free |
| Its season's stages, with dates | NFL: Preseason Aug 6, Regular Season Sep 6, Postseason Jan 13 to Feb 15. MLB: Spring Training Feb 19, Regular Season Mar 25, Postseason Sep 29, Off Season Nov 12 | Free |
| Its weeks or its days | "Week 12", "Nov 25-Dec 1"; MLB goes by the day | Free |
| Its conferences and divisions | AFC and NFC, then AFC East...; American League and National League, then AL East... | Free |
| The games now | this week's or today's: teams, time, channel, state, score | Free |
| Any day's or month's games | MLB on June 8, 2027: 15 games | Free |
| Its art | the app's own photo, or the couch's own picture (src/lib/sports/league-art.ts) | Free |
| Its logo | ESPN sends one | **Never**: the site never supplies a league's or team's logo (the user, 2026-11-22) |

## A team

| What | Real example | Tag |
| --- | --- | --- |
| Its names | "Pittsburgh Steelers", "Steelers", "Pittsburgh", "PIT" | Free |
| Its colour | the team's hex colour | Free |
| Its mark | the city's short code on the team's colour (TeamMark in src/new/sports/parts.tsx) | Free |
| A logo | a couch's own, seen only by that couch: shown wherever TeamMark is once it's set (/api/me/team-pictures), but today only a one-off script sets one | Free to show; uploading is a Build ([PLAN-team-logos.md](PLAN-team-logos.md)); ESPN's: Never |
| Its record and standing | Bills: 10-1, .909, streak W7, home 5-1, road 5-0, division 2-1, conference 7-1, points 326-218, +108, seed 1 | Free |
| Clinched or out | clinched a playoff place / eliminated | Free |
| MLB's own columns | Yankees 2026: games back 4.5, last ten 5-5 | Free |
| MLB's other numbers | magic number 6, playoff odds 100%, wild-card odds | Small add |
| Its standing in words | "2nd in AFC North", "6-4" | Small add |
| Its bye week | Week 9 | Small add |
| Its schedule | every game of a season: date, time, opponent, home or away, channel, result | Free |
| A series in it | Orioles at Yankees, 3 games, June 8-10, 2027 | Free (the app's own rule; ESPN's game details also say "CLE wins series 2-1") |
| Its season series with a team | Yankees and Orioles: 13 games in 2027, "starts 5/10"; "CLE leads series 1-0" | Small add |
| Its last five games | each a W, L or T with its game, so its score too; ESPN's own list: W 26-19 (OT) at Tampa Bay, W 16-10 vs New Orleans... | Free (the couch's table reads each team's last five: /api/sports/league/teams) |
| Its meetings with the couch's other teams this season | the games between them, with scores | Free (the same read) |
| Its leaders this season | passing yards, rushing, receiving, sacks, tackles, each with the leader's line | Small add |
| Its roster | 78 people: name, position, jersey, headshot, injury status | Free |
| Its head coach | | Small add |

## A game, before it starts

| What | Real example | Tag |
| --- | --- | --- |
| Who, where they play, when | Broncos at Steelers, Friday 3:00 PM ET | Free |
| Where to watch | "Netflix"; MLB: "MLB.TV" national, "Rays.TV" home, "Tigers.TV" away | Free |
| Records going in | Rams 7-4 | Free |
| Its note | "World Series - Game 5", best of 7 | Free |
| The line | "LAR -2.5", over/under 43.5 (DraftKings) | Free |
| The moneyline | -142 | Small add |
| A time not set yet | "TBD": 8 of June 8, 2027's 15 games; 7 of the Yankees' 27 June games | Small add (see Noticed, below) |
| The venue | SoFi Stadium, Inglewood, CA; outdoor | Small add |
| The weather, outdoors | rain, 41 degrees, 51% chance of rain, gusts of 29 mph | Small add |
| ESPN's matchup predictor | Steelers 50.7%, Broncos 48.9% | Small add |
| MLB's probable pitchers | each with W-L (6-6) and ERA (5.49) | Small add; ESPN names them only a few days ahead |
| The injury report | Questionable (heel); on injured reserve (knee, back Dec 6) | Free for the status; the body part and return date are a Small add |
| The two teams' division table | | Free |

## A game in progress

While a game is on and on screen, its scorebug asks the app every 15 seconds (/api/sports/now: the score, period, clock, and
football's possession and down). The app asks ESPN at most once a game every 10 seconds, and everyone shares each answer for
15 seconds. Nothing of a live game is kept in our database. ESPN's whole game, every play, passes through /api/sports/live,
which no screen uses yet.

| What | Example | Tag |
| --- | --- | --- |
| The score, the period, the clock | "6:41 - 3rd", "Halftime", "Final/OT" | Free |
| Football: who has the ball, the down and distance | "2nd & 7", "1st & Goal" | Free |
| Every play so far, its words and the score after | 180 plays in the Packers-Rams game | Free: read, and scored from; no screen shows a live play-by-play yet |
| Win probability after every play | the home side's chance, play by play: Rams 68% six plays in | Small add (a graph's worth) |
| Baseball's bases, outs and count; hockey's power play; soccer's red cards | | Small add (the code says they come "as each sport's season starts": src/lib/sports/situation.ts) |
| Pitch by pitch | each pitch's type and speed | Small add (a lot of data) |

## A game, after

| What | Real example | Tag |
| --- | --- | --- |
| The final score and winner, by period | Rams 26, Packers 13 | Free |
| The box score: every player's line, table by table | passing, rushing, receiving...; batting, pitching | Free |
| Each scoring play | "43 Yd Field Goal", 1st quarter, 9:55 | Free (the plays carry the score); ESPN's scoring summary is a Small add |
| The game's leaders | rushing leader: 32 carries, 184 yards, 1 TD | Small add |
| A recap headline and story | "... their 5th straight win, 26-13 over Packers" | Small add |
| Video highlights | 6 clips with thumbnails, 24 to 80 seconds | Small add as a link to ESPN; ask the user before playing ESPN's video or articles inside the app |
| MLB's lineups | batting order 1 to 9 with positions | Small add |
| Attendance, the officials | 75,211; 7 officials | Small add |

## A player

| What | Real example | Tag |
| --- | --- | --- |
| Name, position, jersey, headshot | (headshots from ESPN's image server, as production shows them) | Free |
| Injury status | Questionable | Free |
| Age, height, weight, experience, college, birthplace, bats and throws | | Small add |
| Season stats by category | Passing: GP, CMP, ATT, CMP%, YDS, AVG, TD, INT, LNG, SACK, RTG, QBR | Free |
| What each stat means | "AB: At Bats", "2B: Doubles" (39 of them for baseball) | Small add, and useful for casual players |
| Game by game | from each game's box score (the player's season sheet) | Free |
| Search by words | "New York Yankees" finds the team | Free |

## The couch (our own data)

From the routes, 2026-11-27 (src/app/api/sports/*, /api/me/home, /api/couches/<id>/games). All of it is Free. Examples are left
out on purpose: the couch's real data never goes in the repo. It may appear in a private screenshot story (an Artifact); anything
saved in the repo uses test people (the `zt_` fixtures in scripts/dev-test/, such as nfl-slate-fixture.js's couch).

| What | Where it comes from |
| --- | --- |
| The couch's people: name, face (their photo, or their initial on their colour), role, when they joined | /api/me/home |
| Who follows which team and league, since when, and each person's own team in a league. Everyone on the couch sees who follows what, whatever their share settings | /api/sports/couch |
| Your own follows, in the order you followed | /api/sports/follow |
| Nameplates: a face and a name beside a team (no table of their own; made from the two above) | /api/sports/couch + /api/me/home |
| Your moves due (a pick, a lineup) and their deadlines | /api/me/home |
| Every game on the couch: its name, type, players' faces, length, start, own pace or not, and whether you play | /api/couches/<id>/games |
| The real games your games are on (2 days back to 15 ahead), with your pick | /api/sports/mine |
| The couch's table in a league: each team's record, last five, and meetings with the others | /api/sports/league/teams |
| Who says they're watching a game now (only people who share Where I am, plus you) | /api/sports/watching |
| The games you watch as if live, so nothing spoils them | /api/sports/recordings |
| Hiding sports scores: a game that has begun says only "Started 8:20 PM" until Show the score. The server sends results to everyone and the phone hides them | /api/me/profile + src/lib/sports/hide.ts |
| Calls with Back and Fade; rivalry picks (others' margins hidden until kickoff); victory laps with their GIF and line | /api/sports/calls, /rivalry, /laps |
| Your solo calls and your season call | /api/sports/own |
| The league's room: one per couch per league, a thread per game, reactions, your unread count, a count per game | /api/sports/league/chat and its reads |
| The league's art: yours, else the couch's | /api/me/league-art |

**How fresh** (src/lib/server/sports/cache.ts, and each route's edge time). During a game, a week's board can be about 4 minutes
behind (ESPN's answer is kept 3 minutes, and the edge adds 1), while a game's scorebug is about 15 seconds behind. Standings are
up to 15 minutes old, a calendar a day, a team list a week.

## What a sports game can be

From the code, 2026-11-27 (src/lib/server/sports/start.ts, find.ts, src/lib/sports/slate.ts, src/lib/server/start-game.ts).
Underneath, every sports game runs over a stretch of a season's episodes. A season here is one of three things: a team's season
(each game an episode), a matchup (a few chosen games, such as a series), or a league's slate (each week, or each day, an
episode). A person can make 10 new seasons a day.

**Lengths, shortest first (the brief's ladder)**

| Length | Today | Tag |
| --- | --- | --- |
| One game | A team's game alone (Play the next game, a game's sheet) | Free |
| One day, the whole league | The engine cuts a daily sport's slate by day, but no screen asks for it. Football's slate is by week only | Small add (the screen) |
| One team's games on one day | Only through typed words ("the Knicks game tonight") | Small add |
| A series | A team's schedule lists each series still to finish: two or more games in a row against one opponent, at most 3 days apart (in the playoffs, any gap). It starts as its own season, up to 30 games | Free |
| A week | A league's week: the NFL's own weeks ("Week 12"); other daily leagues Monday to Sunday | Free |
| The rest of a week already begun | No. A game starts only on a week still to begin, so after a week's first kickoff the next week is the first that can start. The wizard's "Include it" adds a week that began in the last 6 hours | Build (the brief's A1) |
| A month, or a run of dates | No month length. A run of a slate's weeks or days works, and so do up to 30 of one team's games picked one by one | Small add |
| The playoffs | A league's postseason (once ESPN lists it), or one team's playoff game or series. No screen asks for a playoffs-only league game | Small add (the screen) |
| A team's season | Its regular season by default, or on through the final | Free |
| A league's regular season, or through the final | "Regular season" or "Through the Super Bowl" (step 2.7) | Free |

**Starting on a game already played.** A team sport has no catch-up start. At your own pace a game can start on the latest game
that has begun, never earlier (the user's rule: a seat is never more than one game behind). "Include it" takes a game that began
in the last 6 hours, with picks open until its results are in. Golf, racing, MMA and tennis at their own pace can start on any
event already played, even in a finished season. So the brief's "start a game on an earlier episode while behind" (Part B) is a
Build for team sports.

**Who needs a couch.** A start from the sports screens needs a couch today (the code: "C4 brings solo play"). The wizard and
your own calls don't.

**Player pools**

| Pool | Today | Tag |
| --- | --- | --- |
| One team's players | A draft or picks on a team's season use only that team's players | Free |
| Both teams in one game | One game of a team's season, or a matchup | Free |
| A whole league | A slate. Its pool grows as games are linked, from 3 days back to 8 ahead | Free |
| A division or a conference | No such pool. The pool's filter takes any list of teams, and the divisions are in the standings | Small add |
| By position, or by what's known of each player | Filters on positions and the show's properties | Free |

**Game types.** The engine has three families: drafts and lineups (season-long leagues, short drafts, best ball, categories,
roto), questions (Pick'em, Pick a few, brackets, and every extra below) and squares. Each sport's defaults
(src/lib/sports/defaults/*.json):

| Sport | Games |
| --- | --- |
| Baseball, basketball, hockey | Season-long league, Short draft, Pick'em, Pick a few, Categories, Roto, Best Ball (basketball adds Squares) |
| Football | Season-long league, Short draft, Pick'em, Pick a few, Best Ball, Squares |
| Soccer, golf | Season-long league, Short draft, Pick'em, Pick a few, Best Ball |
| Racing | Season-long league, Short draft, Pick'em, Pick a few |
| MMA | Season-long league, Short draft, Pick'em |
| Tennis | Season-long league, Short draft, Pick'em, Bracket |

A "Season-long league" is a full roster drafted, a lineup each week and a head-to-head opponent each week. A "Short draft" is
everyone drafting a few players for one game, a team's next few or a week, every one of them scoring. Brackets play on the
playoffs of MLB, the NBA, the WNBA, the NFL, the NHL and the WTA. The wizard's gallery has 48 bases for sports, 14 of them marked
coming, which means not playable yet (each a Build): dynasty, salary cap, against the spread, survivor pool, beat the streak,
score predictor, first scorer, cup bracket, live calls, one and done, tiers, budget, fight-card pick'em and method of victory.
The whole catalog: [CORE-GAME-CATALOG.md](CORE-GAME-CATALOG.md).

**Locks.** Each sport has a rhythm: daily (MLB, the NBA, the WNBA, the NHL, college basketball and baseball, tennis), weekly
(football, soccer), or each event's start (golf, racing, MMA). A game can lock at each game's start, at the day's first start, at
the week's first start, or player by player, each at their own game's start. On a league's weeks, each week locks at its first
game, and a pick on one game can lock at that game's start. Pace is live, your own, or strict.

**The extras** (the brief makes each a suggestion on the league's page)

| Extra | When it fits | What it is | Tag |
| --- | --- | --- | --- |
| Rivalry | Two couch members' teams meet | Winner and margin on that one game. Sides show as they're picked, margins stay hidden until kickoff. Starts on the first tap; the rival fan gets one ping | Free |
| A fan's call | A couch member's team plays (not a rivalry) | Pick'em on that game with picks shown. The fan calls it, and friends Back or Fade it. Starts on the fan's first call | Free |
| Victory lap | After a fan's team wins | Not a game. One prompt to post a GIF and a line, open until the team plays again | Free |
| Your own calls | No couch needed | One standing Pick'em per fan per team, from the first call to the regular season's end | Free |
| The season call | A team's season under way | How many of their remaining games they win, asked once | Free |

**Leagues.** Nine families. Football (the NFL, college), basketball (the NBA, the WNBA, men's and women's college), baseball
(MLB, college), hockey (the NHL), soccer (every league ESPN has), golf (the PGA Tour and seven more tours), racing (NASCAR's
three series, F1, IndyCar), MMA (every promotion; stats for the UFC only) and tennis (the ATP and WTA, scores only). Golf, racing,
MMA and tennis are event sports: each event is one game, with no weeks.

## Noticed, not fixed

- **A game whose time isn't set yet** comes from ESPN at 04:00 UTC, which is midnight Eastern, with `timeValid: false`. The
  reader doesn't read `timeValid`, so wherever the app shows such a game's time, it would read as 12:00 AM. That matters to
  any 2027 MLB calendar: 7 of the Yankees' 27 June games are still TBD. For Round 1 to take, as a Small add (BACKLOG 265).
- **"Play this week's games" after the week's first kickoff** (read from the code, not run). The button shows while any of the
  week's games is still to come ("Pick'em on every game still to come · 12 games"), but the server starts the next week still to
  begin, so on Friday of Week 12 it would start Week 13 (src/new/sports/sheets.tsx LeagueStart; start-game.ts startFrom). The
  brief's A1 decides what the rest of a week is; until then the words and the start disagree (BACKLOG 266).
- The server can make a league game by the day or for the playoffs only, but no screen asks for either.

## Shows

Not yet: the night round adds this part. Until then, the UI Atlas's recorded bundles hold every read of the show fixtures
([UI-ATLAS.md](UI-ATLAS.md), "Data modes and their limits").
