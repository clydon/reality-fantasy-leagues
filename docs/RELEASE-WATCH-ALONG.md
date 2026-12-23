# Release: the watch along, new

> **The user's yes: 2026-12-23** ("release the watch along"), to the story at https://claude.ai/artifact/3K3TLSeupxETJsrvYrBFxG as it is. Branch
> `watch-along-build`, over release 5. It waits for release 5 to be live and joined in, then the checks below run once more on the joined code.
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

On this branch, over release 5 as it was at fd268e496. **The joined code hasn't been checked yet:** the type check, the unit set and the checks below run again on it.

| Check | Result |
|---|---|
| Unit set | 4,333 tests: 4,331 pass, 0 fail, 2 skipped (before the cold reader's six small word changes) |
| tsc, eslint with the style baseline on `src/new/ui`, `show` and `sports` | clean |
| `check-talk.js`, a real loud minute (Survivor 51 Episode 12's boot, 6,000 comments said again in time), at 844 and 667 | 56 lines. The last whole run failed three (a PC at its limit: the thread's history hadn't come in yet; a 4 px movement); all three passed when run again. Two allowances were widened: a folded count is read to ten seconds (125 said for 109), and 4 px of movement while the shelf folds |
| `check-talk.js --game`, Lions at Vikings replayed with both teams' threads | pass |
| `check-added-thread.js` · `check-here.js` | 32 pass · 10 pass (its `--game` part ran before the shelf) |
| `check-live-split.js --show` · `story-live-view.js --cast` (a covered vote-out revealed, the cast one fewer) | pass |
| `check-sport-live.js` | 50 pass |
| `check-call-prompts.js`, the calls on a football game, whole | 68 pass |
| `check-midgame-people.js`, the first four breaks of a game on three phones, one of them short | pass: asked at every break, covers nothing. **It had been failing after its first break,** here and on the code before: the check jumps the game on by minutes, and the app takes that for having been away. It taps "Carry on live" now |
| Twelve friends at the finale's reveal, 844 and 667 | looked at: every message on the screen or a scroll away |
| Somebody who'd never seen it, nine pictures | eight things, worst first. The small ones of this screen's are fixed: Reddit's line says "Reddit", "2 more" games (it was "+2", which reads as points), "Cousins 176 yds", "8 friends here", "Not scored". The older ones are BACKLOG 729 |

## What wasn't

- **A real night.** Every loud minute was a real one said again; the app has never read a live thread with this screen. A real game before it goes up is
  the main session's plan.
- **The rest of `check-midgame-people.js`** (a whole game, points, twelve on a couch): only its first four breaks.
- **Baseball, basketball and hockey** on the new screen, but for what `check-sport-live.js` walks: their players' row (who's first) was only looked at on football.
- **A desk or a tablet.** Designed and looked at at 390 wide.
- **The old screen open while the new server answers** was read in the code and asked for by hand, not left running on a phone.
- **Golden, blind and the rehearsal:** nothing here touches scoring, a rulebook or a result, so they weren't run.
