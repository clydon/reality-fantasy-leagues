# Episodes round: what established apps already do

2026-12-21. The user asked for a show's Episodes tab that makes a season's moments easy to read and easy to correct (add, remove,
modify, a second opinion). This is what other apps settled on, what we take from each, and what we leave. Read with
[episodes-intent.md](episodes-intent.md) (the structure it led to).

## Reading a game's record

| App | How it does it | What we take | What we leave |
| --- | --- | --- | --- |
| **ESPN**, box score ([an NFL game](https://www.espn.com/nfl/boxscore/_/gameId/401671789)) | By category (Passing, Rushing, Receiving), then a row a player with their numbers, then the team's row. Everyone in it, every time | One row a person, their moments, and one number at the right edge | A column a stat: 390 px and a show's 30 kinds of moment don't fit columns |
| **ESPN**, play-by-play ([the same game](https://www.espn.com/nfl/playbyplay/_/gameId/401671789)) | A separate view. Sections by quarter, then blocks by drive, each headed by its result ("Touchdown"), the plays inside. "All Plays" and "Scoring Plays" | Sections in the order the show runs (reward, immunity, tribal council), each headed by its result, the people inside | A clock on every line: research records which part of the night, never the minute (below) |
| **FotMob, Sofascore** | A short list of what mattered (goals, cards), the person's face or name on it, a tap opens that person | The short list of what mattered is the first thing; a tap opens one thing, not a page | Ratings we'd be making up |
| **Fantasy apps** | One number a player a week, a tap opens what made it | The season as people down the side and episodes across | |

**The two readings are both needed, and every sports app keeps them apart.** "What happened?" is the play-by-play; "what did she
do?" is the box score. A tab that leads with one has to make the other a tap away.

## Taking a correction from anyone

| App | How it does it | What we take | What we leave |
| --- | --- | --- | --- |
| **Google Maps**, Suggest an edit ([statuses](https://support.google.com/maps/answer/7055486?hl=en)) | Anyone, from the place itself. Google checks it. Three words: Pending ("Google is confirming your edit"), Accepted ("Your edit was added to Maps"), Not Accepted ("Google couldn't verify your edit") | The fix starts on the thing that's wrong. One of three plain states afterwards. The checker is named | The status is private to whoever suggested it, and an edit can't be taken back. On a couch everyone sees it, and you can take yours back |
| **Sofascore**, Suggest changes ([its help](https://torneo-sofascore.helpscoutdocs.com/article/228-crowdsourcing-on-sofascore)) | Goals and cards can be suggested by users. The button is at the bottom of the page; admins check | Users can add an event, not only report one | The button at the foot of a long page. That's where our "Something wrong in this episode?" is today |
| **Wikipedia**, page history ([its help](https://en.wikipedia.org/wiki/Help:Page_history)) | A line an edit: who, when, a few words of why, undo | Every moment keeps its history: who said what, when | A diff to read. Ours is a sentence |
| **Waze**, map issues ([its forum](https://www.waze.com/discuss/t/update-requests/377969)) | Closed as Solved or "Not Identified"; the person who reported it is told either way | Whoever suggested it always hears back, with the reason | |
| **Fantasy football**, stat corrections ([Fleaflicker](https://www.fleaflicker.com/forums/nfl-talk/topics/what-to-do-stat-correction-changed-who-made-finals-33906), [ESPN](https://support.espn.com/hc/en-us/articles/360000099732-Stat-Corrections), [Yahoo](https://help.yahoo.com/kb/SLN6137.html)) | An official source corrects; every league re-scores by itself on a set day; leagues it moves are told; a commissioner can overrule theirs | Exactly the rule the user approved: the bot checks and applies, everyone it moves is told, the game's maker can overrule | Waiting until Thursday |

**None of them votes.** Each has one checker with sources, and every app that lets anyone suggest also says who checks.

## What our own data can and can't say

Read from the local copy of Survivor 51's real season (`restore_finale`):

- **Every result keeps the pages that reported it.** Ep 6's immunity has Entertainment Weekly, TVLine, Paramount+ and Inside Survivor.
  Jelly's Ep 12 reward has one, a Reddit thread. So "how sure" can be shown as something anyone can check: the pages, by name.
- **The history is real too.** Ep 6's first full look, an hour after it aired, said "Toka wins immunity after an extremely close
  finish against Dina". The look at 6:30 the next morning said "Toka and Dina narrowly beat Savu". Dina's five were added by hand.
- **There's no minute.** Research says who and what, never when. The show's rulebook knows the order its parts run in, so a moment can sit
  under Reward, Immunity or Tribal Council. A minute exists only when someone on the couch scored it live.
- **One moment is often a whole tribe.** Ep 6's immunity is eleven results. Listed one by one, eleven of the episode's rows say the
  same thing; and correcting "Dina won too" one person at a time is five corrections.

## Three things this settles before drawing

1. **The fix starts on the moment itself**, not at the foot of the page.
2. **A tribe's win is one moment** with its people in it, for reading and for fixing.
3. **Three states and no more:** Being checked, Fixed, Kept as it was. The last always says why.
