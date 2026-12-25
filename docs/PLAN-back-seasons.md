# Plan: the back seasons of Survivor and The Challenge

> **Status (2026-12-24):** begun, on branch `library-3` (off `library-live`, release 5.12). The state of each part is at the end. No season's results are in this repo, here or anywhere: counts and seasons only.

The user, December 24: "Also for the library I want to get as many challenge and survivor seasons added".

## A. Survivor 1 to 50, by program

### Where it comes from

| | What it has | Seasons |
| --- | --- | --- |
| **survivoR** (Daniel Oehm and contributors, MIT licence) | Who was on it, their tribes day by day, every vote, every challenge and its places, idols and advantages, journeys, jury votes, episode titles and dates | 1 to 51 |
| **Wikipedia**'s season page | Who left and how, every vote, who won immunity and reward alone, who came along | 1 to 51 |
| **The Survivor Wiki**'s season page | The same, kept by other people | 1 to 51 |
| **TVmaze** | Episodes as the app numbers them | 1 to 51 |
| **TMDB** | A photo of nearly everybody | 1 to 51 |

True Dork Times states no terms for reuse, so nothing of it is copied.

### What's kept, and what isn't

- **Two of the three say it:** in, whatever a third says (its difference is counted).
- **They say different things and no two agree:** not known, and asked of the season's reader.
- **A page that calls somebody a name we don't know them by says nothing of them.** It used to be read as a no, and two such pages outvoted the data about somebody leaving. `node ~/.gys/library/tools/whole.js <season>` holds a file against itself for this:
  everybody leaves once or is there at the end, one winner, nobody does anything after they've gone, and each write-up names who went.
- **Only the dataset can say it** (who sat out, a challenge's places, a journey, what an idol was called): in, by the dataset alone. Nobody contradicts it, and there's no second source to ask. The file says which came from where. This is a choice: an answer from an AI reader
  alone would not go in, but this is a table somebody keeps by hand, held against two others on everything they share.
- **One reader a season for what's left** (the main session, December 24): what somebody privately learned, who went through a bag, where the tables differ, and the write-ups, each question once for the whole cast. Nobody named is not known, never a no.
- **A face for everybody or for nobody.** TMDB's first, then the show's own portraits on its fan wiki.
- **A reunion isn't an episode.** It's left out and said (`season.leftOut`), and the count holds, so the listing can't put it back after the finale.

### An old season's own rules

The show's rulebook on the site is today's: three tribes, journeys, idols, a final three, fire at the final four. On an old season "How it works", Start a game and the phases would say things that weren't so. So **every season gets its own copy,
worked out from its data and not written by hand:** how many castaways and tribes, whether there were idols, advantages, journeys, Exile, a shot in the dark, fire-making; how many finalists; how many were left at the merge, and when the jury began. A moment that
couldn't happen that season, or that no source can answer, isn't in its rules. What a moment is worth is the show's, the same every season.

The import can give a season it makes its own rules since this branch (`season.rules`). **A back season can't go up before it does.**

### Held: somebody voted out came back into the game

**Six seasons: 7, 22, 23, 27, 38 and 40** (found by program, council by council, `stintsOf`: out by the vote or waiting somewhere, and in it again. Nobody else, in 51 seasons, but for people sent to Exile who were never out). The engine keeps one exit a person ([PLAN-returns.md](PLAN-returns.md)).
With Love Island USA 8 and All Stars 11 that's eight finished seasons waiting for returns, which is the reason to build them. Their files are made all the same, and kept.

### The order

1. BACKLOG 891, whoever was at Tribal: done (c960fae7e).
2. The step that makes a file from the sources, with a season's own rules.
3. Proved on 49 and 50 against the taped answers, in numbers.
4. 48, the first new one: read end to end on a copy as somebody watching it for the first time.
5. The look of an episode with no write-up. One reader a season only if it reads wrong without.
6. The rest, 47 down to 1, each through `check`.

## A2. Australian Survivor (the user, December 24: don't forget its seasons)

The same step: `library.js survivor AU14 --called="Redemption"`, by the listings' number. The dataset has 12 seasons, 2016 to 2026, which the listings number 3 to 14. The show itself is made a game by australian-survivor-15, so that one goes up first. The dataset has rows for
South Africa 1 to 9, the UK 1 to 3 and New Zealand 1 and 2 as well: not made.

- **1 (2002) is nobody's data and is made all the same:** `src/lib/game/sources/survivor-wiki-tables.js` reads Wikipedia's page into the dataset's own rows, and the Survivor Wiki is what it's held against. What neither page says (who sat out, who came second) is asked of the reader or left out of its rules.
- **2 (2006), 6, 8 and 14 have people coming back,** and wait for `returns`. 2 reads the same way as 1, but the two who came back did it in a challenge its page draws as a column of the vote: read that as a way back before making it.
- **Its pictures are TMDB's 10957, not the entry the listing links to** (299201, the 2002 one, with nothing in it). TMDB counts from 2016, so a file says its season's number there too (`season.tmdb`).

## B. The Challenge

A survey first: which sources a program can read, season by season, and what each has (`docs/SURVEY-challenge.md`). No season's rules until the rulebook can say teams, then pairs, then each on their own, then a final with stages (branch `every-show`). Casts and photos don't wait.
Then a season at a time, newest first: one whole reading by Sonnet 5.6, then one round on its blanks only, each question asked once for the whole cast. A blank never overwrites an answer. Two readers only for the cast. Seasons where people come back in or are replaced are listed in the survey, and held like Survivor's six.

## C. A show with fifty seasons

Looked at on a copy with a dozen Survivor seasons in, at 390: Add a show, the season picker, a show's past seasons, Explore, Start a game. Anything that's a wall of rows is drawn and shown before it's built.

## State

| | |
| --- | --- |
| A, the step | done: `scripts/survivor-season.js`, `library.js survivor <n>`; a season's own rules, the readers' question, every face |
| A, the seasons | 49 of 50 whole and passing. 22, 23, 27, 38 and 40 are made with their way back (branch `library-5`, which is release-520 with this work on it): they go in once `returns` is live, and nobody has looked at them on a phone yet. 7's way back was sprung on everybody: it waits for `told-from` (`season.rules.later`, docs/IMPORT-A-SHOW.md there). Eleven of the others looked at on a phone, one played as a game |
| A2, Australia | ten pass: 1, 3, 4, 5, 7, 9 to 13. 2, 6, 8 and 14 wait for `told-from`: in the data the place they wait first turns up in the middle of 6, 8 and 14 (`waitsAt`), so their rules can't say it from the start |
| B, the survey | done: [SURVEY-challenge.md](SURVEY-challenge.md) |
| B, the seasons | **38 made:** 2 to 20, 22, 23, 25, 27, 29, 31, 33, 34, 35, 39, 40, All Stars 1 to 5, USA 1 and 2, World Championship. The ones from `every-show` on (seventeen, on `library-4` and `library-5`) say each stage as a phase; 16, 27 and 40 are looked at on a phone, and one of the drawn kind (25), USA 1 and World Championship are still to be. 26, 28, 30 and 32 are still to be made, with a way back read off the chart (28's was sprung, and so was somebody's in 26); 21, 24, 36, 37, 38 and 41 for a pair that changes (SHOW-GAPS 16). 1 is five people who win or lose every mission together: nothing to pick between, so it isn't made |
| C | one row a show: the user's yes, December 24, 5:38 PM; branch `one-row-519`, in release 5.19 |

## What bites

- **A council is in the episode its votes say.** The dataset's list of who's in is a night ahead of its votes in a few seasons (22, 27, Australia 8), and an exit dated by it was a night late. The season's own write-ups said so: `check` names an episode whose write-up doesn't name whoever its results say went, and that's worth reading every time.
- **Somebody who comes back** is `stintsOf` and `nightFor` (survivor-season.js): in and out night by night. `node ~/.gys/library/tools/survivor-over.js <library dir> <folder…>` prints it in counts.
- **Somebody new partway is shown from the first night,** in a group of their own if they came as a pair (The Challenge 27): the app has no "not here yet" (SHOW-GAPS 17).
- **Three Challenge spin-offs have an order.** All Stars 5, USA 1 and World Championship make their show a game here, so each goes in before its show's other seasons, which carry rules of their own (`FIRST` in `scripts/challenge-season.js`).
- **What a chart marks as winning the day isn't the same thing all season.** Where a season has teams for a while, the guide says whose day it was in those weeks and the chart in the others (`stages` in `challenge-rules.js`). `node ~/.gys/challenge-sources/over.js <library dir> <folder…>` prints a season an episode a line, in counts: look at it before anything else.
- **A week over two episodes:** the elimination is won the night somebody lost it, which the cast's own table dates.
- **The fan wiki's cast tables date everybody by the episode's title,** a second look at every exit: `node ~/.gys/challenge-sources/dates.js <library dir>`. On 2026-12-24 it put four exits of season 5 right and five finalists on the day they were cut; three it says otherwise in 6 and 15 are Wikipedia's and the write-ups' to say.
- **Never make a season again in `~/.gys/library` while somebody's importing from it.** `LIBRARY_DIR=<a copy>` makes it beside, and `node tools/differ.js <a> <b> <season…>` says what moved.
- **A no has to have been said.** A chart that marks three of a winning team of sixteen isn't saying the others lost (The Challenge, twelve seasons), and a page whose names can't be read isn't saying they did nothing. `library.js check` holds a file to that.
- **The Survivor Wiki's and Wikipedia's vote tables put one to five label columns before the first vote,** and draw the jury's vote as one more column.
