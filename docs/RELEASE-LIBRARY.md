# The show library's release

> **Being got ready (2026-12-23).** It goes out by itself after release 5, once release 5 is joined into `show-library` and the checks below are run on that.
> What's marked "to do" waits on it. The plan: [PLAN-show-library.md](PLAN-show-library.md).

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
10. Nothing about anybody's games, points or results changes.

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

## How to take it back

- **A show:** `bash scripts/server/library.sh --back <id>` (the id `--go` printed), or its History on the desk, while nobody follows it.
- **The release:** the one before goes back up as always (docs/DEPLOY.md). It doesn't read what 0503 made. A season brought in stays, as any show does.

## What was tried

| | On `show-library` alone | With release 5 joined |
| --- | --- | --- |
| Types, lint, the unit set | types clean; 4,381 tests pass and 2 are skipped (the one that keeps the shape of a phone's kept reads was brought up to date and run again by itself); lint has two errors, both in files this branch never touched | to do |
| The import's own check (`check-library.js`) | all pass | to do |
| The page of a season that hasn't started (`check-coming-season.js`) | 17 of 17 | to do |
| The first five, brought in on a copy of production | all in | to do |
| Every name on 9 people's 393 reads (`names-same.js`) | only New Blood's differs | to do |
| The daily job run twice (`daily-quiet.js`) | nobody told anything | to do |
| Home while a season goes in (`import-hold.js`) | 1.2 s against 1.0 | |
| 0503 on a copy already on release 5 | | to do |

**Not tried:** the server's half of `library.sh` on the server itself, with its key made there (the endpoint and the posting script were run together on this PC); an
import on a core as slow as the live one; a season longer than 12 episodes.
