# Round 1, a sport is a show: the page spec

The NFL's page at 390, MLB's schedule as a calendar with a series started from it, and Start a game's lengths, shortest first.
[PLAN-casual-first.md](../PLAN-casual-first.md) Part A and its interview are the brief; [DATA-SNAPSHOT.md](../DATA-SNAPSHOT.md)
is what each screen can show. Real data: ESPN's answers of 2026-11-27 (`.ui-atlas/data-snapshot/2026-11-27/`, and
`2026-11-27-live/` for Broncos at Steelers in progress).

## What the established apps do (research, 2026-11-27, in a real browser at 390)

Shots: `.ui-atlas/stories/casual-r1/research/`.

| App | What it does | Borrowed | Not borrowed |
| --- | --- | --- | --- |
| **MLB.com, a team's schedule** (yankees/schedule/2027-06) | On a desktop, a month calendar, Sunday to Saturday. Home days are filled in the team's navy and away days are grey, each with the opponent's mark, "vs." or "@", and the time ("TBD" when unset). A series isn't labelled: it reads as the same mark on back-to-back days, and the colour block makes it obvious. **On a phone it redirects to /list**: a row a day (date and weekday, vs/@, mark, time or "W, 2-1"), a month pager, and Filters (day of week, time, home/away, opponent). | Sunday to Saturday; home filled and away outlined; the opponent's mark per day; "TBD"; W/L with the score; the month pager; home/away and opponent filters; a list under the calendar for the phone. | Tickets, offers, promotions, the notification prompt. |
| **MLB.com, the league** (schedule/2027-06-08) | Day by day: 15 games is a list, never a calendar. | The league's own schedule is a day pager and a list; a calendar only for one team. | |
| **NFL.com, schedules** | By Week, Team Schedule and Prime Time. A week pager ("Week 12 · Nov. 25 - Nov. 30"), then days as headers, each game a two-row card (team, record, score or time) with the line ("DEN -4.5, O/U 37") and the channel. | The week pager with its dates; days as headers; the two-row card with records, line and channel. | Prime Time (a TV listing, not a fan's job). |
| **A team's site** (steelers.com/schedule) | The season by week: "WEEK 1 · Sun 09/13 · FINAL", "W 20 - 13", "VS Falcons", the stadium, and the bye. | A team's NFL season as a list by week with its bye. | Stadium rows, recaps as yellow buttons. |
| **Kalshi** (category/sports/football; a market) | A game is one card: two rows, each a side with its record, its score when live, and a % in a pill **you tap to predict**. A coloured underline under each name grows with its chance. LIVE · 5 heads what's on now. Kinds of question are chips: Games, Futures, Win Totals. A market's page leads with each side's % over time as a line. | A prediction is one tap on a side, on the card itself. The card carries a number per side. The underline as a side's chance. A live count heading what's on. A game's chance as a line over time (the live game's sheet). Questions sorted by kind and length. | Money, volume, "Combo", sign-up walls. Points are never money (PLAN-sports-couch, settled 6-7). |
| **Yahoo Fantasy** (signed out: "Draft today and play in week 13!"; the matchup screen from recollection, not read this round) | It pushes a short start mid-season. A matchup is two big scores with a win-probability bar, and the rows read across. Pick'em shows each side's share of pickers. | Start any week, mid-season. Big numbers for you against them. "Picked by" as a split. | The full-season commissioner's setup as the first thing. |

**A finding to raise:** the user asked for a calendar ("undoubtedly it should be calendar view"). MLB.com itself drops the
calendar on a phone. A 7-column month fits 390 when each day holds only a mark, so the design keeps the calendar and puts MLB.com's
list under it: the calendar finds the series, and the list reads the times.

**What Kalshi gives us without odds:** a pill needs a number per side. We have three, none of them money:
1. **the couch's split**, once anyone has called it: "3 of 4 on PIT" (Small add: counted from calls);
2. **ESPN's matchup predictor**, before anyone has: "PIT 51%" (Small add: DATA-SNAPSHOT, "A game, before it starts");
3. **the line**, already read: "DEN -4.5" (Free).

So the pills show the couch's split once there is one, and ESPN's chance until then, as Kalshi's underline, never in the pill.

## The page's one job

**See what's on for your teams and your friends' teams this week, and call it in a tap.** Everything else (every team, the whole
schedule, the games you play) is one scroll or one tab away.

## Tabs

A show has Tonight · Episodes · Games · Cast · Chat. A league becomes **This week · Schedule · Games · Chat**.
- **Scores goes:** a week's scores *are* the schedule's current week (NFL.com's By Week). Schedule replaces it.
- **Standings goes:** every team in its divisions is now on This week (the user's order, answer 4), as the page's last section.
- Net: one tab fewer, one kind of thing fewer (a standings table *and* a scores list *and* a team page become one team list
  and one schedule).

## This week: content in rank order

1. **Your move**, when one is due: the strip's plate (look C, live since 2026-11-19). When the move is a call on one game, the
   plate *is* the game card with its pills, so it's one tap, not a plate and then a sheet.
2. **Your games here**, a row each, named by their three descriptors (A4): "One game · Broncos at Steelers · Pick'em", with
   where you stand ("You 2nd of 4"). Shortest first. Folded after three ("2 more").
3. **Suggested**, at most two, each dismissible, only when it fits this week (A5): "Sam's Cowboys play Jordan's Giants: call it
   together" (a rivalry), "Riley calls the Jets: back him or fade him" (a fan's call). A suggestion is a sentence and one button;
   once started, it's an ordinary game in 2.
4. **Your teams**: each followed team's next game as a game card (below). On game day, the live one leads.
5. **The couch's teams**: the same cards, each with its fan's nameplate, folded after three ("4 more of the couch's games").
6. **Every team**: standings-style, the league's own groups (AFC and NFC, then their divisions; MLB's AL and NL), a
   **Division · Conference** switch, record, and the couch's nameplates beside the teams they follow (faces with names, the
   memory "Faces with names"). A row opens that team's schedule. 32 rows hold at 390 at one line each.

### The game card (one part, used on This week, Schedule and the sheets)

Two rows, one a side, as Kalshi and NFL.com do: the team's mark, name and record, then the score (live, final) or nothing (to
come), then the side's pill.
- **Before kickoff:** a pill per side, the side's short name. A tap is your call. ESPN's chance shows as the underline under each
  name. Above the rows: the day, time and channel, and the line in words ("Broncos by 4.5").
- **After a call:** your side is filled, and each pill carries the couch's split ("3" with faces in a sheet one tap away).
- **Live:** the score, quarter and clock, and football's down and distance (Free, /api/sports/now). Pills lock at kickoff and
  show the split and who's winning their call.
- **Final:** the score, "Final", the winner bold, and your call ✓ or ✗.
- **Hidden scores** (a person who hides them): a game that has begun says "Started 3:00 PM" with an eye to show it (hide.ts).
  Calls stay visible, since they're not results.

**What a tap does (build step 1):** a call on a game is a one-game Pick'em on that game for the couch, the shortest game there
is. The first tap starts it and makes your pick; a friend's tap on the same game joins the same game. On no couch, it's your own
call (C4's solo calls, Free). This one rule replaces the rivalry's quick game, the fan's call with Back or Fade, and your own
calls as built-in features: all three are "call this game", and a suggestion only points at the card.

## Situations (each a frame)

| Situation | Real moment | What changes |
| --- | --- | --- |
| **Game day** | Fri Nov 27, Broncos at Steelers in progress (live capture) | Your team's live card leads Your teams; the live count heads the page ("On now · 1"). |
| **Midweek** | Tue Nov 24: Week 12 all to come, Thanksgiving's three on Thursday | Your move is a call due; every card has pills; Suggested holds a rivalry (Eagles at Cowboys: alex and Sam). |
| **Scores hidden** | Game day, Hide sports scores on | Started 3:00 PM with an eye; the team list without records and one Show records (A3). |
| **Solo** | No couch; following the Steelers | No couch section, no nameplates, no Suggested; pills are your own calls. |
| **Nobody following** | Following the league only | No Your teams; the first line asks for a team ("Follow a team: its games come here and on your scores strip") above the team list, whose rows each have Follow. |

## Schedule

- **The league's** (no filter): NFL.com's By Week. A week pager with dates ("Week 12 · Nov 25 - Dec 1"), days as headers, game
  cards. Daily sports page by day (MLB.com). Filters: a chip row, **All · Your teams · Couch's** plus a picker for a division
  or a conference (the user's note: "filterable by team/division/league").
- **One team's** (a team row tapped, or the picker): the team's head (mark, record, standing in words "2nd in AFC North" Small
  add, Follow, its fans' nameplates), then:
  - **football:** the season by week with the bye (steelers.com's list; bye week Small add);
  - **daily sports:** **the month calendar** (Sunday to Saturday, MLB.com's), each day holding the opponent's mark, home filled
    and away outlined, and **a series drawn as one band** across its days in the opponent's colour (MLB.com shows a series only by
    colour; we name it, since starting a game on a series is the job). Under it, the month's list (MLB.com's phone list). A month
    pager. A day that's TBD says TBD (build step 8).
- **A day or a game tapped** opens the **game sheet**: the card large, where to watch, records, the line, and **Start a game on**
  its lengths, shortest first: *This game* · *The series* (when it's in one: "Orioles at Yankees · 3 games · Jun 8-10") ·
  *The week* or *the day*. A row goes to Start a game with the length and pool filled.
- **A series band tapped** opens the **series sheet**: its games as three cards, the season series between them (Small add:
  "13 games in 2027, Yankees lead 0-0"), and one primary button: **Start a game on this series**.

## Start a game: lengths, shortest first

The sport's ladder comes from its calendar, as data (A2), each rung in the sport's own words, with its real dates and count. A
rung that can't start now isn't shown.

| NFL, Fri Nov 27 | MLB, a June 2027 day |
| --- | --- |
| One game (Broncos at Steelers, today 3:00) | One game |
| Sunday (11 games) | One day (Jun 8, 15 games) |
| The rest of Week 12 (12 games): build step 5 | A series (Orioles at Yankees, Jun 8-10) |
| Week 13 (Dec 3-7, 16 games) | A week (Jun 7-13) |
| December (Weeks 13-17): Small add | June: Small add |
| The playoffs (Jan 16 - Feb 14): Small add | The playoffs |
| The season: last, plain | The season: last, plain |

Then the pool, filled from the length (one game or a series: both teams; a week: the couch's teams; Change: one team, a
division or conference (Small add), the league), then the type, filled with Pick'em (Change: Short draft, Squares, Best Ball,
the season-long league last). Every game names its three descriptors in the sheet's title as they're chosen: "Series · Orioles
and Yankees · Pick'em". Start.

**The season-long lineup league, checked for dark patterns (A6):** it's the last type, with its effort stated plainly ("a draft,
a lineup every week, 17 weeks"), never pre-selected, never suggested, and never behind a warning or a confirm. It isn't hidden,
greyed or styled weaker than its neighbours (visual misdirection), and choosing it takes the same taps as any other. Nothing
says "Are you sure?" (confirmshaming). "Pushing" short games is order and defaults only.

## The drill tree, with verdicts

| Level | The casual's question / the sweat's | Data held | Today | Verdict |
| --- | --- | --- | --- | --- |
| League page, This week | What's on for us? / every team's form | follows, couch, scoreboard, standings | Your move, Rivalry and Also this week cards, tabs | **Restructure** (the order above) |
| Your move | What do I do now? | moves due | the strip's plate | **Keep** the plate (look C, live and proven); a call becomes the card itself |
| Rivalry, fan's call, own calls | Who's calling what? | calls, rivalry, laps | three built-in cards | **Restructure**: one game card with pills; the extras become Suggested lines |
| The game card | Who's playing, when, what's my call? / chance, line, split | scoreboard, odds, calls | three different rows | **New display** (two rows, pills, underline) |
| A game's sheet | Can I start something on this? / matchup detail | event, odds, series | the team page's sheet | **Restructure**: Start a game on, shortest first |
| A live game's sheet | How's it going? / momentum | plays, win probability (Small add) | none | **New display**: the chance as a line over time (Kalshi's market) |
| The team list | Where do our teams sit? / splits | standings | the Standings tab | **Restructure**: on This week, with nameplates; splits move to the team's schedule head |
| A team | When do they play? | schedule | the team page | **New screen**: the schedule, filtered; the team page goes (brief) |
| MLB team schedule | When's the next series? | schedule, series rule | Month (Mon-Sun, no series) and List | **New display**: Sun-Sat calendar with series bands, list under it |
| A series | Make a game of it | series rule, season series (Small add) | a row among "Start a game on" | **New screen**: the series sheet |
| League schedule | What's on this week? | scoreboard | the Scores tab | **Restructure**: the Schedule tab, by week (NFL) or day |
| Start a game: length | How long a game? | ladder pieces | team-page rows, the wizard's season choice | **Restructure**: the ladder, shortest first |
| Games tab | What am I playing? | couch games | rows by kind | **Repaint** (names by three descriptors, shortest first) |
| Chat | | the league room | | **Keep**: the brief doesn't change it, and the room per league stands (settled A1-A3) |
| An athlete | | | person sheets | **Keep**: this round doesn't reach athletes; they live inside games |

## Returns

- A tab jump replaces; a team row pushes Schedule filtered to the team; Back returns to This week at the row you left.
- A sheet closes to where it opened. Start a game from a sheet, then Back: the sheet is still there, its choice still made.
- A card's call is undone by tapping your side again until kickoff (one tap in, one tap out).

## Left out, and why

- Odds as numbers in pills, American odds, money: points are never money (settled).
- A team page: gone (brief). Its fan card becomes the nameplate; its season bar, the schedule; its "Start a game on" rows, the
  game and series sheets; Call the season, a Suggested line.
- Victory laps as a card: a one-time Suggested line after a win (assumed in the brief).
- Live points inside a game: Phase 5 (not this brief).

## Build steps the design needs

| # | Step | Tag |
| --- | --- | --- |
| 1 | **Call a game in a tap**: a call starts or joins the couch's one-game Pick'em on that game (solo: your own call). Replaces the rivalry's quick game, Back/Fade and own calls as separate starts | Build |
| 2 | The couch's split per side of a game | Small add |
| 3 | ESPN's matchup predictor (the underline), and win probability per play for the live sheet's line | Small add |
| 4 | Each sport's ladder as data (A2) | Build |
| 5 | The rest of a week already begun (A1) | Build |
| 6 | A month; one day of a league; the playoffs only, on the screen | Small add |
| 7 | A division or conference pool | Small add |
| 8 | TBD times (ESPN's `timeValid`, BACKLOG 265) | Small add |
| 9 | The season series; standing in words; the bye week | Small add |
| 10 | Suggested: one place, at most two, dismissible, fitting this week (moves C1-C4's detection) | Build |
| 11 | Schedule tab replacing Scores and Standings; team rows pushing the filtered schedule | Build (screens) |

## Open questions

1. Pills on every upcoming card: a tap starts the couch's one-game Pick'em. Or keep calls only where a game already exists?
2. The couch's real follows for the story's frames (the private Artifact can show them), or the test couch on real teams?
3. Four tabs (This week · Schedule · Games · Chat), with Scores and Standings folded in?
