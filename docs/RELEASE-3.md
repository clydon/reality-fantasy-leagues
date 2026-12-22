# Release 3: the new Episodes tab, a result put right in a few taps, and every stat

> **Live since 2026-12-22, 3:09 PM ET** (2014b3107).

The cut is `release-3` (folder `C:\Users\conor\rfl-nba`) over release 2.2 (production, 2e9b6f55b): the Episodes tab's build
([PLAN-episodes-tab.md](PLAN-episodes-tab.md), the user's pick), every stat ([PLAN-every-stat.md](PLAN-every-stat.md), their pick too), and
what checking the two together found. The release is the main session's, in its two halves ([DEPLOY.md](DEPLOY.md)). It goes out as soon
as it passes: the no-Wednesdays rule ended on 2026-12-22 (the user).

## What changes for people

- **Episodes is a show an episode at a time.** Who went home, what your team made of it, and every moment of the night by person, with a strip
  to go to any other. One still to air says when, and who's still in.
- **Anyone can put a result right, on the spot.** Tap it, say what it was, and see whose points move before it goes. Our bot checks it in about a
  minute; if it agrees, it's fixed in every game. Whoever runs the season can fix it at once. A missing one is added the same way. All of it can be
  put back, exactly.
- **Whoever a fix moves hears it once,** and never before they've watched that episode.
- **Every stat has a page** under Castaways (or whatever a show calls its people): the leaders, each stat both ways, who voted for whom, one
  person's whole season, two side by side, and a table to sort.

## The migration

| # | What | Safe twice | The code before it |
|---|---|---|---|
| 0492 | `result_fixes`, `result_fix_people`, `result_opinions`: a fix asked for, who said it, and second opinions | yes | never reads them |

**If it has to be rolled back** (`rollback.sh` to 2.2), no total changes by itself: a fix is written where the desk's own corrections are. Two things to know:
- Under 2.2, Undo on a result fixed "only in this game" says it's undone and leaves the ruling. Take it off in that game's rulings.
- A fix undone from the desk under 2.2 still says Fixed on its episode once release 3 is back. The points are right; the word isn't.

What phones kept under 2.2 opens on it, and the other way (`check-kept-version.js`): Episodes' and the stats' kept reads have a number of their own.

## Checks

| Check | Result |
|---|---|
| tsc · eslint on every changed source file, with the style baseline | clean |
| Unit set | 3,766 tests: 3,764 pass, 0 fail, 2 skipped |
| Golden, against release 2.1 | 14,140 reads, every one the same; two of the five seasons again on the final code (4,756) |
| Blind | 114 of 114, and 164 of 164 |
| The rehearsal (production's backup of November 20, migrated) | 1,296 reads, every one the same |
| The couch's real leagues, against live (2.2) | every read the same, no total moves |
| **The same on today's production** (the first complete backup, 1:32 PM, migrated as the release will) | 0492 goes in alone over 0493; every read of the couch's leagues the same (Survivor 51, 225; The Challenge 42, 64; The Traitors 3, 1,864; the sports leagues), and all 80 games' totals and places. Three results changed and undone on each of The Traitors 3's 10 episodes: its secret-role game came back exactly |
| **Fixes against real games** (`fix-rounds.js`, new, on three copies of production) | 358 of 362 pass. The four: Undo of "Sole Survivor" mid-season doesn't bring back saved claims (twice), a replacement's mark, a "Lineup set" flag (BACKLOG 669) |
| Two fixes on one episode | The Traitors 3 and The Challenge 42 to their ends, Survivor 51, The Traitors 5, Below Deck 13: two results change, and nothing else moves at any step; undone in turn, all as it was |
| The whole fix flow through the screens at 390 (`check-episodes-fix.js`, `check-result-fixes.js`, `check-episode-doors.js`, `check-episodes-tab.js`) | pass on a finished season, a week after an episode, The Traitors and Below Deck |
| **Every mark** (`marks-copy.js`, new) | five seasons: a show's record, its fixes and every stat, read at each episode, are the same once everything after it is gone |
| **Every page** (`crawl-copy.js --deep`) | 787 pages at 844 and 667: no error, nothing cut off sideways |
| Survivor 51's Episode 8, put right through the screen on the copy | one seat −2, same place; nothing in the other 77 games; undone exactly |
| The tab's speed on this PC, from Tonight | 0.3 to 0.55 s; the tab it replaces took 0.12 to 0.16. A phone that has seen the episode opens it at once |
| Production build · the release's own Linux build | both compile (gys-2014b3107-x64, 250 MB unpacked) |

### What checking the two together fixed

- **A fix and an ordinary settle got in each other's way** on an episode whose results had come in from an early look: a second, unrelated fix took nearly every other
  result of that episode out of every game (found on The Traitors 3's copy). A fix, or its Undo, now decides only the results it touches.
- **Two fixes undone in the other order lost the first;** one the answers disagreed about stayed in; one marked as a guess was taken as an answer.
- **"Mike lost his vote" was read, then refused** as no moment of this show's: every moment the page lists can be fixed.
- **An episode's winners ran into their own pictures** ("7 PEO PLE").
- **The tab waited for the show's own reads before asking for its episode;** it asks with them, and Tonight asks ahead.
- **An episode with only who went home in was called final** in every game once someone added a single moment to it, and people were told its final results were ready. It stays early.

## What's left

BACKLOG 653 (what every stat's build left), 660 to 662 and 664 to 669. **667's first line is live today and is being fixed next** (branch `settle-by-hand`): a result decided on the desk on an older episode can send its
other results out at the next answer. Until then, leave the desk's Check the results alone on older episodes; the Episodes tab is safe. The three new tables aren't in the backup until the backups' own fix goes out (666).

## After the release

1. **The user, Survivor 51's Episode 8:** Kristin's idol comes off through the new screen, in six taps (PLAN-episodes-tab.md, "Part 5, as built"). One seat −2, no place moves.
2. **Cristian's two credits on that episode** are the user's: the bot can check them from the same page (−2 and −6, one seat, no place moves).
3. `[timing]` lines for the episode's read, against 2.2's: a cold open is about 0.2 s more here, so watch it on the live server.
4. The first real fix by a player: the bot's answer within a couple of minutes, and one line in the bell.
