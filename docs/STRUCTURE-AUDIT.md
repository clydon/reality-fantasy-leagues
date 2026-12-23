# Should each of these screens exist, and where? (2026-12-23)

> **Status (2026-12-23, evening): answered.** The eight were drawn here: https://claude.ai/artifact/E57aBZ7oa5v2cFAKJDUHNj. The user: "I'm not sold on more drastic changes but I generally agree with #4 #7. Especially 4 for consistency and predictability.
> 2 I get, end goal for games is forgetful people like Joanna who often says 'idk what to do, what's due, and where to go'".
> **4: yes** (being drawn on branch `one-face`). **7: yes** (built with the new Home, branch `home-below`, way 1). **2: yes to the aim**, seen as Joanna: what do I do, what's due, where do I go (branch `games-due`).
> **1, 3, 5, 6 and 8: not picked on 2026-12-23, and still open.** Each keeps its reason below. Bring one back when something new speaks for it: the page has changed, somebody trips over it, or a neighbouring piece makes it cheap.
> Until one is picked, a league's four tabs of December 6 (Schedule, Games, Players, Chat) stay as they are.
> It covers what [PERSONA-PASS.md](PERSONA-PASS.md) left undone and the screens that pass missed. Talk (chat, GIFs, polls, notes) and Scoring (every page that says
> what's worth what) are rounds of their own; where one of these screens touches them, it says so.

**The user:** "Some areas need some structural design decision rethinking ... make sure the component shouldnt collapse with something else or expand."

## What's wrong, in one paragraph

Each screen is mostly fine by itself. What's wrong is that **the same thing is told in several places, each a little differently, and none of them is the place.** What happened in an
episode is told in five. A person on a show opens as one of four different sheets, depending on which tab you tapped the face on. Who's the best of us is spread over seven. A game of
yours on a football game says how it stands on up to nine. Grandma can't learn where a thing is when it's in six places, and the data lover can't trust that the one they found is whole.
So most verdicts here are Fold.

## How often each is opened

The live server's request log, December 17 (9 PM) to 23 (2 PM), by the page each request came from. **One phone was signed in in that time, almost certainly the user's**, so it's a hint. A card or sheet that opens over a page mostly has no address and isn't counted; a
show opens on Tonight, which is part of why Tonight leads.

| Opened | Times |
|---|---|
| Home · a show's Tonight | 179 · 133 |
| A game's page · a show's Games · Finished games | 54 · 21 · 1 |
| A matchup (12 of them watching live) · a league's Schedule · its Games · its Standings, Players, Chat | 42 · 19 · 5 · 0 |
| Episodes · Previously on | 13 · 1 |
| Castaways · every stat | 2 · 0 |
| A show's Chat | 0 |
| By the numbers · Power rankings, Trophy shelf, Your record | 1 · 0 |
| The TV guide | 2 |
| Manage this game · Games you run, Results, Recent changes | 2 · 0 |

## The eight, in the order to build them

| | Choice | Verdict | What goes | Cost |
|---|---|---|---|---|
| 1 | **Tonight stops at last time** | Fold its lower half | Faces, who's gone, best on the night, stats, trivia, calls: each is whole on its own tab | a night |
| 2 | **A show's Games tab is a line a game** | Keep, collapsed | The open cards; the fold of small games nobody opens; "How it works" at the foot | a night |
| 3 | **An episode is told in one place** | Fold | The older episode page, Previously on, Episodes you've watched, Where everyone is, Results | a night |
| 4 | **A face opens the same card everywhere** | Fold | Four sheets and a page become one; a sport's two player sheets become that one too | a round: one night drawn, two built |
| 5 | **A sport's week holds your games** | Fold the Games tab in, split Standings out | The league's Games tab | a round: one night drawn, two built |
| 6 | **Who's the best of us is one page** | Fold | Power rankings, Trophy shelf, By the numbers, Your record, the bars on Finished games | a night drawn, a night built |
| 7 | **The TV guide is Home's week** | Fold | On TV, its four filters, its day cells; "At your own pace" | a night, after Home below the posters |
| 8 | **Running a game is one page** | Fold | Games you run, Results, the way in to three kinds of rules | a night, after Scoring |

### 1. Tonight stops at last time

**Not picked on 2026-12-23** (the user: "I'm not sold on more drastic changes"); still open.

- **Here for:** what do I do now, where is everyone, what happened last time. The tab opened most after Home (below).
- **Today:** up to 18 blocks. After the recap card come calls, the couch's talk, trivia, everyone still in, everyone gone, best on the night, the season's stats. All but trivia are on Episodes or Castaways, whole.
  On a couch of five mid-season it's 3,436 px, four phones tall, and 3,300 for somebody who only watches.
  They were put here on December 21, before Episodes and Every stat had a place of their own (both live since the 22nd), so the reason for them has gone.
- **Proposed:** where you all are · the one button · before you watch, a line a game **with your place in it** · last time's card, its best number inside it · a line for the night's talk, when there was any (the Talk round's). Then it ends.
- **Open at once:** all of it. "Read it all" opens the write-up in place. "All of Episode 8" goes to Episodes, on that episode.
- **Somebody who only watches:** the same page without the games' lines. They lose nothing; the faces are one tab away.

### 2. A show's Games tab is a line a game

**Yes to the aim** (the user: "2 I get, end goal for games is forgetful people like Joanna who often says 'idk what to do, what's due, and where to go'"). Another session's, `games-due`.

- **Here for:** how am I doing, and is anything mine to do.
- **Today:** a tall card for each of five games, five more folded away with no numbers, then small games in a closed fold whose own heading has to list what's in it.
- **Measured:** 1,914 px with five games, about 2.3 phones.
- **Proposed:** with four games or more, every game a line (three or fewer stay open cards): name, place, how far, last episode. The one that needs you is first and open. A tap opens that game's card in place, one at a time; the card has the button to the game. Under them **On Episode 9**: bingo, trivia, a call, never folded
  (trivia comes here from Tonight). Then Start a game, then Finished games as one line with its number.
- **Leaves:** polls (Talk), How it works (already behind ⋯; the Scoring round), Archived.
- **Somebody who only watches:** On Episode 9 comes first, then the couch's games to join.

### 3. An episode is told in one place

**Not picked on 2026-12-23** (the user: "I'm not sold on more drastic changes"); still open.

- **Here for:** what happened, and which one am I on.
- **Today:** told on Tonight's card, on Episodes, in Previously on, in an older sheet that Previously on and a castaway's story still open, and in the story itself. Where you are is a sheet; where everyone is is another, behind words with no label.
- **Proposed:** the Episodes tab is the place. What happened comes under the title. Every other door opens that tab on that episode. **Who's where** is one sheet: the season's episodes with everybody's face on the one they're up to; tap the one you've
  seen. On a season you play it leads to the reveal, as now. Coming back after three weeks, the strip starts at the last one you saw, with the story so far in three lines on top.
- **Goes for good:** the older page (`show/episodes.tsx`), Previously on, and Results: the older page is the only door to Results that anybody would find, and the bot, Fix and Get the results do its work.
- **Get the results** stays, one sheet, wherever a result is missing.

### 4. A face opens the same card everywhere

**Yes** (the user: "Especially 4 for consistency and predictability"). Drawn on `one-face`: [design-round/one-face-intent.md](design-round/one-face-intent.md).

- **Here for:** who's that, how are they doing, are they any good to me.
- **Today, on the same face:** Tonight opens a tall sheet (their story, their numbers, who has them). Castaways opens a page (their votes, every stat). Episodes opens a sheet of that night. A stat opens a fourth. Two of them can compare two people, each its own way. A
  sport has two more: tapped on the league's Players, the season; tapped in a game, the game's.
- **Proposed:** one card that comes up over what you were doing. Photo and two sentences · in your games · episode by episode · then closed, each with its number showing: votes, every stat, their story · Compare. **It opens on what you tapped:** from an episode,
  that night leads; from a game, its points lead.
- **A sport's player is the same card** with a line for the position: carries, yards, catches, touchdowns, week by week.
- **The list of them** (Castaways, a league's Players) stays: faces first, the filters under them.

### 5. A sport's week holds your games

**Not picked on 2026-12-23** (the user: "I'm not sold on more drastic changes"); still open.

- **Here for:** what's on, who did I pick, how did I do.
- **Today:** Schedule lists the matchups, with a band on the ones you play. Games lists your matchups again, then results, then twelve kinds of thing to start. Standings and Playoffs hide behind pills on Schedule.
- **Proposed tabs:** **Week · Standings · Players · Chat.** Week: your season-long games as lines on top, then the matchups by day, your pick and the couch's faces on each, a tap on a team to pick where you haven't (it counts in every game of yours on that matchup, the week's picks too). An earlier week is how you did: "4 of 6
  right", the ticks on the matchups. Join sits on the matchup it's for. Start a game is one button.
- **Standings gets its tab back** with the cut line, seeds, Playoffs and "Where do the Patriots finish?", which is the one place Call the season makes sense.
- **Hidden scores stay hidden:** a tick is a result, so an earlier week keeps its ticks and its count until you show it.
- This changes the tabs the user approved on December 6 (Schedule · Games · Players · Chat). What's new since: a game on one matchup now has one page (`matchup-page`), so the matchup is where you play.

### 6. Who's the best of us is one page

**Not picked on 2026-12-23** (the user: "I'm not sold on more drastic changes"); still open.

- **Here for:** bragging, and settling it.
- **Today:** Power rankings (who joins in most, with a price list) · Trophy shelf (yours) · By the numbers (the cast's stats again, then five lines about us) · Your record, behind your picture · Head to head, a third tab · bars on a show's Finished games · Against the couch, on a
  league. **Not one says who's best: on the made-up couch, Riley won four of the five games of a season and Power rankings puts Riley fourth, under "You lead the couch".**
- **Proposed:** tap the couch's name. One table: each of you, games won, usual finish, points for joining in; tap a heading to sort. Before anything's finished it's who's ahead now. Tap a person: you against them, game by game. Under it every season you've
  finished, with Run it back.
- **Joining in** (Couch points) is a column, its price list a tap away. The user picked engagement as the ranking on October 31; this makes winning the first answer and joining in the second.
- **The cast's stats** go: Castaways has every one.

### 7. The TV guide is Home's week

**Yes.** Built with the new Home (`home-below`, way 1).

- **Here for:** what's on tonight, and is any of it ours.
- **Today:** a page with four filters and seven day cells of smudges, one day at a time, mostly empty for somebody with three shows; it repeats Home's posters.
- **Proposed:** the week drawn for the new Home (rfl-r4, `home-below`, two ways, waiting on the user) is the guide. A day's row ends in "The rest of Wednesday", one plain list: time, name, channel, friends' faces, a + on what you haven't got. No page, no
  filters. Plan a watch along is on the row it's for.
- **Under way 1** (the week open under the posters) the guide goes away altogether. **Under way 2** (the week behind a TV button beside the faces) it can go too, but whoever wants to know what's on has to find that button first. One more reason for way 1.
- **Add a show** is that +, and a search beside the posters. Getting it ready stops being a sheet of steps: the show opens at once and each part says so until it's in.
- Needs the new Home to be everybody's.

### 8. Running a game is one page

**Not picked on 2026-12-23** (the user: "I'm not sold on more drastic changes"); still open.

- **Here for:** something's stuck, or somebody asked.
- **Today:** Manage this game · Games you run (a list of doors to it) · Results · This season's rules · Recent changes · the maker's Scoring. Four addresses that used to be Backstage all open Games you run.
- **Proposed:** the game's ⋯, Run this game: what needs you, who's playing, how it plays, what's changed (with Undo), stop it. Scoring is one row, to the one Scoring page. What needs you still comes to you on Tonight.
- **Goes:** Games you run, Results. Finished and archived games are on the Games tab's Finished games.

## Keep: only its looks, or a small thing

| Screen | Verdict | What it needs |
|---|---|---|
| The bell | Keep | Join and Let in on the row itself. Today no row has a button, and opening it marks everything read. Answering a line of talk is the Talk round's |
| Castaways, every stat | Keep | Faces first, filters under them; the long names of stats in plain words |
| A draft in turns | Keep | One number on each face: points or episodes last season, or how many of you want them |
| Bingo | Fold, small | The card you tick in the watch along is the card everywhere; count squares when nobody has a line |
| A matchup, before and after | Keep | Done |
| Get the results | Keep | One name for its five wordings |
| Plan a watch along | Keep | Five doors; the show's Tonight and a row in the week are enough |
| Add a show or team | Keep | One search; the four ways to it become + and the search (7) |
| Getting a show ready | Fold (7) | Drawn four times today: a sheet, a chip, Home's poster, inside Add a show |
| The public pool for somebody alone | Keep | Only somebody with no couch has a door |
| Start a game's deeper settings | Keep | [create-a-game-verdict.md](design-round/create-a-game-verdict.md) and the Scoring round |
| How it works · a game's Rules · This season's rules · the maker's Scoring | the Scoring round | |
| Chat, both · the three GIF sheets · polls · the talk on an episode | the Talk round | A poll can only be started and seen inside a closed fold at the foot of Games, and the bell sends you to Tonight, where there isn't one |
| Your couch's moments | Fold | Into the episode's own moments, marked as the couch's (Scoring decides how) |
| The tour | Drop, when today's Home goes | It teaches rows that Home no longer has, and never starts by itself. The front door asks the user about it already |
| The older stats page | Drop | Two doors on the new Home still open it; every stat replaced it |
| A sport's season as a show (its Tonight, Episodes) | Drop | Every link to it already lands on the league |

## Small faults seen on the way (for the first-fixes session)

Seen on tonight's package (fa6b21919) unless it says code.

| Where | What |
|---|---|
| The bell, "X started a poll" (code) | Goes to Tonight, which draws no poll (`push-events.ts:1347`, `show/tonight.tsx:794`). Its only home is the closed fold at the foot of Games |
| The new Home's big number, and "The season in numbers" (code) | Open the older stats page, headed "Show stats" (`hub/channels/under.tsx:147`, `channels/sheets.tsx:98`, `hub/couch-pages.tsx:158`) |
| The new Home, More › Couch points (code) | The page it opens is headed Power rankings |
| Home › On TV › tomorrow, with a week's picks and a pick on that night's game | The same kickoff twice: "NFL · Week 16" and "Texans at Eagles · Week 16" |
| NFL › Schedule, nothing begun this week | "Scores hidden · Nothing hidden right now", with Show all beside it |
| NFL › Games, one game of somebody's alone | A heading, "With the couch", over nothing but "Playing alone · 1" |
| Home, five games on a show | "and 1 more game", then "Also Pool Party and 1 more" under it |
| Trophy shelf after one season | "Recent seasons" over five plaques all reading Survivor 51: they're games |
| Tonight › a face, and Castaways › the same face | One stat, two names: "Received votes at Tribal Council and survived" and "Got votes and stayed" |
| A show's Chat | "riley and jordan revealed Ep 8", without capitals (it may be the made-up couch's own names) |
| The tour's last words (code) | "Tap your picture to take the tour again": it's under Help |
| A show's Tonight as somebody who plays nothing | "Stats · Up to Ep 8" over only "Every stat" (look again: it may still have been loading) |

**Nothing reaches these (code), for the clean-up:** `WhereLine` (show-space.tsx:531), `PlanInvite` (couch/watch-plans.tsx:164), `GetGoing` (hub/sections.tsx:1182), `TeamPageScreen` (screens/team-page.tsx:55), `RivalryCard` (sports/rivalry.tsx:40),
`LeagueGameRows` and `LeagueStart` (sports/sheets.tsx:162, 201), the calls row and fan card (sports/fan-call.tsx:154), the laps' cards (sports/lap.tsx), Your best show (lib/game/couch-standings.ts:451). Found by looking for callers, not by running the app.

## How it was walked

Tonight's built package on this machine (`try-release.sh`'s way: 170 MB, where a development server takes 4 GB), on a made-up couch of five with Survivor 51 as it happened: Alex, who plays five games; Casey, who only watches; Sam, two episodes behind; mid-season and
after the finale; and this week's real NFL schedule. Every door was read from the code first. The drawings went to one cold reader, an AI reading as Grandma and then as the data lover; what tripped them (what you still owe and in which game, how to say you've seen an
episode, a plus with no word, numbers with no unit) was fixed in the drawings.

**Not covered:** a real phone; twelve people; a season with ten games since last night's pass; other sports than football; the desk. The best apps were looked at from their own help pages, not used: Apple TV's Up Next (a new episode moves to the front, a team's game joins the
same row), Yahoo's head to head tab and Sleeper's League History (one page for who's won), theScore (a league's scores, standings and leaders side by side).
