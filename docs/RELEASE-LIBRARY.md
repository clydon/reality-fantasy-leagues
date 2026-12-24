# The show library's release

> **Ready to go up (2026-12-24, 7:12 AM).** Everything live through release 5.9 is joined in, and all of it was checked on d2be1a9fa and its package, gys-d2be1a9fa-x64. If something else goes live first, it's joined in
> and what the two share is looked at again. The plan: [PLAN-show-library.md](PLAN-show-library.md).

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

`bash scripts/server/release.sh`. One migration, 0503, safe to run twice, and fine after the higher numbers already live. It only adds (one list of allowed values gets longer), and the release before it runs on it
unharmed: 393 reads as 9 people say the same, word for word, with it and without. The first `library.sh` makes its key on the server and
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

On d2be1a9fa, December 24, unless a line says otherwise.

| | |
| --- | --- |
| Types, lint, the unit set | types clean (the package's own build); 4,600 tests pass, 2 skipped, none fail (run on fab95c07e, which is this but for one missing import in the Scoring page); lint has one error, an old one in a file this never touched |
| 0503 on a copy of the December 22 backup that has 0505, 0506 and 0510 | applied, and again: no change |
| The page of a season that hasn't started, on the package (`check-coming-season.js`) | 20 of 20 |
| Every name on 9 people's 393 reads, beside what's live (`names-same.js`) | only New Blood's differs |
| The first files on that copy, by the server's own script inside the package (`library-post.js`) | a try: all six would go in. Then in, 11 to 14 s for the two long ones and under 5 for the rest, with the database beside it: 384, 115 and 251 results. A try again: nothing left to add |
| The kept reads' shapes (`kept-shapes.js`), beside what's live | new fields only: `seasonCalled`, and whether you're just watching. Nothing a phone holds is read differently |
| The import's own check (`check-library.js`) | all pass |
| The daily job run twice (`daily-quiet.js`), December 23, with release 5 | nobody told anything; Survivor 51 goes from "on now" to over |
| Home while a season goes in (`import-hold.js`), December 23 | 1.2 s against 1.0 |
| Every season's file (`library.js check`), December 23 | all 36 can go in; the four above are held for what they'd show, not for how they're made |
| A cast of 196 at 390, December 23 | Tonight, Players, an episode, Start a game, its draft room, a pick, a question, a lineup, the reveal |

**What the join with 5.1 and 5.2 turned up:** two places in the new code named a season by its listing's number. The watch along would have refused "S05E01" as January's Traitors, and the
desk's arrivals page wrote names its own way. **With everything through 5.9:** the Scoring page, and How it works opened from a game. All go by what the season's called now, and
tests/season-name.test.js fails on a new screen that doesn't. Our bot's own questions still say the listing's number: BACKLOG 904, before January 14.

**Not tried:** `library.sh` on the server itself, with its key made there (its posting half ran inside the package on this PC); an
import on a core as slow as the live one; a season longer than 12 episodes.
