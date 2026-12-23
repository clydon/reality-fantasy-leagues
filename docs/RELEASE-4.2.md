# Release 4.2: swiping between episodes, nobody behind on a game told its score, dark only

**Go** (2026-12-23, 3:31 AM ET). Package `gys-270ba0cea-x64.tgz`, built at `270ba0cea` (branch `release-4.2`, folder `C:\Users\conor\rfl-r4`); everything after it is docs and
checks. No migration. It goes over release 4.1 (43f750d68; GitHub master 5446ec9a0). The release is the main session's ([DEPLOY.md](DEPLOY.md)).

## What changes for people

- **A sideways swipe on the Episodes tab turns to the next episode,** and at the foot of each are the ones either side by name ([PLAN-episodes-tab.md](PLAN-episodes-tab.md),
  "The swipe"). Fix stays on from one to the next.
- **Somebody behind on a game, on their own clock, isn't told its score by any door.** The one that mattered most: a friend's words in a game's thread were pushed whole to a
  phone a quarter behind; now "Riley wrote in Eagles at Jets". A couch's live call isn't pushed to them, a player's log leaves the game out, and a Game-night draft waits. Going
  behind holds the score again on every phone of theirs, one they'd asked for too, and nothing live had closed to them opens again.
- **Two leagues' games on at once** keep their own teams' names. **Hockey's points in Pick a few** count goals and assists (it was 0 for everybody). Your results no longer stay
  hidden under a score you've already seen. No dot on the bell over an empty list.
- **Always dark.** Light mode is gone, from both designs, whatever the account or the phone says. The new Home's switch is under Settings, Home.
- **An answer that couldn't tell whether something happened** no longer counts as "it didn't", in answers from now on ([PLAN-results-settle.md](PLAN-results-settle.md)). Nothing settled moves.
- **gameyourshow.com/play** offers last weekend's games whatever day it is, and its titles fit.

**Rolled back** (`rollback.sh` to 4.1): nothing to undo in the database. 4.1's code would count new answers' couldn't-tells as noes again at the next settle. What phones keep under
either opens on the other.

## Checks

| Check | Result |
|---|---|
| tsc · eslint with the style baseline · production build | clean |
| Unit set | 3,984 tests: 3,982 pass, 0 fail, 2 skipped (before the last commit, which is a stylesheet and the offline page) |
| **The same answers as 4.1** (`cpu-cost.js same --all`), the couch's three people on a restored copy | 2,247 reads at their own marks, and 2,247 with everybody two episodes back: only `theme` gone from Home's and the profile's |
| **The same picture** (`home-copy.js same --pages`, new), 844 | Home and four shows' Tonight, Games, Episodes, Castaways and a game's page, as each of the three. What differs is this release's: the foot of an episode, and a held game's pick still says its lock. (And a GIF's frame, how many players a sport lists today, how far a strip is scrolled in a whole-page picture) |
| **The swipe** (`check-episodes-tab.js`) | 104 of 104. `check-episodes-fix.js` 62 of 62, on a development server (its stand-in bot answers in no other) |
| **The swipe on the couch's real seasons** (`swipe-copy.js`, new), each person, 844 and 667 | 198 of 198: a slow drag, a flick, back and forth in a hurry, the ends, one begun on the strip, one from halfway down a long page, Back after five. Held half way, an episode past their mark is its number, its date and who's still in as far as they've seen |
| **Behind on a game** (`check-gone-behind.js`, `check-bell-waits.js`), on the merged code | whole |
| **Dark only** (`check-dark-only.js`, new): account, phone and browser all saying light | 60 of 60 on the package: the server's own HTML, every frame drawn as 14 pages load, the phone's bars, nothing left to choose in Settings or the older design's Account |
| **Couldn't tell** | `settle-copy.js` against 4.1 on a copy each: every episode settled again the same, and in Survivor 51 and The Traitors 5 a decision and its undo move nothing else. `check-couldnt-tell.js` 23 of 23 |
| Phones: what 4.1 kept opened by this, and the other way (`check-kept-version.js`) · `check-kept-pages.js` · `check-hidden-again.js` | pass |
| /play (`check-play-alone.js` week, door, quick, nothing) | 28 of 28 |
| **The package** | 96 MB (4.1's was 130). Gone from it: the repo's docs, tests and scripts but the few previews load, and src/new, src/app and src/components, which nothing reads at run time. public/ is there once; 239 migrations; /play's files; no settings file |
| **The package run as the live server runs it** (`try-release.sh`) | pages, sign-in, the offline page, previews' own code loads; `check-episode-ask.js` whole on the one before the last commit |
| Every page (`crawl-copy.js --deep`), 844 | still running at the go (3:42 AM); its result comes here |

**Fixed here:** the offline page was still cream and orange, and on a phone set to light "This page could not be found" went white.

**Not covered:** a real phone; a real screen reader; the reveals and recaps, Channels, Reddit and the bot's clock, which nothing here touches ([RELEASE-4.1.md](RELEASE-4.1.md) has them). No long
checks: nothing here scores a game, and settling was compared whole.

## After the release

1. **Home as each person opens it, one swipe on Episodes, Settings with Home where Appearance stood;** `logs.sh` after half an hour.
2. **Thursday, 8:15 PM ET, Texans at Eagles:** with one phone a quarter behind and a friend writing in its thread, the push says who wrote and never what.
3. **The next aired episode's answers** are the first a couldn't-tell says nothing in: the desk's episode says which.
