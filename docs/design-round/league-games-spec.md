# A league's Games tab: how we're doing, and what's on

> **Status (2026-12-24): the user picked Us, with One sheet inside it (7:13 AM), and it's being built, a step a commit: [section 12](#12-as-its-built).** Story: https://claude.ai/artifact/4GJLb9zbXTtKFPBTz3Ydup · to tap through: https://claude.ai/artifact/Qv4Gfofk9ATVvWxRcTUXJn.
> Lab: `src/new/dev/league-games-lab/` (`/home/league-games-lab` in development; `scripts/dev-test/league-games-static.js` with no server; `league-games-shots.js` its pictures and its walk).
> Scope, as the user corrected it at 1:10 AM: the Games tab and what opens from it. Schedule, Players, Chat and the matchup's page stay as they are.
> Before it: [the tab's first spec, November 22](league-games-spec-2026-11-22.md).

**The user, 12:43 AM:** "I'm so confused how to start a game vs see old games vs see a comparison against anyone else on the couch that made a call or played that week. For instance I'm pretty sure [a friend] played some pickem but I have no clue how to find it."
**And 12:59 AM:** "all too often I try to show off this app and get lost or have trouble explaining, it should be intuitive and easy to explain too."

## 1. What's wrong (seen on what's live, 5.7, with a couch made to match theirs)

| They wanted | Today |
|---|---|
| How a friend did last week | Nowhere. Everything over "With the couch" is only games you're in. A game nobody else joined shows to its maker alone once it's closed (`joinable`, couch/join-game.tsx); before that it's "Playing alone · 1" |
| Themselves beside the friend | Nowhere. In a game you shared the friend is a face; what they picked is another tap in |
| To start something | A grey line under up to twelve tiles, whose headings ("Next game", "This week", "The season") are what a list of *your* games would be called |
| To look back | Two different lists: Results on the tab, All results in Your picks. Past weeks' come in no order (section 9) |

One friend's week is seventeen things there: sixteen "Who wins" games and a week's Pick'em. **Nobody thinks in those. They think "how did Riley do".** So the thing to show is a person's week, not a game.

## 2. The words

| Word | Is |
|---|---|
| **a game** | a football game, or one we play. The tab never lists the first kind without our picks on it |
| **a pick** | who you said wins. The same act whether it was a tap on a card, a one-game Pick'em or a week's sheet |
| **last week · this week · all season** | how old, and how long. The same words wherever a length is said: the table's columns, the list's headings, Start a game |
| **tonight** (or Today, Tomorrow, Thursday) | a game of ours on one real game, said by when it's played. "One night" was wrong at 1 PM on a Sunday, and "one game" means two things |
| **what's on** | the night we watch together, and our games that are going |
| **Who's watching? · I'm in** | the watch along, before it starts. Its own name comes with the button that opens it |
| **16 winners to pick** | what's due. Not "16 games": a game is also what we play |

Gone from the tab: Prop sheet, slate, Longer games, No result, Who wins (as a name), Playing alone.

## 3. What each number means

- **"9 of 15"** is right picks of the games that were decided. A tie counts for nobody and isn't in either number, so it says **Tie** under the pick: sixteen games and "of 15" has its reason beside it.
- **A real game counts once**, however many of our games asked it. Riley's sixteen one at a time and the same sixteen in her sheet are sixteen.
- **Two different picks on one game:** the week's sheet is what counts and what shows; the other stays on its own game's page. With no sheet among them, or two sheets that differ, it counts as neither. It isn't rare: three of sixteen, in the week that couldn't be found.
- **Only who wins.** An over/under, a player's yards, a bet: those stand on that game's own page and in the list of what we play. The user's own "11 of 25" becomes **10 of 18** (counted on the December 22 copy; the drawings' made-up couch goes to 10 of 23, and this line said that was the user's too, wrongly, till 4:30 AM). The other seven were three over/unders, a passer, a 1st half, a 4th quarter and a total: one right.
- **This week leads from its first final:** its column comes first and the order goes by it (most right, then fewest wrong), last week's settling who's level. Till then last week leads: on a Thursday at 12:43 AM that's what there is to ask about. Somebody who picked nine isn't above somebody who picked fifteen on percentage; percentages are one tap in, each with its count beside it.
- **Nothing picked** is an empty place once the week's games have begun (a nought reads as a bad week), and "not yet" while they still could.
- **The bright number** is the best of that week. Not a tick: a tick only means right. **Nobody's lit over the season**, where one of you may have picked twice as many: 10 of 23 lit over 9 of 15 told both readers the wrong one was ahead.
- **How often each of you is right** (one tap in) lights somebody only where they're clearly ahead: five picks each at least, and five points in a hundred. Two and a half more in a hundred over 22 picks is luck.
- **A line starts where somebody started.** Riley's first picks were week 15's, so there's no line along the bottom for 12 to 14.
- **"1 left to pick"**, under a friend who's begun on the week that's due. Nothing under somebody who hasn't begun.
- Left out: *with the points*. Nobody here picks against the spread, and both readers stopped at it.

## 4. What may be seen

- **A friend's pick shows as it's made**, on every page, in a game nobody else joined too (the user, December 19: "Don't hide picks until kickoff"; settled again December 24, after this page was first drawn to hide them till each game started).
- **A game started "Just me"** (nobody else may join, and only its maker in it) is in nobody's table, its maker's own line included, so the couch's numbers are the same on every phone. A game anybody could have joined is, though nobody did: that's Riley's week.
- **Held scores** hold every number made from them: the column is the app's still hatch, no tick, nothing faded, and the season counts only what's been shown. What people picked still shows: a pick isn't a result. One button shows the lot, one eye shows one.
- Somebody not playing isn't in the table, and isn't nagged.

## 5. Three ways, one sentence each

| | Us | One sheet | Three rooms |
|---|---|---|---|
| **The sentence** | "How we're all doing, and what's on." | "Everybody's picks on one sheet." | "Play, how we did, the season." |
| **Made of** | people | football games | what you came to do |
| **First** | what's due · a line a person: this week, last week, season | what's due · the week's games, a column a person | what's due · what you can play |
| **A friend's week** | tap the friend: you and them, a side each | tap their column: the two of you, what you split on first | second room, tap the friend: both faces on the teams you took |
| **Start a game** | one button beside What's on | the same | three doors, at the foot of the first room |
| **An old week, and what we played in it** | Last week's games, then the arrows | a chip a week | second room, the arrows |
| **Best at** | saying out loud; a friend's number with no tap | seeing everybody's picks at once | telling starting from looking back |
| **Costs** | who picked what is one tap in | the longest page; on a couch of five the columns are narrow | last week is always a tap away, and tabs sit under tabs |

**What opens, whichever is picked** (each a page with its own sentence):

| Page | Said out loud |
|---|---|
| A friend | "You and Riley, game by game." |
| A week | "Everybody's picks that week, and what else we played." |
| The season | "Who's ahead, and how often each of us is right." |
| Your picks | "Tap who wins." |
| Start a game | "Tonight, this week or all season." |
| Ask a friend | "They type four letters and they're in." |

### Two cold readers (3 AM, December 24)

Two AI readers, given pictures only and told what a tap brings up: **Rose**, 71, who couldn't open a PDF last week, and **Dev**, who runs an office pool from a spreadsheet. Their seconds are guesses, the project's notes were in their context, and they read the version before the fixes under the table.

| | Today | Us | One sheet | Three rooms |
|---|---|---|---|---|
| Rose, after five seconds | "Football scores, and a report card on his guesses" | "He and Riley guess who'll win the football, and this keeps score. Riley's ahead" | "Which team each of them picked last week, with a green tick if they were right" | "It wants him to guess sixteen football games by quarter past eight tonight" |
| Dev, after five seconds | "It's his NFL page, a log of picks he already made" | "It's their pool page: picks are due tonight, and here's the score between them" | "That's my spreadsheet: him against Riley, game by game, last week" | "It's where you put in this week's 16 picks" |
| How did Riley do last week? | both gave up | 0 taps · 8 s, 3 s | 0 taps · 10 s, 3 s | 1 tap · 20 s, 5 s |
| Start a game for this week | Rose gave up · Dev 35 s | 4 taps · 60 s, 14 s | 5 and 4 taps · 75 s, 14 s | 4 taps · 60 s, 18 s |
| What did you play last week, and how did it go? | Rose wrong · Dev 35 s | 0 or 1 tap · 10 s, 12 s | 0 or 1 tap · 12 s, 15 s | 1 tap · 20 s, 12 s |
| Where did you two differ, who was right? (Dev) | gave up | 1 tap · 8 to 30 s | 1 tap · 12 to 30 s | 1 tap · 40 s |
| Better at underdogs, and week by week? (Dev) | weeks only | underdogs, and the weeks' shape | the same, a tap more | the same |

**Both would rather have Us.** Easiest to explain: One sheet for Rose ("I can point: he said Eagles, Riley said Seahawks, Seahawks won"), Three rooms for Dev ("needs no pointing").

**The pick: Us, with One sheet inside it** as the week's page ("Last week's games"). It answers the question with nothing tapped, and keeps the page that's easiest to point at one tap in.

What they tripped on, and what was done: Riley's row had no arrow (it has; so have the sheet's heads) · a tie was never called one (Tie) · you were on the left on one page and the right on the next (always the left) · "16 games to pick, by 8:15" read as all sixteen due (the first game starts at 8:15) · "game" meant two things ("16 winners to pick"; Tonight for One night) · the season's bright number, its graph and its percentages said different people were ahead (section 3) · the graph fell and nobody's total can (it adds up now) · Riley's line sat at nothing for three weeks (it starts where she did) · "in what?" (Who's watching?) · a plus with a little person (Ask a friend) · two bare numbers for a fantasy matchup (words) · nowhere for a game of ours that's finished (What else we played) · Three rooms' doors all opened on the same length (each on its own) · who won each week, and who hasn't finished picking (both there now) · Pick'em in Start a game looked like a second one (says Always on).

Left as it was: Following, and Week 16 said twice (the league's own bar) · names of games nobody explains (Guillotine league, Best ball): the app's own, each with its line.

### The walk ("here's the NFL · here's what's on · here's how Riley did · want to play tonight's game?")

From the league as it opens, on Schedule. A look is something they'd have to scroll or hunt for.

| | Taps | Looks | Back leaves them |
|---|---|---|---|
| Today | 1, then stuck: Riley's week isn't there | 3 | |
| Us | 1 to say all four; 1 more to open Riley | 0 | on the tab, where they were |
| One sheet | 1, and 1 to open Riley | 1 (tonight's game is under the sheet) | on the tab, where they were |
| Three rooms | 3 (Games, How we did, Play again) | 0 | in the room they left |

## 6. Every length and kind, and where it goes

Everything we play besides picks is **one line in one list**, under one of three headings, so its length is where it stands: **Tonight · This week · All season**. Each line says where it stands in words ("You're ahead of Riley, 31 to 22"), never two bare numbers.

| | While it lasts | Once it's over |
|---|---|---|
| **Tonight:** Squares, a game-night draft, over or under, pick a few, a betting pool on one game | under the day it's on, by its game | off the list by the next morning, onto its week's page: "Squares, Bills at Packers. Sam won the half, Riley the game" |
| **The watch along** | the night's card, over the list | one line, "Mo won, 340 points", on the tab until the week ends, then on that week's page |
| **This week:** picks; a confidence pool; a one-week draft | picks are the plate on top; the rest a line | the week's page, under What else we played |
| **All season:** fantasy football, a guillotine league, best ball, head-to-head picks | a line each: who you're against and how it stands | stays till the season does, then says who won it |

**Picks aren't started.** A week's Pick'em is there every week for whoever follows the league: the plate opens it from the day the league's own week turns, and a tap on a Schedule card is the same pick. On a Tuesday, with the week over and the next one not begun, nothing's asked for. In Start a game, Pick'em is the first line of This week, says "Always on", and opens it.
**What people can't play yet:** a pool where a wrong pick knocks you out isn't built for a sport (`sp-survivor` is "coming" in `start-gallery/sports.json`). The guillotine league stands for that kind here: it can be played.

## 7. The people

| Who, when | What they see first | Taps |
|---|---|---|
| **The owner, 12:43 AM Thursday** | 16 winners to pick, the first game at 8:15 PM tonight · Riley 9 of 15, You 5 of 9 | 0 to the number, 1 to the games |
| **The one who forgets, Sunday 11:40** | "6 winners left to pick. The next game starts at 1 PM today" and the button | 1 |
| **The regulars, Sunday** | that; this week, last week and the season in one table, and who hasn't finished picking; how the fantasy matchup stands | 0 |
| **The regulars, Tuesday** | "Nothing to do. Week 16 starts Thursday at 8:15 PM." and the week's table | 0 |
| **The data lover** | the table; then every number's games. All season: right picks added up, who won each week, favorites, underdogs, your own team | 1 |
| **The one who drives by** | tonight's card: I'm in. A pick is a tap on Schedule as ever, and it counts | 1 |
| **Somebody who only watches** | the same page; no plate, and not in the table | 0 |
| **Scores hidden** | "All 16 picked"; the week's column hatched, one button to show it | 1 |
| **A couch of one** | "Nobody's picked yet" · Ask a friend | |
| **A couch of twelve** | the best four and you; All 12 of you | 1 |
| **Out of season** | last season's table; "The season starts September 9"; the list empty; Start a game stays off | |
| **The NBA's forty-five games a week** | columns Last night (Tonight, from its first final) · This week · Season; a night's page lists only the games somebody picked | |

### The big days

An event is big because it's big on the page: the two teams' colours at full width, the hour, who's in. Its name is plain words. No badge, picture, slogan or countdown.
- **Super Bowl:** the card stands over everything, at the matchup's own size; five faces, "Five of you".
- **Thanksgiving:** its name once, its three games in one panel. The one between two of your teams stands taller, with Sam's face by the Eagles and Mo's by the Cowboys: that's all a rivalry needs.
- **A World Series:** tonight's game, and under it the seven squares of the series, whose each one was, how it stands in words, and who said which team.

### The friend who never does sports (Casey, the Super Bowl)

1. **Sent:** Riley's message and a link with the two teams on it.
2. **Opens** on the game itself, never the league: who's in, a hundred squares, one line ("You win if the score lands on your square"), one button: **Give me ten squares**.
3. **Done.** "These ten are yours. We'll tell you if one of them wins."
4. **Sunday:** one notification when one does.
5. **After:** one card on her Home, who won, Put it away. She doesn't follow the NFL, it isn't among her shows, nothing asks her for picks. Joining one game must not put its team's season on her list (today it does: section 9).
6. **The regulars see** her face on that game's line: "Casey's in."

## 8. The watch along's card, in three places

One card, the same on the league, on Home and on the Games page (`parts.tsx` NightCard):

| | Says | Its button |
|---|---|---|
| **Before** | the two teams, the hour (and the day, where it isn't today), who's in | Who's watching? I'm in · Ask a friend, with four letters |
| **While it's on** | the score (or that it's hidden), everybody's points | Watch along: on the league, the page's one yellow, and the picks plate goes quiet; on Home and the Games page an outline, since each has a yellow of its own |
| **Over** | one line: "Mo won, 340 points" | opens that game's page |

- **On the league** it heads What's on, and leads the tab while the game's on.
- **On Home** it stands under the row of shows, over the leagues' lines (its top edge shows at the foot of the first screen), on the day it's played, for whoever's in or follows either team. Not before, and nothing for somebody who does neither. *The bigger version, not drawn:* on the night, that league's own channel says it in Home's five lines, and I'm in is the one thing it asks.
- **On the Games page** it's first, over your games in a row.
- The next morning the line stays on Home till noon, on the league till the week ends.

**What's built and what isn't.** The app's own watch along has the couch's points already (`midgame.ts`; `call-points.ts` works out each bank), so "Mo won, 340 points" is there to be read for the couch. A **room friends join with four letters** is a page of its own at Cloudflare that never reaches the app (docs/RELEASE-ROOMS.md on `rooms`). For Lena to be on the card, the host's phone would have to send the room's last table to the app as it ends, and "I'm in" would have to open a room for that game. That's a step of its own, after rooms are live.

## 9. What's wrong in the app today (found on the way; BACKLOG 897 to 901)

The first two are mended on this branch (4:45 AM): one line, `matchup-order.ts` startOf. On the user's own games the tab opened on fourteen results from Z to A, and opens on Monday's one now.

| Where | What |
|---|---|
| `src/new/sports/your-games.tsx:132, 168, 175` | **Past weeks' results come Z to A.** A game that's over is given no start (`r.t.next` is null once it's played), so every one of them sorts as "never", ties are broken by name, and the list is turned round: Vikings, Steelers, Ravens. The user's own picture shows it. The read has the start already (`mine.ts` `GameTimes.at`), so it's `r.t.next ?? r.t.at` |
| `src/new/sports/your-games.tsx:438` | The same missing start makes "the newest game day" every past week at once, so the tab opens on all of them ("11 more results") where it means to open on one day |
| `src/new/sports/results.tsx:126 to 137` | A game picked twice (alone, and in the week's sheet) counts twice: a friend's own page says 17 of 30 right for sixteen games. `pick-record.ts` counts it once for Help me choose, but takes a sheet and a single as equals and a quarter's "Who wins" as the game's: on the user's couch it says 7 of 12 and 10 of 19 where the table says 9 of 15 and 10 of 18. Both should ask the read in section 10 |
| `src/lib/server/couch-joins.ts:839` with `follows.ts:19` | Joining one game on one matchup puts that team's whole season on your list of what you watch |
| `scripts/dev-test/scoring-lab-static.js` | Since 5.7 its still page can't be built: `new.css` opens with an `@import` of its own (`new.css:3`) that isn't found from `globals.css`'s folder. `league-games-static.js` takes the line out |

## 10. What the server answers

**The read is built (4:45 AM, December 24), and nothing in the app asks for it yet.** `GET /api/sports/couch/picks?couch=&league=` is the first screen; with `&round=2026-12-16`, a round by its first day (a daily league's own night), it's that week opened, for its sheet and for you and a friend. `src/lib/server/sports/couch-picks.ts` asks, `src/lib/sports/couch-picks.ts` decides what may be said, `tests/sports-couch-picks.test.js` takes each rule away.

| The lab's shape (`model.ts`) | Where it is now |
|---|---|
| `cols`, `rounds`, `tally()`, `inOrder()`, `leftOf()` | the table: `cols`, each person's count a column and a round, in their order, `left`. No picks and no results go with it: the counts are the server's |
| `due` | the table's `due`: the round, how many it has to pick, how many you have left, when the next one starts |
| `games`, `picks`, `teams`, `gamesOf()`, `pairOf()`, `cameOf()` | a round's `games` (its state, its score and winner once they may be said, who was favored), `picks`, `teams` (letters and names; the phone's list has the colours). `before` and `after` are the arrows |
| `ended` | a round's `ours`: the couch's other games that ended in it. How each went is in words the phone has already (`useGlances`) |
| `held` | gone: a held game says `held` and nothing else |
| `nights` | the week's read, who's said they're watching (`useSetWatching`'s), and the night's banks (`midgame.ts`) |
| `playing` | today's: your games (`useLeagueGames`), the couch's to join (`useCouchToJoin`), each one's words (`useGlances`) |

Not in it yet: the closing line's splits (favorites, underdogs, your own team), and a series as a column.

**What it never says**, each with a test that fails when its guard is taken out (39 taken out one at a time, 39 caught): anything of a game made Just me; anything to somebody not on the couch, or of somebody who's left it, or who watches the league privately; a right, a wrong, a tie or that it's over, on a game whose score the reader holds, in any count, the season's and the order they stand in included. Held is the phone's own rule (`hide.ts` gameScoreFor) with the league's own switch first (`show_follows.results`, as `guard.ts` has it); where two of a league's seasons disagree, the one that waits. The tests ask it one way: two couches alike but for the thing nobody's to be told, and the whole answer has to be the same to the letter.

**How heavy.** One question to the database, whichever's asked; the league's calendar and hold window beside it, kept two minutes. A request is two trips in a row, the sign-in's and this one. On the user's own couch (the December 22 copy, on this PC): the table 12 to 25 ms (it was busy), a week the same, 1.2 and 7 KB. Twelve people who've picked every game since September: about 70 ms and 15 KB. The settings of a game carry its show's rulebook, 27 KB, so they're opened once a game: opening them for each thing asked was three quarters of the time.

It changes only when a game starts, ends or somebody picks, and it's each reader's own (what they hold is theirs), so it's never kept at the edge.

**`&season=1`** (the season's page) is how often each of us is right, on favorites, underdogs and our own teams' games: counts, never a pick or a line. **The table also says** which of the couch's games are the week's picks and nothing more (`justPicks`: they're not said again as games of their own), which one is the week's sheet (`due.sheet`), and which week isn't over yet (`rounds[].open`: nobody's won it).

**`POST`, the same address,** picks: `{ league, picks: { event: side | null } }`, or `{ league, open: event }` for the sheet that game's week is on. `src/lib/server/sports/week-picks.ts`; `scripts/dev-test/check-picks-once.js` walks it through the real routes.

## 11. What to build first

1. **The table with a friend's page,** on the read above. It answers the user's own question and changes nothing else: How we're doing goes in over today's tab.
2. **What's on**, one list under three headings, and one Start a game button; the tiles, Rivals and Results come out.
3. **The week's page and the season's**, taking over Your picks.
4. **The night's card** on the league, then Home and the Games page; the line the morning after. The room's table is a step after it.
5. **The big days**, then joining one game without its season going on her list.

Everything somebody can do on the tab today keeps a place:

| Today | Goes to |
|---|---|
| Your picks, its weeks, kinds and teams | All season, and your own line on it. *By kind* (over/unders against winners) goes to the season's page as a line each: not drawn |
| Your move, Live now, Coming up | the plate; the list, by its night |
| Longer games | This week · All season |
| Results, All results | Last week's games, and the arrows: every football game with our picks on it, then What else we played |
| With the couch, Join | the same list, Join on its line |
| Playing alone | gone: a friend's week says it |
| Next game, This week, The season, Make one on a live game, Every kind of game | Start a game |
| Rivals | Start a game, Tonight: the game your two teams play comes first (not drawn) |
| Call the season | under your team in Standings and on its page, as the league's look session has it |

## 12. As it's built

The page is `src/new/screens/league-games.tsx`; what's a league's own is in `src/new/sports/us/`; its words, its order and its counts are `src/lib/sports/us.ts`, pure, with a test for each rule (`tests/league-us.test.js`).

**The parts know nothing of sports** (`src/new/couch/us/`), so a show's Games tab can be drawn with them. Each is handed its words whole, and where a tap goes:

| Part | What it takes |
|---|---|
| `DuePlate` | the tag (which week or episode), what there is to do, until when, the button (`onGo`, or `action` where a tap saves something first), `done` (nothing left: a way back, its button an outline), and what follows in a line |
| `HowWereDoing` | `what` the numbers count, over the names, and `order`, how the list goes ("Best this week first": somebody's 122 for the season under your 109 read as a mistake); the columns; a line a person: name, a word under it, a cell a column (`n`: a count, or a word that stands for one, "1st"; `of` what, or a `note` under it, "22 points"; `yet`: there could still be one; `held`; `lit`), and a tap for the person and for each number; `aside`, as of when, beside the heading; `foot`, a line under them all; `show`, the one button for what's held; two doors at the foot. Three columns, or a narrow phone: "9" stands over "of 15", so a name keeps its room |
| `WhatsOn`, `GameLines` | the groups by how long each lasts, each with its lines: a picture, a name, how it stands in words, the dot where something's yours to do, its page, and what stands at its end instead of the arrow (Join); what's said where there's nothing; where Start a game goes |
| `StartByLength` | the lengths, each with what it covers now, Change, and what can be played for that long, a line each; the way to everything else |
| `NightCard` | a night we watch together: its picture (a league's is two teams' colours meeting, a show's its own), who's in, I'm in; while it's on, who's watching and the way to it. It heads What's on (`lead`) |
| `YouAndThem`, `PairGroup`, `PairSeason` | the two of you and a number each; a heading over some of it with how it went; the season as a pair of bars a turn |
| `Everybodys` | the heads (each person, their number and what's under it, a tap) and the lines (what each is, what's said over it, a cell a person). Past four of you the columns slide under the names |
| `Steps` | what you're on, the one before and the one after |
| `Seat` | a face, yours ringed |
| `AddedUp`, `WonEach`, `HowOften` | a line a person over the turns; who had the best of each; a question a line with each person's share and count |

**One pick, wherever it's made.** A week's picks are always there with nobody starting them: the first pick makes the couch's one sheet for that week, everybody's first pick puts them on it, and every other game of yours on that couch that asks who wins the same one gets it too, whichever page you picked on. A week's Pick'em somebody already started is that week's sheet. A game you start or join comes with the winners you'd already picked, so nothing's asked twice. A game ranked by how sure isn't part of it (a pick there is a rank as well), nor a bet. One tap on one game isn't a promise of the rest: Home and the bell ask for the others from your second pick on. The only one you had, taken back, takes you off the sheet again. Nobody's phone hears that you're on it, a friend's line never says you've the rest left to pick after one tap, and on the Schedule a game's card goes by the sheet even where you've a game on that one alone.

**When one of ours leaves the list:** a night's by four the next morning, a week's as the league's week turns, a longer one a week after its last game. Till then its line says how it went; after, it's on its week's page.

**Start a game opens on this week's first:** your team against a friend's, then your team's next, then two of your friends', then whatever's next; a later week only once nothing of this one is left (three days ahead, in a league with a game most nights).

**Christmas and Thanksgiving** (`src/lib/sports/big-days.ts`, `src/new/sports/us/big-day.tsx`): from the day before, a league that plays on them has the day by its name on its Games tab, with its games picked right there, by anybody on the couch who opens the page, whether they follow it or not. The rows are the week's picks' own, and one line over them is all somebody who never does sports needs: "Tap who you think wins. Riley and Sam have picked."
- *The NFL's* are that week's: a pick there is on the week's sheet, and the plate over it counts one less. On the day they stand right under that plate, as drawn; the day before, after How we're doing.
- *The NBA's* are a sheet of their own, that day's five and never that week's forty-five: "Christmas picks". A league with a game most nights owes nobody a night, so it's never a move on Home, never in What's on, and nobody's reminded of the ones they left. Its page, its row and its result say it by name: "You won Christmas picks", never "Day 63 picks".
- *A tap isn't a sport taken up:* somebody who doesn't follow the league and picks Christmas has the Home they had, a fan of another one too, and it isn't among what they watch. Their picks are a card in Your games, on Games, which is their way back to them. The first pick on another day's game is a week begun on, and Home says what's left of it till it's done.
- *In Play on a sport* it's a row by its name, first under Join in, outside the fold that keeps sports from somebody who follows none, and it opens where it's picked.
- *Scores hidden,* a game that's over says so and nothing more, and no team's record shows (it counts last night's game).
- Not built: the Super Bowl and a series by name.

**Who's watching?** (`src/new/sports/us/nights.tsx`, `src/lib/sports/us.ts` nightsOf; section 8's card, on the league alone so far): over What's on, on the day a game's played and never before it.
- *Which game:* one somebody on the couch is in for or has open, the one that's on first, two at most. While nobody's in any, a game of my own team's, else the night's own, the only one left that day; on a day of a dozen with none of them mine, nothing.
- *I'm in* is a mark on that game and nothing more (`sports_watching`, with when the game starts: migration 0515). Everybody on the couch sees it, nobody's phone hears, a second tap takes it back, and it's never "watching" till they open the game once it's on: Home, the mid-game calls and a call's push all wait for that.
- *While it's on:* who's watching, and Watch along (an outline: the page's yellow is what's due). For somebody who hides that score only who said they'd be in is told, since whoever's watching goes as the game ends.
- Left out: Ask a friend (it's the rooms', which aren't live); the card on Home and the Games page; "Mo won, 340 points" once it's over.

**To look at it:** `scripts/dev-test/page-here.js` puts any of these pages up from the source in under a minute, with no build; `league-us-walk.js` walks them as each of the people in section 7.

---

# What the eye meets first (Perception-First Design, solve)

**The problem.** Somebody opens the NFL to see how a friend did last week. The page gives them fourteen things of their own, none of them the friend's, and two dozen in all. Later, handing the phone to somebody at a party, they can't say what the page is.

| Layer | The constraint | What breaks it today | Requirement |
|---|---|---|---|
| **Foundation** | three to five things held at once, and what isn't looked at still costs | six kinds of thing on one page: a record, long games, results, joins, tiles, rivals | **R1.** At most two kinds of thing on the page, four blocks in the first view, and one sentence says it |
| **First impression** | what the page is about is settled before a word is read | grey rows of one weight; the friend is a face 24 px wide | **R2.** Faces and numbers, or the two teams, are the largest things after the title. One of each, never two of either |
| **Ease** | the same thing said the same way is taken as true | picking a winner has five names; "game" means two things | **R3.** One word a thing, one drawing for a pick: the team's letters, faded once it lost, ticked once it won |
| **Autopilot** | people look for a friend's result by the friend | it's filed under the games' names, and missing when nobody joined | **R4.** A person's week is under the person, an old week under last week. What can't be shown says why; it's never just absent |
| **The next step** | the easiest thing gets done | twelve tiles and no button; a due pick is a dot | **R5.** One yellow, on what's due, with its hour. One place to start, that asks how long first |

**Citations:** R1 Cowan (2001, 2010) on four things at once; Hassin et al. (2009) on what unattended clutter costs. R2 Lindgaard et al. (2006) on the 50 ms judgement; Leder et al. (2004) on taking in before sorting. R3 Reber & Schwarz (1999) and Alter & Oppenheimer (2009) on ease read as truth. R4 Clark (2013) on a prediction met or broken; Nisbett & Wilson (1977) on people not knowing why they looked there. R5 Hertwig & Erev (2009) on showing over telling.

**The first view, 390 by 844, in the order the eye takes:**

| | Us | One sheet | Three rooms |
|---|---|---|---|
| 1 | the yellow button and its hour | the same | the same |
| 2 | Riley, 9 | the week you're on | tonight's two teams |
| 3 | you, 5 | Riley 9, you 5, over their columns | the three ways to start |
| 4 | tonight's two teams | the first three games | |
| Must not be there | a second yellow; a percentage; a game with nobody's pick on it | every week's number on its chip | the season |

**Where each falls short:** One sheet fails R1 for a couch of five (a column each, a row a game, before anything else). Three rooms fails R4 (last week is behind a word). Us meets all five; its gap is that who picked what is a tap away, which is what that tap is for.

---

# The look (Impeccable, shape)

> Operate, inside the committed look (DESIGN.md, Prime Time). Nobody to interview: the brief and the user's words stand in.

- **Job:** a glance on a phone at night, or held out to somebody else. Success is a sentence.
- **The one bold thing:** the picks themselves. A team's letters on its colour, full where it won, faded where it lost: down a column, you see who had the better week before you read a number. That's DESIGN.md's own rule (a loser fades), not a new colour for right and wrong.
- **The plate** is the show's Games tab's, the same form: the week's tag, how many and when the next one starts, one yellow button. All picked, it stays as the way back to them: "All 16 picked. Change one until its game starts", See your picks as an outline.
- **The table:** one panel, hairlines, a line a person at 62 px, the face 36, the name 17, the count in the app's figures at 26 with what it's out of small beside it (under it, where there are three columns), an arrow at the end. The best of a week stays bright.
- **The night's card:** the matchup's two fields meeting, the hour on the bug between. Three sizes: a line, 104 px on a card, 176 px on a big day.
- **Room:** 32 px over each heading, 16 under. Two headings on the page.
- **Motion:** only what a tap changes: the sheet rises, a pick lights its half. Nothing plays on arrival.
- **A team's name is never cut short,** down to a phone 360 wide: it keeps its room and the columns of picks share what's left; past four of you they slide sideways under it.
- **Words:** as said across a table. "You picked differently. You got 1, Riley got 3."
- **States:** nothing due, due, some left; one person, two, five, twelve; nothing decided, some, all; held; on now; over; a tie; a name as long as Buccaneers.

# How three other apps answer "how did my friends do this week"

- **Splash (RunYourPool, OfficeFootballPool):** your entries, the pool, then Leaderboard instead of Picks. Everybody's picks open once the week's deadline has passed.
- **A private pick'em's help page (NFL Pick'em, unnamed):** three boards: Season Long, Weekly, and Picks by Week, a grid with a line a person and a column a game, green, red or yellow. The Weekly one opens a person to every pick they made.
- **Yahoo and Sleeper:** their help pages say how picks lock (at kickoff) and that a group has standings; neither says where a friend's own picks are. Read from help pages and search, not from the apps themselves.

What's borrowed: a week's board and a season's kept apart, a person opening to their picks, the grid. What isn't: green and red squares, and points columns nobody at a party could explain.
