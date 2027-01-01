# Plan: the back seasons of Survivor and The Challenge

> **Status (December 31, 2026):** the seasons are made and checked ("State", below), and some are up; the rest waits, as all library research has been stopped by the user since December 25.
>
> *Before that:* **Status (2026-12-24):** begun, on branch `library-3` (off `library-live`, release 5.12). The state of each part is at the end. No season's results are in this repo, here or anywhere: counts and seasons only.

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
| A, the seasons | **All 50 whole and passing.** 22, 23, 27, 38 and 40 say their way back from the start; 7's was sprung, and is told from its own episode (`season.rules.later`). Those six go in once release 5.20 is live. Eleven of the others looked at on a phone, one played as a game |
| A2, Australia | **All 14 pass.** 2, 6, 8 and 14 had a way back sprung on everybody: told from the episode that sprang it, after 5.20. Where the place they waited is one or two people's for an episode (6, 8, 14) it's in the words and not on their faces |
| B, the survey | done: [SURVEY-challenge.md](SURVEY-challenge.md) |
| B, the seasons | **48 made: every season but 1 and 42,** All Stars 1 to 5, USA 1 and 2, World Championship. 42 is on the site already. 1 is five people who win or lose every mission together: nothing to pick between, so it isn't made. 26, 30 and 32 say their way back from the start; 28, 36, 37 and 38 had one sprung on them; 21, 24, 26, 32, 36, 37, 38 and 41 have pairs that change. Looked at on a phone: 16, 24, 25, 27, 28, 29, 30, 32, 37, 38, 40, 41, All Stars 3, USA 1 and World Championship |
| C | one row a show: the user's yes, December 24, 5:38 PM; branch `one-row-519`, in release 5.19 |

## What bites

- **Who's with whom is kept only where a phase says it's pairs they're in** (rulebook-compile.js `research.pairs`; the cast's own `groups` isn't enough). A season whose pairs change says it in its first phase, or everybody stays with whoever they began with, and every check passes (seen on a phone, The Challenge 37).
- **Never run the maker over a season that hasn't aired:** it had emptied Australian Survivor 15's cast, which held up all the show's others. It refuses now.
- **A show's first season to go in makes it a game,** and the rest are refused till it's in: Australian Survivor 15, The Challenge All Stars 5, USA 1 and World Championship.
- **Whoever comes back was left out of every question after it** on a season whose way back is a later change (`season.rules.later`): what was asked went by the rules as they stand in Episode 1. `comebackFrom` (db/rulebooks.js) says from which episode, and the research, the desk and the library all ask it now.
- **Where only a write-up says which of a week's two episodes it was** (a purge, a return): `<season>/answers/exits.json` in the makers' folder, `{ "Full Name": { "10/11": 10, "back": 5 } }`. Never in this repo: it's a result.
- **A reader can have a duel backwards** (The Challenge 30, one of its write-ups): two pages that agree beat it, and the write-up is put right by hand in `answers/gaps.json`.
- **Two tables that agree can both be wrong** (Survivor 7: both wikis put a return in the immunity column). `settle` in `answers/gaps.json` with `"over": true` goes over them, for something a person has looked at.
- **A place to wait is said on the face of everybody who's out** (selectors.ts `waitsAt`), till a result says they're out of it for good. So once the last way back is over, whoever goes is out of it the same night (`stintsOf`, challenge-season.js).
- **A sentence can sound like somebody was put up when they put up others** ("won the mission and put another team into the Dome"; "saved from being nominated"; "a penalty for the next challenge"). `cells.js` prints what each cell was read as: look at it for every new season.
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
