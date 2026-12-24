# Scoring, a page: see it

Built 2026-12-23 on branch `scoring-round` (folder `C:\Users\conor\rfl-r3`), over release 5.4 and the old design's removal. The look is Big numbers, the user's pick
([scoring-spec.md](design-round/scoring-spec.md)). It's the first of six releases and changes nobody's points. **No migration, no setting, no DNS.**

## What changes for people

1. **A game scored by what people do has a Scoring page:** a bar for each thing that can happen, its points big at the left, best at the top, what costs you under it.
2. **See why** adds up any of your episodes: each of yours, what they did, what each paid. A captain, a double night or somebody picked up later is a line of its own.
3. **Tap a bar** for who's done it, episode by episode, as far as you've watched. Tap one of those for the episode's page, where Fix it is.
4. **Small faces on the bars** are yours who did it in that episode.
5. **Rules is now How to play.** It says how the game goes, with one row to Scoring, and no list of points. The ⋯ has both.
6. **Your own row in Scores** opens See why for that episode.
7. **Somebody on the couch who isn't playing** sees the page too, with nobody's episodes on it.
8. **How it works** shows a show's points as the same bars, headed Scoring, in the show's own words ("Won the Immunity challenge", where it said "Individual immunity win").
9. **A game where only a few things count says so,** and lists what they're worth there. The old list gave every moment at the show's points.
10. **"How Survivor works", at the foot of How to play, opens.** On a game's page it did nothing, and the code that's live has the same gap.

Whoever runs a game changes points where they did before: Scoring has a button there, Change the points. A sport's games, and games not scored by what people do, are as they were.

11. **A game with its own numbers says "This game's own points",** how many aren't the show's, and what the show gives. It never says "changed": The Challenge 42's game holds nine numbers from when it was made that aren't the show's any more, and nobody changed them.

## To put it live

`bash scripts/server/release.sh` from the commit. To take it back, put the release before it back ([DEPLOY.md](DEPLOY.md)); the database is the same for both.

## What was checked

- **The built package** (4ae4074a1, `try-release.sh`, port 3135): `scripts/dev-test/check-scoring-page.js`, 120 checks at 390 and 320, all passed. What each person sees stops at their own episode (one was at 3, the others at 5);
  each episode's lines come to its number, that's the number the game says, and together they're the standings'; somebody watching sees the list alone, somebody off the couch nothing.
- **The sums:** `tests/scoring-page.test.js`, over all 51 shapes in the fixtures that are scored by what people do, as each person, at every episode. A Traitors result that tells a secret role stays out until they've left.
- **The unit set:** 4,492 passed, none failed, 2 skipped. **Types:** clean. **Lint:** clean on the changed files.
- **The look:** the page beside the picked drawing on the same made-up team, with the same 5½ (`scripts/dev-test/scoring-page-static.js`, the real page with no server; thirteen states at both widths). `impeccable critique`, two reviewers, then one batch of fixes.
- **Every real game:** `scripts/dev-test/scoring-real-games.js` on the December 22 backup, read only: ten games scored by what people do, 608 pages, as each seat and a watcher at every mark. Every episode comes to the engine's number, and every season to the table's.
- **After the package above,** the words of 11 were put right (this note's commit): the unit test, types and pictures again, not a new package.
- No golden, blind or rehearsal: nothing scores differently.

## Known, and left

- **The Traitors has a long page:** 29 bars that pay, so it's four screens with See why open. The rule is the spec's (everything worth 1 or more shows). Say if the smaller ones should fold sooner there.
- BACKLOG 837 (a sport's page and the desk still say How it plays and Rules), 838 (a bounty or a handicap counts beside an episode, and Scoring doesn't say so), 839 (a pushed page doesn't hold the keyboard).
- Release 2, changing the points here, waits for the user's look at this one.
