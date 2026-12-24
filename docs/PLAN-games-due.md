# What do I do, when is it due, where do I go

> **Status (2026-12-23): part 1 done (is it true?), parts 2 and 3 not started.** Branch `games-due`. The brief is `.session-loop/inputs/seed-games-due.md`; the user's word on optional things (the same evening) is under "If you like".
> Nothing drawn goes live before the user has seen it. The faults part 1 fixed can.

**The aim, and the test of every choice:** Joanna opens the app on any page and within five seconds knows what to do, when it's due, and is one tap from doing it. When she's done it, she knows she's done.
The smallest change that does that wins: tabs, names, the yellow button, Home and Tonight stay.

## Part 1. Is what it says true?

### Who works it out today

| | Worked out by | Said on |
|---|---|---|
| 1 | `action-items.js` (through `due-moves.ts`, or a card) | Home, its "Also ...", the strip, the Games launcher, a friend's Nudge, the hourly push |
| 2 | `answers.ts` (questions, bets, trivia) and `calls.ts` (Weekly Calls) | Home, the strip; the same read is on the game's own view (`sheet`) |
| 3 | `your-move.ts` | the show's Games tab, a game's page |
| 4 | `glance.ts` | a game's page, the list of moves, which sheet opens next after a save |
| 5 | `strip.tsx`, from 1 with its own rules for somebody behind, a night that's on, and a draft | every tab of a show |
| 6 | `waiver-view.ts` | Waivers, the Games tab |
| 7 | `season-games.ts` progress | who's set |
| 8 | `reminders.js` and `waiver-pushes.js`, each with its own idea of when | pushes, the bell |

They aren't one, but they're now held to one truth by a check:

```
node --max-old-space-size=900 scripts/dev-test/due-check.js [--games=pool] [--pace=live,strict,own] [--say] [--cards]
```

Every game the gallery offers (49 kinds, one of them too unusual for the explorer to play), at three paces, at eight moments, for four seats: up to date with nothing set, up to date with everything set, an episode behind, two behind.
It asks the app's own routes, tries on them whatever a seat hasn't given, and compares that with what Home, the strip, the Games tab's card and the game's glance say. No server or browser; about 25 minutes a pace, 450 MB.
Run it before a release that touches any row above.

### What it found, worst first

Played live alone it found 380 disagreements of 62 kinds, over 1,465 seats.

| | What was wrong | Who saw it | Now |
|---|---|---|---|
| 1 | "All set for Ep 9" with nothing made | Anybody two behind, and every Outlast or best ball player between episodes | A tick only where something of yours is in. Else "Nothing to do before Ep 9", or "Nothing to do yet · Your Ep 9 pick opens after Ep 8's results" |
| 2 | Home and the push said "Set your lineup (1 empty slot)" to somebody behind | Two behind, in any game with a lineup. **It also gave away that one of theirs had gone home** | Asked only when no lineup stands at all, with no count |
| 3 | The Games tab said nothing about somebody still to replace once the claims had run | The last day before an episode, in any game with waivers | "Replace Carter · First to choose gets them · until Wed 8 PM" |
| 4 | "Locked for Ep 8" while their pick was still open | One or two behind on a Wednesday night | "Your Ep 8 pick is still open · Once you've watched Ep 7" |
| 5 | The Games tab said nothing about the next pick, which Home, the strip and the push all called due | Behind, in a game that waits for nobody | "Make your Ep 8 pick · Locks Wed 8 PM" |
| 6 | A lock time that had already gone ("by 1:45 PM today", at 7) on questions, bets, trivia | Everybody, from airtime till they watched | "Before you start watching", as a lineup says |
| 7 | "Make this week's two calls" when the app wouldn't take them yet, and nothing about the ones it would | Weekly Calls, from airtime | The episode that's open to you, or nothing |
| 8 | "Tick your card" in yellow, as something owed | Bingo, behind by any | There to open, never due |
| 9 | "Replace Carter" with nobody you can afford | A market or a salary cap | Nothing asked; Waivers says why |

### Seen and left

- **No reminder goes out for questions, bets, trivia or Weekly Calls.** The hourly job knows a lineup, a pick and a blind draft. Somebody who forgets every week and plays a Prediction Sheet is never told. (BACKLOG 860)
- **What goes out for waivers today:** six hours before claims run, one push: "Replace Carter by 8 PM" to whoever owes one; "Ep 7 waivers close at 8 PM · Reveal Ep 7 first" to **everybody** behind, whatever they owe (it can't say, without telling them);
  and "Add/drops close at 8 PM · optional" to whoever hasn't swapped. The last is an optional thing in a push, which the user doesn't want. (BACKLOG 862)
- Weekly Calls past the last episode of the season, for somebody still behind: open, and Home doesn't say so. (BACKLOG 861)
- The first screen names the same thing up to four ways: "2 of 3 starting", "Lineup 1 short", "Set your episode 8 lineup (1 empty slot)", "Set your lineup · 1 open slot". Part 3's.

## If you like (the user, 2026-12-23)

"That includes optional things like waivers. We just don't want things to become noise so optional things could maybe be disposable, just an idea."

So there are two answers, and they never look alike.

- **Due:** if she doesn't, she loses something. First, open, yellow, with its time. Can't be put away.
- **If you like:** a swap, bonus bets, trivia, a call. Under what's due, one line for all of them, saying it's fine to leave, with one tap to put it away. Never yellow, never counted, never a push.

To settle while drawing: the same thing can be either (waivers with a full team, or with a place empty: the engine knows, and the check holds it); putting it away lasts for that week or window, on her account, with Undo, and it's still in the game's own card;
it comes back when the next window opens, or sooner if it becomes due; whether it stops coming up by itself after a few weeks put away; somebody who uses waivers every week keeps them, saying what matters ("3 worth a look").

## Part 2. Walk it as Joanna

Seven moments (one due tonight · two due in two games · due, but an episode behind · nothing till Thursday · missed it · just saved · nothing due, waivers open) by five ways in (a notification, Home, Tonight, the Games tab, a game's page). For each:
does the first screen say what, when and where; how many taps; which words; where she lands. One table: the before. On the built package, at 390, once there's room on the computer.

## Part 3. Draw it

As the brief says, by [DESIGN-PROCESS.md](DESIGN-PROCESS.md). What's already there to build on: a run of moves (`moves-run-store.tsx`: save one, the next rises, "1 of 3", then All set), and `due-check.js --say`, which prints every seat's words today.
