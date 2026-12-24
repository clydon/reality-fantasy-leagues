# Release: the watch along, new

> **The user's yes: 2026-12-23** ("release the watch along"), to the story at https://claude.ai/artifact/3K3TLSeupxETJsrvYrBFxG as it is. Branch
> `watch-along-build`, joined with release 5.1 as it's live (65bb52ae8) and the bots' wording (d77cadd3a), which go out together. What's below was run on that
> code (5dc4e5024), but for what says otherwise.
> The plan and what was decided: [PLAN-watch-along-talk.md](PLAN-watch-along-talk.md).

## What changes for people

1. **Your friends stay on the screen.** Reddit no longer pushes what they said away: it has two lines at the foot, and folds between your
   friends as one row each ("102 from Reddit"). Tap a row to read it.
2. **Reddit is yours to set:** off, a few, or all, behind "Reddit a few". When your friends go quiet it takes more room, and gives it back when
   one of you speaks.
3. **Each thread has a switch.** On a game, turn off the other team's.
4. **Add a thread** when none was found or you'd rather another: the busiest ones to tap, a few words, or a link. It says who'll have it first.
5. **One thing open over the chat at a time:** a game of yours, Tonight, or the cast. Tap a door to open it, tap it again to close it.
6. **The whole cast in one tap,** by face and name, and who's gone.
7. **On a game, the field is on top** and always there; under it your games, your calls, and the players, best night first.
8. **Who's here, as faces.** Tap them for who's with you, behind, paused, or dropped off.
9. **One button to hold the clock:** Ad break on live TV, Pause on your own time. The other is in the clock's own sheet.
10. **A game gives each friend a colour,** as a show does.

## Turning it back

- **No switch gives somebody the old screen.** `bash scripts/server/rollback.sh` puts release 5 back, for everyone.
- **No migration,** so nothing in the database needs undoing. A thread somebody added for their own couch is kept under a key release 5 never
  reads; one added for everyone is kept as it was before, and release 5 goes on showing it.
- **On a phone,** what the new screen remembers (how much Reddit, threads switched off, the shelf closed for the night) is under keys of its own. After a
  rollback they're ignored.

## A phone with the old screen open when it goes up

It keeps the old screen, and keeps working, until the page is loaded again: the app doesn't reload itself.

- Its reads are answered as before (the clock, the talk, results, Reddit): the new answers only have more in them.
- **Pasting a Reddit thread from the old screen** is kept, but for whoever pasted it alone, and the old screen doesn't show it till it's opened
  again; putting one back answers with an error. Everything else about Reddit there goes on.
- **A part of the old page it hadn't opened yet** can be missing, as after any release; opening the page again brings it.
- Two friends on one each talk to each other as ever. The one on the old screen isn't shown as watching a game, only a show.
- The app restarts for a few seconds. Who's on a game is kept in its memory, so those faces are gone until each phone's next ask, five seconds or
  so.

## What was tried

2026-12-23, on a PC with other work on it. **(a)**: on release 5's join an hour before (3c484aa57); release 5.1 touched none of what they walk.

| Check | Result |
|---|---|
| tsc · eslint on `src/new`, `src/lib/server` and `src/app/api`, with the style baseline | clean. The join had one real clash: the hub's "What Reddit said" used two pieces this replaced, and now reads an episode's threads as the watch along does |
| Unit set | 4,476 tests: 4,474 pass, 0 fail, 2 skipped |
| `check-talk.js`, a real loud minute (Survivor 51 Episode 12's boot, 6,000 comments said again in time), at 844 and 667 | (a) 51 of 51 in one run at both heights; 25 of 25 again on the release's code at 844: friends stay, the shelf and the talk's share, every spoiler rule live and behind, off after a reload |
| `check-added-thread.js` · `check-here.js` | (a) 32 · 10, all pass |
| `check-live-split.js --show` · `story-live-view.js --cast` (a covered vote-out revealed, the cast one fewer) | (a) pass |
| Football, replayed: `check-call-prompts.js` whole (somebody live, somebody behind on their own clock, a short phone) | (a) 68 pass |
| `check-sport-live.js`, football | (a) passes. Its first run missed two on the way in, before the PC had room |
| The same on basketball (Cavaliers at 76ers), live and on your own clock | (a) 46 pass. Three more look for a football field and score pins, which basketball hasn't got; one was pictures asked for under the replay's made-up league. Its frames were looked at |
| Twelve friends at the finale's reveal, 844 and 667 | looked at: every message on the screen or a scroll away, the cast open or shut |
| Somebody who'd never seen it, nine pictures (before the join) | eight things. This screen's small ones are fixed: Reddit's line says "Reddit", "2 more" games (it was "+2", which reads as points), "Cousins 176 yds", "8 friends here", "Not scored". The older ones are BACKLOG 729 |
| `check-midgame-people.js`, a whole football game on four phones, one of them short | asked at all eleven breaks on each phone, covered nothing, went by itself; every answer kept |
| The same: hockey and basketball | nothing asks there, no errors. Hockey had found one fault, older than this: the recap at a final drew the best comment of two parts twice. Fixed |
| The same: two answers at once, somebody twenty minutes behind, a game watched later, the route's rules | (a) pass |
| The hub's "What Reddit said" (`check-hub-channels.js --only="no couch"`, Channels on) | 7 pass, and its sheet looked at |

Before the join: `check-talk.js --game` (Lions at Vikings, both teams' real threads) and `check-here.js --game`'s part.

## What wasn't

- **A real night.** Every loud minute was a real one said again; the app has never read a live thread with this screen. A real game before it goes up is
  the main session's plan.
- **Baseball and hockey** on the new screen.
- **The points on the calls through a whole game** (`check-midgame-people.js --only=points,twelve`): the whole game's banks were read as it went, and `check-call-prompts.js` checks a bet's sum.
- **A desk or a tablet.** Designed and looked at at 390 wide.
- **The old screen open while the new server answers** was read in the code and asked for by hand, not left running on a phone.
- **Golden, blind and the rehearsal:** nothing here touches scoring, a rulebook or a result, so they weren't run.

## The first real night, 2026-12-23

Live at 4:29 PM (6091f4684). Read from the server's log until the last of fifteen NBA games (`scripts/server/watch-night.sh`), from a couch of two on the released
package beside two of the games, and from Reddit by itself (`scripts/dev-test/threads-tonight.js`).

**On the live site, nobody opened a game's or a show's watch along.** So its log says the site was well, and nothing about the screen.

- 1,389 requests from 4:29 PM to 1:08 AM. None failed with a server's error, and the app logged none. The app held 250 to 400 MB, with over 400 MB free, through seven releases (5.2 to 5.5, and three after midnight).
- What a watch along costs there with one or two people in it is still not known. The next night somebody uses it, `watch-night.sh` says so in a line.
- The slow thing in the log isn't the watch along: Home and the hub took 10 to 12 seconds for the first person after a release, while 25 or so cards were made again.

**Reddit on basketball works.** All fifteen games had both teams' threads: eleven by 7:18 PM, the late ones as they were posted.

| | |
|---|---|
| Finding a thread | about a second a game |
| A read of its newest comments | half a second; the slowest once it was going, 1.7. One took 9, once, at 7:55 PM |
| How new the newest was, in play | usually under a minute, the most two and a half |
| How busy | 1 to 8 comments a minute in most; the Celtics in overtime 28, the Lakers 39 |

**On the couch** (the session "Release 5, after it's up"): one live and one 15 minutes behind through Pistons at Hawks. Nothing spoiled either of them. Nobody typed, and that package had no Reddit.

**What the evening found, and what became of it**

| Found | |
|---|---|
| Opening a game with scores held showed friends' whole chat until the game's first answer came (a quarter second, longer on a slow phone) | Fixed, live 6:58 PM. By the code, in the old screen too, since late November |
| A pause that didn't get through left somebody running ahead for their friends | Fixed, live 6:58 PM |
| On a show, a friend's late words never came until it was opened again | Fixed, live 6:58 PM |
| A football call could be answered by hand after it was over | Fixed, live 6:58 PM |
| At a final, the Players door said minutes for points ("Dort 29 MIN" for 27), and "15 min behind" stood under FINAL | Fixed, live 10:16 PM; not seen on a screen yet |

**Still never seen with real people**

- Two friends talking on it, with Reddit folded between them, on a real night.
- A show on the night it airs. The next is the real test: Reddit there is ten times as loud.
- Reddit's lines on the released screen beside a live game: tonight's reads were the finder's and the reader's, with no screen.
- A football game's calls and points, live. Hockey and baseball at all.
- Anybody on a train.
