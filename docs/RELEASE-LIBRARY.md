# The show library's release

> **Ready but for its last round (2026-12-23, afternoon).** Releases 5, 5.1 and 5.2 are joined in (06c99bfe1; what's live is 6091f4684). The light checks have been run again on that; the
> rest of those marked "again" are run on Thursday morning, December 24, and it goes out by itself early that afternoon. A small 5.3 may be joined in before then. The plan: [PLAN-show-library.md](PLAN-show-library.md).

## What changes

1. "What do you watch?" and Add a show offer shows before you type: on now, starting soon with the day, just finished.
2. A show that's coming says the day it starts, wherever it's offered.
3. A season goes by what its network calls it: this fall's Traitors is "The Traitors: New Blood". Every other name is as it was.
4. A season that's over says so once its last episode has aired. Survivor 51 still says "on now".
5. A season that hasn't started has a page of its own: how long until it does, what's left to be ready, who's in it. A game can start before its people are
   announced; they join it the day they're known, and that couch is told once.
6. Who's in a coming season is looked up by itself, from 45 days before it starts.
7. Whole seasons can be brought in at once, and taken back while nobody's used them.
8. On the desk: Imported shows, under Find, and a line in the Inbox where a file and the site differ.
9. Whoever runs the site is told when it's time for new shows: every six months, or sooner if little is on.
10. Start a game on a season with nobody announced says what starts now and what waits for its people; a guess that needs nobody is a tap. "Every kind of game" ends with the kinds this show can't
    have, and why.
11. Start a game says a show's own word for its people (bakers, queens, players), where it said "cast members" of every show but Survivor.
12. A cast too big for faces is chosen from by name, with a field to find one: Start a game, a draft, a pick, a question. A night dozens go is said as a number and their names.
13. Our bot goes on asking about people who left, on a show whose rules bring people back. No season on the site has such rules today.
14. A season's Reddit thread is looked for by the number people use: January's Traitors is number 6 in the listings and "S05" on Reddit.
15. Nothing about anybody's games, points or results changes.

## How it goes up

`bash scripts/server/release.sh`. One migration, 0503, safe to run twice; the release before it runs on it unharmed. The first `library.sh` makes its key on the server and
restarts the app once, a few seconds.

**Then the first five, on the user's word.** A try first: it writes nothing.

```
bash scripts/server/library.sh rupauls-drag-race-19 the-traitors-5 the-traitors-6 hells-kitchen-25 the-great-british-bake-off-17 dancing-with-the-stars-35
bash scripts/server/library.sh --go rupauls-drag-race-19 the-traitors-5 the-traitors-6 hells-kitchen-25 the-great-british-bake-off-17 dancing-with-the-stars-35
```

Six names for five shows: `the-traitors-5` only gives this fall's season its name, `the-traitors-6` is January's. Each run takes a few minutes, most of it Hell's Kitchen's
and Dancing with the Stars' results. At a quiet hour.

**Nobody in the first five left and came back** (the engine can't hold a return yet: [PLAN-returns.md](PLAN-returns.md)):

- RuPaul's Drag Race 19 and The Traitors 5: not started. Neither show's rules bring anybody back; if one does it anyway, that's for the desk.
- Hell's Kitchen 25, The Great British Bake Off 17, Dancing with the Stars 35: nobody. Each person's one exit is their last, no reader named anybody after they'd gone, and no write-up says so.

**Held, not to go in with the rest** (settled with the main session, 2026-12-23):

- Beast Games 3 and Alone 13: not everybody who left is named anywhere, so the site would offer people who've gone.
- Love Island USA 8 and All Stars 11: somebody who came back reached the final, and the site would show them as out earlier. They wait for [PLAN-returns.md](PLAN-returns.md).

That leaves 31 of the 35. The Circle 8 is one of them: somebody came back, and neither won nor reached the final. So is America's Got Talent 21, whose 23 episodes went in after the count below: each has two readers and a
write-up, nobody left twice, and its `check` passes on that file.

## How to take it back

- **A show:** `bash scripts/server/library.sh --back <id>` (the id `--go` printed), or its History on the desk, while nobody follows it.
- **The release:** the one before goes back up as always (docs/DEPLOY.md). It doesn't read what 0503 made. A season brought in stays, as any show does.

## What was tried

| | On `show-library` alone | With release 5 joined (at its 0cb823498) |
| --- | --- | --- |
| Types, lint, the unit set | types clean; 4,381 tests pass and 2 are skipped (the one that keeps the shape of a phone's kept reads was brought up to date and run again by itself); lint has two errors, both in files this branch never touched | types clean; 4,431 tests pass, 2 skipped, none fail; lint the same two errors. Again |
| The import's own check (`check-library.js`) | all pass | all pass, with a return, a second exit and an arrival added. Again with 5.2 joined: all pass |
| The page of a season that hasn't started (`check-coming-season.js`) | 17 of 17 | 20 of 20, with the new Start a game. Again |
| The first five, brought in on a copy of production | all in | all in, 2 to 12 s each with the database beside it; the same results as before (384, 115 and 251) |
| Every name on 9 people's 393 reads (`names-same.js`) | only New Blood's differs | only New Blood's differs, against release 5's own build. Again |
| The daily job run twice (`daily-quiet.js`) | nobody told anything | nobody told anything; Survivor 51 goes from "on now" to over |
| Home while a season goes in (`import-hold.js`) | 1.2 s against 1.0 | |
| 0503 on a copy already on release 5 | | applied, and again: no change |
| The kept reads' shapes (`kept-shapes.js`) | | three reads have one new field, `seasonCalled`; nothing a phone holds is read differently. Again against what's live (6091f4684): the same |
| Every season's file (`library.js check`) | | all 36 can go in (America's Got Talent 21 again, with its episodes); the four above are held for what they'd show, not for how they're made |
| A cast of 196 at 390 | Tonight, Players, an episode | Start a game, its draft room, a pick, a question, a lineup, the reveal |

**What the join with 5.1 and 5.2 turned up:** two places in the new code named a season by its listing's number. The watch along would have refused "S05E01" as January's Traitors, and the
desk's arrivals page wrote names its own way. **With everything through 5.9:** the Scoring page, and How it works opened from a game. All go by what the season's called now, and
tests/season-name.test.js fails on a new screen that doesn't. Our bot's own questions still say the listing's number: BACKLOG 898, before January 14.

**Not tried:** the server's half of `library.sh` on the server itself, with its key made there (the endpoint and the posting script were run together on this PC); an
import on a core as slow as the live one; a season longer than 12 episodes.
