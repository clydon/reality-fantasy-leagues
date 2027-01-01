# Plan: a library of shows, imported whole

> **Status (December 31, 2026):** live since 5.12, December 24. All library research has been stopped by the user since December 25.
>
> *Before that:* **Status (2026-12-23):** all five slices are built on branch `show-library`. Nothing's released, nothing's in production. It goes out as a release of its own after release 5 ([RELEASE-LIBRARY.md](RELEASE-LIBRARY.md)).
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

## Names

TVmaze numbers a show's seasons one after another; its network may not. NBC's fall season of The Traitors is "New Blood" and January's is "The Traitors 5", which
TVmaze has as 5 and 6. `show_seasons.called` keeps the network's own word, and `src/lib/game/season-name.js` is the one place that says a season's name, on
the server and the screens. The number stays what a season is known by: a game's settings, the listings, a page's address.

Proof, on two copies of production: `node scripts/dev-test/names-same.js` (9 people, 393 reads: only New Blood's name differs).

## A season that hasn't started

- **Its people.** Nobody's asked who's in it until 45 days before it starts, when shows begin to say; then every three days until somebody can. Quietly.
- **A game can start first.** Any game that fits the show. It has nobody in it, and gets them the day the season does, whether from a file or our bot. (Before
  2026-12-23 a game on a season kept its people from ever coming.) A Prediction Sheet's yes and no questions can be answered before that; a draft waits.
- **Its page** says how long, what's left to be ready for night one, who's in it: [design-round/coming-season.md](design-round/coming-season.md). Somebody can say
  they're just watching (`show_follows.watch_only`), and it stops asking.
- **A couch whose game was waiting to draft is told once** when the people are announced (`notifyCastIn`), and nobody else. A try tells nobody (`whenKept`).

## What's offered before anybody types

`src/lib/shelf.ts`: On now, Starting soon (within 100 days, with its day), Just finished (within 90), in first run and in Add a show. Any season that's ready the
moment it's added is on one, whoever added the show: it's a game, and in the TV listings. Everything else is found by typing.

## It stays fresh

- **New seasons come by themselves:** the daily listings job makes the next season of any show that's here once TVmaze has it, with a date or without.
- **Which new shows matter can't be automated,** so whoever runs the site is told (`src/lib/server/library/fresh.ts`): six months after a season was last brought
  in, and sooner when fewer than four shows are on now or start within a month. A line in the desk's Inbox while it's so, and once on their phone, then no more
  for a month. The first run only notes the day: `node scripts/dev-test/daily-quiet.js` ran the whole job twice on a copy, and nobody was told anything.
- **The front page** is made from `~/.gys/library/front/` (`node scripts/library.js front`): each season's dates by its own episodes, and names and faces, never a
  result (docs/FRONT-SHOWS.md, on branch front-page-2).

## What it costs, measured (2026-12-23)

| | |
| --- | --- |
| **Making one** | A season with results: 17 to 30 minutes and 0.7 to 1.3 million tokens. A cast: about 2 minutes and 0.1 million tokens a reader. No paid key, nothing asked of our bot |
| **A file** | 280 to 775 KB for a whole one |
| **In the database** | Bake Off 17 (115 results) and Drag Race 19 (its cast) together: 0.9 MB |
| **Bringing it in** | With the database 16 ms away: Hell's Kitchen (384 results) 99 s, Bake Off 40 s, one with no results 3 to 5 s. Nearly all waiting: 3.5 s of processor here, about 11 s on the live server's |
| **Everybody else meanwhile** | Home read over and over beside it: 1.2 s against 1.0 alone, 3.6 at the worst (`scripts/dev-test/import-hold.js`). The processor is multiplied from this PC's, not measured on the server. One at a time, at a quiet hour |

It holds one database connection and its show's row for that long. Whatever only points at the show (a follow, a game) goes on.

## The slices

| | | |
| --- | --- | --- |
| 1 | The file, the import, its key, making one | Built. `scripts/dev-test/check-library.js` |
| 2 | A season by its network's name | Built. `names-same.js` |
| 3 | It stays fresh; Imported shows on the desk | Built. `daily-quiet.js` |
| 4 | The page of a season that hasn't started | Built. `check-coming-season.js` |
| 5 | What do you watch?, on three shelves | Built |
| | The 35 seasons the user approved | 4 are whole, 9 that haven't started are all they can be. The rest: a makers' session |
