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

Whoever runs a game changes points where they did before: Scoring has a button there, Change the points. A sport's games, and games not scored by what people do, are as they were.

## To put it live

`bash scripts/server/release.sh` from the commit. To take it back, put the release before it back ([DEPLOY.md](DEPLOY.md)); the database is the same for both.

## What was checked

CHECKS

## Known, and left

- **The Traitors has a long page:** about 28 things pay, so it's four screens. The rule is the spec's (everything worth 1 or more shows). Say if the smaller ones should fold sooner there.
- BACKLOG 837 (a sport's page and the desk still say How it plays and Rules), 838 (a bounty or a handicap counts beside an episode, and Scoring doesn't say so), 839 (a pushed page doesn't hold the keyboard).
- Release 2, changing the points here, waits for the user's look at this one.
