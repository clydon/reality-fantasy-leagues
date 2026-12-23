# Plan: a library of shows, imported whole

> **Status (2026-12-23): slice 1 being built** on branch `show-library` (folder rfl-merge, port 3034). Nothing's released, nothing's in production.
> How to make a season's file: [IMPORT-A-SHOW.md](IMPORT-A-SHOW.md).

## The ask (the user, 2026-12-23)

> I want us to import some popular shows. I think we can get a good baseline of shows to add. We should probably have an import endpoint or
> something so we can do the work on our end via claude then import it in full. I want us to have a solid foundation of competition shows from the
> past 6 months. Maybe a handful of scripted shows. The homepage should be dynamic for those different shows. And we should get a reminder every 6
> months import new shows so the frontpage stays fresh and relevant and not stale (someone seeing survivor 50 today would think "well this site is
> outdated". In fact if we get the upcoming seasons even better, and highlight they are upcoming so people can start early rather than wait until
> airing)

The user approves the list of shows before anything's made in bulk.

## Settled first (2026-12-23, agreed with the main session)

| | |
| --- | --- |
| **Public or private** | The repo is public. It holds the code, the file's shape, the guide and a made-up show for the checks. No real season's file goes in it: a finished season's results are spoilers for anybody reading, and they'd grow for ever. |
| **Where files live** | `~/.gys/library` on the user's PC (a git of its own, pushed nowhere), and a copy of each on the server as it goes in (`/opt/gys/library`). A third copy in a private GitHub repo is the user's to say. |
| **Our bot** | Not a second voice on imported results. Each episode comes with two readers' answers, each filed as a source of its own, and a third's where they disagreed. A file with a result still split, or that only one reader found, is refused, so the tie-break and the clock's look-ups have nothing to look at. Once somebody follows the season, the bot looks up what airs after the file was made, as for any season. |
| **Room on the server** | See "What it costs", measured. |

## The file

One JSON file a season: `src/lib/game/season-file.ts` has its shape and says what's wrong with one. It holds what the listings know (the show, the season
and its episodes as TVmaze has them, art by address), and **answers, in the shapes our bot's are in**: how it's played, what scores, who's in it, each
episode by each reader, the write-ups. What couldn't be found is said in `unknown`.

Answers and not finished rows, so the import reads them with the same code and the same checks as an answer from our bot or a person. A year of
lessons (names people go by, a title that repeats, "couldn't tell") is in those questions and readers already, and stays in one place.

## How it goes in

`src/lib/server/library/import.ts`, in one transaction, by the app's own ways: the show made from its listing (`add-show.ts`), set up as a game
(`make-game.ts`), its moments priced (`desk-rulebooks.ts`), its cast sent (`desk-cast-page.ts`), each reader's answers filed and settled
(`community-results.ts`).

- **One transaction.** Each of those takes a client from the pool and commits by itself. `one-tx.ts` hands them one client instead, their BEGIN a savepoint.
  So a file goes in whole or not at all.
- **A try is the default,** and it's the real thing taken back at the end: what it says it would add is what it adds.
- **A season somebody plays:** nothing is written on it, whatever the file says. Where they differ is a line on the desk.
- **What's there stays:** a rulebook, a cast, an episode anybody has answered, a write-up. Only blanks are filled (a photo, a name they go by), never one a
  person emptied.
- **The same file twice changes nothing.**
- **Taken back in one step** from the show's History on the desk, or `library.sh --back`, while nobody follows it, plays it, has watched it here or talked
  about it.
- **Differences say where and how many,** never what: an episode ahead of whoever reads the desk is a spoiler.

## The key, and somebody who steals it

`POST /api/library/import` wants two things, both of them (`src/lib/server/library/key.ts`):

1. **To come from the server itself.** Caddy writes who a request is from and never takes the caller's word for it. Anybody outside gets "Not found".
2. **`LIBRARY_KEY`**, made on the server by `library.sh` the first time, in the app's settings alone. It's never on this PC, in a file here or on a screen.

A stolen key does nothing from outside. Somebody with the key *and* a way onto the server has the database already. All the key itself allows: adding shows
and seasons nobody plays, filling blanks on ones nobody plays, taking back an import nobody has used. Never a game, an account, a result that's in, or
anything a person put right.

## On now, coming, finished: one rule

`seasonStatus` in `src/lib/game/listing.ts`, by the season's own episodes. Two things were wrong before it, both seen on 2026-12-23:

- **TVmaze's season dates run from its first special to its last.** Bake Off 17 read "on now" until New Year's Day for its holiday specials, five weeks after its
  final. Drag Race 19 read "on now" since a cast special five weeks before it starts. `seasonSpan` takes the regular episodes' own days.
- **A season with no listing was never closed.** Survivor 51 read "on now" a week after its finale. The daily job now closes one once its last episode has aired.

Everything that shows a season's status reads the stored one (`show_seasons.status`), which this rule writes; nothing else should work it out for itself.
