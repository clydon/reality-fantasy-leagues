# What do I do, when is it due, where do I go

> **Status (December 31, 2026):** live: 5.7, and its extras in 5.10 (December 24).
>
> *Before that:* **Status (2026-12-23, late): parts 1, 2 and 3 done; the user said yes to the drawing (11:15 PM).** Branch `games-due`. The story: https://claude.ai/artifact/TNs5Td1qb1ADoAyzbzT4V2 ("Josie's Wednesday", its first section "Since you said yes").
> The spec, what the eye meets first and the look: [games-due-spec.md](design-round/games-due-spec.md). The brief is `.session-loop/inputs/seed-games-due.md`.
> All of that is in release 5.7. **Since the yes** (part 4, below): the fixes a sport's check found go up as they are; three new screens wait for the user to see them in the story.

**The aim, and the test of every choice:** Josie opens the app on any page and within five seconds knows what to do, when it's due, and is one tap from doing it. When she's done it, she knows she's done.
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

## Part 2. The walk (2026-12-23)

Seven moments by five ways in, on what was live (0401e412b) and on the drawing, at 390, on a made-up couch whose clock stands at Wednesday 7:10 PM:

```
node scripts/dev-test/forgetful-world.js up --moment=one [--games=10]
TRY_CLOCK=.ui-atlas/josie/clock.json bash scripts/server/try-release.sh up <package> 3046
BASE=http://127.0.0.1:3046 node scripts/dev-test/forgetful-walk.js --tag=after [--flow] [--games=10]     # frames, words; --flow: does it all, counting taps
BASE=http://127.0.0.1:3046 node scripts/dev-test/forgetful-extra.js                                       # two yellows, 320, text at 200%, put away, slow
node scripts/dev-test/forgetful-pushes.js                                                                 # what the hourly job would say
```

Whether the first screen, nothing scrolled, says what, when and where (or truly that there's nothing); before, then after:

| | Notification | Home | Tonight | Games | A game's page |
|---|---|---|---|---|---|
| One due tonight | no, yes | no, yes | no, yes | yes, yes | yes, yes |
| Two due, two games | no, yes | no, yes | no, yes | yes, yes | no, no |
| Due, an episode behind | no, yes | yes, yes | yes, yes | no, yes | yes, yes |
| Nothing till the results | yes, yes | no, yes | no, yes | no, yes | yes, yes |
| Missed it | yes, yes | no, no | no, yes | no, yes | no, no |
| Just saved | no, yes | no, yes | no, yes | yes, yes | no, no |
| Nothing due, a swap open | no, yes | yes, yes | no, yes | no, yes | yes, yes |

12 of 35, then 31. For two things due: six taps from a notification, Home or Tonight with the second to be found by hand, five from Games; then five from anywhere. (The one question about reminders, once ever, is a tap more.)

What it found that part 1 hadn't, each fixed: Tonight's "Before you watch" said "All set" over questions, bets and calls, and over a pick that was missed (3c942753d); a push for somebody behind opened another episode's picks (1092b3dd5);
an optional swap was a push (88ed6baa2); a save from a push, Home or Tonight didn't bring the next, and "Want a nudge?" covered the page between the two, its buttons under the toast; Home's "All set for Ep 7" minutes after Ep 6.

## Part 3. The drawing (2026-12-23, said yes to)

- **One name and one time for a move** (`src/lib/game/due-words.js`): the push, Home, Channels, the strip, the Games tab, the sheet.
- **The Games tab:** the strip open, with one button that says the move (`strip.tsx` ToDo); from four games a line each, one open at a time (`game-lines.tsx`); three or fewer stay cards, what's due first.
- **"If you like"** (`if-you-like.tsx`): one line, an × to put it away for that window, on the account, with Undo. Kept in `waiver_runs_seen` as `away:<period>`: no migration. Three in a row put away with none used, and it stops by itself. Swaps only, for now.
- **Tonight:** what's due above Watch, but while the show's on.
- **The pick sheet:** faces and names; the counts are the Stats side's.
- **One reminder** for everything due that night, questions, bets, trivia and calls too (`db/sheet-dues.js`, BACKLOG 860), in the first screen's words and the reader's own time zone.

Its checks: `tests/games-due.test.js`, `due-words.test.js`, `night-plate.test.js`; `check-moves-run.js`; the due check on ten kinds of game at two paces, nothing new. A cold read and a critique ran once each on the built screens and their fixes are in.
**Left then, done since:** a sport's games and the game's own page (part 4).

## Part 4. After the yes (2026-12-24)

- **The hourly job** still sends every lineup and pick when the app's own code won't load there, and its log says what was left out (79bf406fb; HOSTING.md).
- **The game's own page** (BACKLOG 868): a pick, a lineup, answers or a twist saved there brings the next game's move as a sheet (`usePageRun` in moves-run.tsx: read from the game as it stands, so every way of making the move counts; taken back
  with the toast's button, what it brought goes too). A pick that never went in is one thing in one place: "No pick for Ep 6 · Closed at airtime, so it counts as a miss · your next pick opens after Ep 6's results".
- **Home, a pick that never went in:** "Pool Party: no pick for Ep 6 · The next opens after its results", where the due one was, in the empty half of Watch along's row, so nothing moves (`src/lib/hub/missed.ts`; Channels says it under the show's name).
- **"If you like"** (BACKLOG 869): this week's trivia and the next episode's calls join the swap in the one line. Two or more: "2 if you like: a swap and this week's trivia", the tap lists them, each with Put away, and Put back while the list's open. Only for somebody who's done one on
  this show before, or whose couch has done this one: both come with every episode of every show. `likes.ts`, migration 0511 `put_away`.

**A sport's games.** The same question, asked of a season: `node scripts/dev-test/due-check-sports.js [--league=basketball/nba|baseball/mlb|hockey/nhl] [--before=76] [--say]`: a week's picks, a season of them, a head to head, an over/under, a season league's
lineup, best ball and a draft, at nine moments of a recorded NFL week or a made-up league that plays every day. What a game's own routes would still take, beside Home, the league's Schedule, the page and the hourly push. One to three minutes. Worst first:

| | What was wrong | Who saw it | Now |
|---|---|---|---|
| 1 | "Set your lineup" on Home and "3 lineup slots need you" in a push, over a full lineup | Anybody in an NBA, baseball or hockey season league with a player in a place any guard, forward or batter fills | Both read a player's position group, as the game's page did (lineup-stamp.ts) |
| 2 | Nothing about next week's lineup, a starter on a bye included, on Home or in a push | A season league nobody had opened since the last week ended: the next week is made by whoever looks first | The hourly sports job makes it (sport-pace-clock.ts `openNextWeeks`) |
| 3 | No reminder at all | A season-long Pick'em, a head to head | The week that's open, as a one-week game's is; once a day a game, and one push over every game (pick-pushes.ts) |
| 4 | "Make your 26 picks" when three had a line to pick on | An over/under by the week | Only what can be picked is asked for, or counted |
| 5 | "Your move" on the league's Schedule was the first game in the list, with no time | Everybody with two things due | The soonest to lock, and "by Sun 1 PM" (league-move.ts) |

Left: a lineup's reminder and the picks' are two pushes when both are due; a lineup's problem is told once a week, so one still there on the last day isn't told again; tennis, golf and the rest aren't in it.

Its checks on the built app: `forgetful-extra.js --only=own,likes` (the next rises, taking the pick back puts it away, a miss said once on the page and on Home, each extra put away and back, 320), `forgetful-walk.js --flow` (two things due from the game's own page: 4 taps, both saved),
`check-moves-run.js`. A cold read and a critique ran once on the screens (2026-12-24): a saved pick now says its game when another's sheet rises over it, a missed one says its game on Home and what it cost on its page, and the list's × became words.
