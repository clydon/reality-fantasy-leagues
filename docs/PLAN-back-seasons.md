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

- **Two of them say it, none says otherwise:** in.
- **They say different things:** left blank, and said in the file. Who left, and how, has to be settled, so there two of the three are enough; where no two agree the season is held until somebody has looked.
- **Only the dataset can say it** (who sat out, a challenge's places, a journey, what an idol was called): in, by the dataset alone. Nobody contradicts it, and there's no second source to ask. The file says which came from where. This is a choice: an answer from an AI reader
  alone would not go in, but this is a table somebody keeps by hand, held against two others on everything they share.
- **Nobody can say it** (what somebody privately learned): not known.

### An old season's own rules

The show's rulebook on the site is today's: three tribes, journeys, idols, a final three, fire at the final four. On an old season "How it works", Start a game and the phases would say things that weren't so. So **every season gets its own copy,
worked out from its data and not written by hand:** how many castaways and tribes, whether there were idols, advantages, journeys, Exile, a shot in the dark, fire-making; how many finalists; how many were left at the merge, and when the jury began. A moment that
couldn't happen that season, or that no source can answer, isn't in its rules. What a moment is worth is the show's, the same every season.

The import can't give a season of a show it already has rules of its own yet: that's built here.

### Held: somebody voted out came back into the game

**Six seasons: 7, 22, 23, 27, 38 and 40** (found by program: somebody out of the game in one count of who's left and in it again later. Nobody else, in 51 seasons, but for people sent to Exile who were never out). The engine keeps one exit a person ([PLAN-returns.md](PLAN-returns.md)).
With Love Island USA 8 and All Stars 11 that's eight finished seasons waiting for returns, which is the reason to build them. Their files are made all the same, and kept.

### The order

1. BACKLOG 891, whoever was at Tribal: done (c960fae7e).
2. The step that makes a file from the sources, with a season's own rules.
3. Proved on 49 and 50 against the taped answers, in numbers.
4. 48, the first new one: read end to end on a copy as somebody watching it for the first time.
5. The look of an episode with no write-up. One reader a season only if it reads wrong without.
6. The rest, 47 down to 1, each through `check`.

## B. The Challenge

A survey first: which sources a program can read, season by season, and what each has (`docs/SURVEY-challenge.md`). No season's rules until the rulebook can say teams, then pairs, then each on their own, then a final with stages (branch `every-show`). Casts and photos don't wait.
Then a season at a time, newest first: one whole reading by Sonnet 5.6, then one round on its blanks only, each question asked once for the whole cast. A blank never overwrites an answer. Two readers only for the cast. Seasons where people come back in or are replaced are listed in the survey, and held like Survivor's six.

## C. A show with fifty seasons

Looked at on a copy with a dozen Survivor seasons in, at 390: Add a show, the season picker, a show's past seasons, Explore, Start a game. Anything that's a wall of rows is drawn and shown before it's built.

## State

| | |
| --- | --- |
| A1 | done |
| A2 | being built |
