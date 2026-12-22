# Release 2.1: the calls during a game, a show that opens at once, and a team's players in order

The cut is `release-2.1` (folder `C:\Users\conor\rfl-merge-sports`) over release 2 (production, 647f28c1): the mid-game calls
([midgame-calls-build.md](design-round/midgame-calls-build.md), the user's pick), the players sheet, the front page's words, the speed
lane's two steps ([PLAN-speed.md](PLAN-speed.md)), and this check's fixes. The release is the main session's
`bash scripts/server/release.sh` ([DEPLOY.md](DEPLOY.md)). Never on a Wednesday: Tuesday December 22, or Thursday before the 8:15 PM ET
football.

## What changes for people

- **Watching an NFL game along, the app asks something short about 12 times** ("Do they score on this drive?"), for everyone on a couch
  (site admins only until now). It slides out from under the field in a break, takes one tap, and goes by itself if you let it. Your
  couch's answers show once yours is in; alone, two computer players answer too. It never pushes, posts or counts anywhere else. The
  sliders by the chat turn it off.
- **A show opens at once,** as it last was on that phone, and updates in place under a thin line of light. The first look after an episode
  airs still waits for the server. Nothing kept shows once something's been hidden from you again, on any phone.
- **A team's players are in order:** who starts, the bench, who's out at the bottom; football by Offense, Defense and Special teams.
- **The front page can be read again** (its headline and every name were dark on dark).

## The migrations

| # | What | Safe twice | The code before it |
|---|---|---|---|
| 0491 | `midgame_calls` and `midgame_call_answers`: a break's call, and each person's answer | yes | never reads them |
| 0493 | `user_hidden_again`, and triggers on where people are, their settings and sports scores: a row each time something is hidden from a person again | yes | the triggers run under it and add rows nobody reads |

`rollback.sh` leaves both, and that does no harm. The kept pages are one commit (cd96413b) with fixes in e5d99b1f and 37cf9961
(kept-reads.tsx, auth-client.ts, new.css): taking them out means reverting that commit and dropping those edits.

## Checks

| Check | Result |
|---|---|
| tsc · eslint on every changed source file, with the style baseline | 0 · no error (one warning, call-odds.ts:129) |
| Unit set | 3,717 tests: 3,715 pass, 0 fail, 2 skipped |
| Golden, against release-2 | 5 seasons, 118 games, 14,140 reads, every one the same (in two runs: the first was stopped at ten minutes, four seasons in) |
| The couch's real leagues (`real-leagues-same.js`, prod-2026-12-20) | every read the same |
| Blind and the rehearsal | not run: the engine's change is what a live football call may ask and how one settles (`final:call`), and a computer player's answer to one. A show's game has no such question |
| Production build · the release's own Linux build | both compile |
| **The server stops cleanly** (the Linux build, SIGTERM, database connections open) | 0.6 s, exit 143 |
| `check-pool.js` | passes: none opened after a quiet minute; eight killed, every read answered |
| **The calls, walked** (`check-midgame-people.js`, new) | four phones through a whole recorded game (live, ignoring every one, never made a pick at 390 x 667, joining at the half): each of the 12 came to each of them, covered nothing and went. Two answers in the same moment are one call. 20 minutes behind: his moment's numbers, nothing of how it went. A finished game watched later. An NBA and an NHL game: nothing asks or is read |
| `check-call-prompts.js` | passes |
| Bingo and Calls | side by side on a show's row at 844 and 667 (Bingo is a show's; a game on TV has none) |
| **The players sheet** on real games (`check-players-sheet.js`) | NFL, NBA, NHL and MLB finals, NBA and NHL tonight's: passes |
| **The sheet through a start** (`check-players-start.js`, new, a real game replayed as starting now) | football, basketball and baseball say who started with the page left open: 36 to 157 s after the start |
| `check-contrast.js`, 17 pages | dark: none under 3 to 1. Light: a team page's Follow, a game's time and "No picks yet" were unreadable, fixed; the rest it lists is white on a team's colour, which it can't see |
| **The kept pages** (`check-kept-pages.js`, `check-hidden-again.js`) | pass |
| **The kept pages as the couch would hit them** (`check-kept-walk.js`, new; every read 3 s away, every frame read) | moved back an episode on another phone, two people on one phone, scores held again: no frame says anything kept. Before an episode, after it airs, once its results land. Home kept by release 2 opened by this. 153 fields taken away one at a time: no error screen. Taps in the first second: each goes once and shows it's heard within half a second |

### What this check fixed

- **A call could be settled by the touchdown it came after.** A play with a flag or a review on it gets a later time once the next one is
  in, which put it inside "Do they score again?". 5 of 223 calls in 18 recorded games, two of them the wrong answer. The same for "Who
  scores next?" made by a person, which production has now.
- **A Players sheet left open through the start never said who started,** and football's could be ten minutes late opened again.
- **Each ask of the calls read the whole game's plays;** now once in half a minute, whoever asks.
- **Signing out left Home's kept page on the phone** (production does too).
- **A tap while a kept page updates** could look dead for six seconds: what's tapped wears the band of light. One made just before the app is
  put away goes out.
- **"Hold to leave" could be held before it said what leaving does.**
- The calls' critique (Impeccable, two readers): a game's first two say they're just for fun; you're always in the night's count; a
  short phone's row no longer cuts its words; a settled pair keeps its numbers.

## What the calls cost the server

A phone asks 4.6 times a minute, against 54 reads a minute the watch along already makes (the chat's is 11.8), so it stays its own read.
An ask is 5 or 6 queries, 13 ms of CPU here: about 120 ms live, 41 of it CPU. Once in half a minute one also reads the game's plays (about
410 ms). Five phones through 3.5 hours: about 4,800 asks and 5 minutes of the live server's CPU, 2 to 3% of a core.

## What's left

- **Not sure of:** what ESPN's own lists do at a real start (played only from finals); the calls on a live game with ESPN refusing our
  server (then nobody is told "Too late", and phones still settle their own).
- With the server slow, a change on a kept page waits for the page's own reads, up to 8 seconds, wearing its band.
- The first person to answer a call sees the others' answers only at its result.
- Computer players can answer beside you for two minutes after a friend has joined.
- BACKLOG 652 has the rest.

## After the release

1. **Tonight, from 7 PM ET (NBA and NHL):** a game's Players sheet at half an hour before, at the tip and ten minutes in: "Starters" within a few
   minutes, five of them. Hockey never says who starts.
2. **Thursday, 8:15 PM ET:** "Expected to start" becoming "Starters" near kickoff, and the first call.
3. `[timing]` lines' `auth=` after a quiet minute: it was 144 ms at the middle, 32 when warm. It should stay near 32.
4. Neon's compute hours a day later, against the day before: connections kept open shouldn't add any.
5. `[kept] dropped` is a phone's own console, never the server's log; a page that keeps reloading its words is the sign.
