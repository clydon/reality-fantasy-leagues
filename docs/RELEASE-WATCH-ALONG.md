# Release: the watch along, new

> **The user's yes: 2026-12-23** ("release the watch along"), to the story at https://claude.ai/artifact/3K3TLSeupxETJsrvYrBFxG as it is. Branch
> `watch-along-build`, joined with release 5 as it's live (189dff324). The joined code is what's checked below.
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

On the joined code, 2026-12-23, on a PC at 100% with other work on it.

| Check | Result |
|---|---|
| tsc · eslint on `src/new`, `src/lib/server` and `src/app/api`, with the style baseline | clean. The join had one real clash: the hub's "What Reddit said" used two pieces this replaced, and now reads an episode's threads as the watch along does |
| Unit set | 4,428 tests: 4,425 pass, 2 skipped. One failed, the gameplay campaign's crash-and-resume (136 s on that PC), and passes alone |
| `check-talk.js`, a real loud minute (Survivor 51 Episode 12's boot, 6,000 comments said again in time), at 844 and 667 | 51 of 51 in one run: friends stay, the shelf and the talk's share, every spoiler rule live and behind, off after a reload |
| `check-added-thread.js` · `check-here.js` | 32 · 10, all pass |
| `check-live-split.js --show` · `story-live-view.js --cast` (a covered vote-out revealed, the cast one fewer) | pass |
| Football, replayed: `check-call-prompts.js` whole (somebody live, somebody behind on their own clock, a short phone) | 68 pass |
| `check-sport-live.js`, football | passes. Its first run missed two on the way in, before the PC had room |
| The same on basketball (Cavaliers at 76ers), live and on your own clock | 46 pass. Three more look for a football field and score pins, which basketball hasn't got; one was pictures asked for under the replay's made-up league. Its frames were looked at |
| Twelve friends at the finale's reveal, 844 and 667 | looked at: every message on the screen or a scroll away, the cast open or shut |
| Somebody who'd never seen it, nine pictures (before the join) | eight things. This screen's small ones are fixed: Reddit's line says "Reddit", "2 more" games (it was "+2", which reads as points), "Cousins 176 yds", "8 friends here", "Not scored". The older ones are BACKLOG 729 |
| `check-midgame-people.js` | MPROWS |

Before the join: `check-talk.js --game` (Lions at Vikings, both teams' real threads) and `check-here.js --game`'s part.

## What wasn't

- **A real night.** Every loud minute was a real one said again; the app has never read a live thread with this screen. A real game before it goes up is
  the main session's plan.
- **Baseball and hockey** on the new screen.
- **The hub's "What Reddit said" sheet as drawn:** its read was asked and answers right, but the sheet is on Channels, which is behind its switch.
- **A desk or a tablet.** Designed and looked at at 390 wide.
- **The old screen open while the new server answers** was read in the code and asked for by hand, not left running on a phone.
- **Golden, blind and the rehearsal:** nothing here touches scoring, a rulebook or a result, so they weren't run.
