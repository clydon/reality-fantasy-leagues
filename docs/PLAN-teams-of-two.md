# Plan: a cast of teams of two (The Amazing Race 39)

> **Status (December 31, 2026):** what it needs is live with the library (5.12). Putting the teams in on the site waits for the user's word (BACKLOG 903).
>
> *Before that:* **Status (2026-12-24):** its file is made and checked (`~/.gys/library/the-amazing-race-39`): 13 teams with their official photos, 307 results over 12 episodes, 12 write-ups. Tried for real on a copy of the December 22 backup: the 26
> come out, the teams go in, and a second try has nothing to add. Steps 1 to 4 below are done; 5 to 7 wait for the user's look at the library's first five. What it needed is on `library-next`, joined into the library's release.
> BACKLOG 903. The season is on the site as 26 people, its own rulebook says 13 teams of two (`cast.unit: "pairs"`), and the card for a face shows two people together.

## What's there

Read on a copy of the December 22 backup, by counts:

| | |
| --- | --- |
| Its cast | 26 people, each a row, each with a photo, approved; nobody has changed one since our bot brought them in on November 1 |
| Its rulebook | in force, reviewed: "teams", 13 of them, `unit: "pairs"` |
| Its episodes | 12, dated and titled. **No results and no write-ups** |
| Who follows it, and games on it | **Nobody, and none** |

So nothing anybody has scored, picked or marked moves, and the whole cast can simply be made again. The backup is two days old, so the file asks the live site again
as it goes in, and is refused if anybody has started to follow it or play it.

## Why it happened

The question our bot asked for a cast (`buildCastPrompt`, src/lib/game/formats/cast-prompt.js) said "One row per person" on every show, a show of pairs too. The rulebook knew; nothing told the question. The next show of pairs would come
in the same way.

## What's built (branch `library-next`, off `show-library`)

- **The question asks for a team a row** where the rulebook says pairs (cast-prompt.js): the team as the show bills it, each of the two by full name with a photo of their own where there is one, and one photo of both. An answer that names
  one person has a problem on that row and doesn't go in. Every other show's question is what it was, word for word.
- **Each of the two is kept** in `season_cast.bio.two`, the shape the new card for a face reads.
- **A team is credited by its people.** The listings name 26 people, and 13 real teams were refused as "another season's cast" (tried on the copy): either of the two counts now.
- **Two readers' teams are joined by who's in them,** whichever is named first.
- **A file can have a season's cast made again:** `library.js take <name> cast a.json b.json --again`. The people there come out and the file's go in, in one step, and taking the import back puts the same rows there again. Refused once
  anybody follows, plays, watched or talked about the season, a result names anybody, or the desk has locked somebody. Without `--again` an import still never replaces anybody.
- Checks: tests/cast-import.test.js, tests/season-file.test.js, `check-library.js`.

## The steps, for the second batch

Before: this branch's release is up. (The new card for a face, live since release 5.10, is what calls a team by both names.)

1. A folder of its own, on this PC: `node scripts/library.js start --tv=18 --season=39 --db=restore_library`. That copy has the season as the site has it, so the questions come in its own rulebook's words.
2. `node scripts/library.js ask <name> cast --db=restore_library`, to two readers. Then `take <name> cast a.json b.json --again --db=restore_library`.
3. `ask <name> episodes`, `read`, `ask <name> recaps`, as for any season ([IMPORT-A-SHOW.md](IMPORT-A-SHOW.md)): 12 episodes. The teams go in with no results if this is left for later, and a second file, without `--again`, brings them.
4. `node scripts/library.js check <name> --db=restore_library`. It should say "Its cast made again: the 26 here come out", "13 teams of two in it" and "How it's played, as it is".
5. On the user's word, `bash scripts/server/library.sh <name>`, which asks the live site the same and writes nothing. **If it says somebody follows it or there's a game on it, stop there.**
6. `bash scripts/server/library.sh --go <name>`, and look at it at 390: the season's page, Players, a team's card, Start a game's lineup and a pick. The longest names are the ones to look at.
7. To take it back: `bash scripts/server/library.sh --back <the id --go printed>`, while nobody has used it.

**Only this one:** no other season on the site has a rulebook of pairs (the same copy), and none of the library's files does.

**Left:** photos found in the listings for a new cast aren't looked for by each of the two, so our bot's own answer for a show of pairs has only the photos it found.

## What it took

Readers one at a time, each `claude -p` with web tools only (`~/.gys/library/tools/reader.js`), all on claude-sonnet-5-6: two for the cast, two for the episodes in runs of six, a third for what they differed on, one for the write-ups.
45 minutes. 0.7 million tokens of theirs, and 5.9 million of the small model's that reads each page for them. The two agreed on nearly everything that scores much, all who left included; they differed on small moments, 113 of them, and the third
left 30 of those not known. One line I added to the write-ups' question went against the app's own and had to be asked again: give a reader the app's words, and add only where to look.
