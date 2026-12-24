# Scoring, a page: change it

Built 2026-12-24 on branch `scoring-round` (folder `C:\Users\conor\rfl-r3`), over releases 5.6 to 5.8. Whoever runs a game changes its points on its Scoring page
([scoring-spec.md](design-round/scoring-spec.md), "Release 2"). **One migration, 0509, which only adds a table. No setting, no DNS.** It waits for the user's yes.

## What changes for people

1. **Whoever runs a game taps a bar to change what it's worth,** with − and +, half a point at a time. It says so over the bars, and each has a pencil.
2. **What it would do is said before it's saved:** "In Episode 7 you'd have had 7½, not 5½", and everybody's place and points, now and with it.
3. **Use other points:** the show's points, No negative points, ones saved with a name, or Clear all. Each says where it would put you. Trying one says "Not saved yet".
4. **Reset to the show's points** is a row of its own wherever a game's aren't the show's.
5. **Clear all** starts from nothing. A tap counts something at the show's number, where it stands in the list. Nothing can be saved till one thing counts, and it says how few do.
6. **Save with a name,** to use again for that show, this season or the next. Friends on the couch can use it; only whoever saved it changes, renames or deletes it. Games already on it keep their points.
7. **Everybody else in the game is told, once:** who changed what, and their own points before and since, as far as they've watched. The page says it too, for two weeks.
8. **Undo** is on the toast, and on the page until the next episode airs. Undone while the toast is up, nobody's told. Undone later, they're told that too, in the same place.
9. **Everybody who only plays** sees what they saw, with who can change it.
10. **This season's rules** has a row to each game's Scoring, where Change the points was. What counts is there only for a couch that turned something off before.
    Joined onto the looks (2026-12-24): **Manage this game** has a Scoring row of its own, to that game's page, and its row for what every game here plays by is called This season's rules.
11. **The show changing its points doesn't move a game that's been scored.** The game keeps the numbers it had, and says how many differ. A game nothing's been scored in follows the show.

A sport's games, and games not scored by what people do, are as they were. So is a game where everything's worth one: it has no numbers to change.

## To put it live

`bash scripts/server/release.sh` from the commit. It runs 0509 itself. The live database has 0510 already: `db/migrate.js` goes by what's missing, not by the last, and that was tried on a copy with 0510 in it.
To take it back, put the release before it back ([DEPLOY.md](DEPLOY.md)). The table stays and nothing reads it. A game whose points were changed keeps them, as before.

## What was checked

- **Every real game** on the December 22 backup, read only, nothing written:
  `points-change-real.js`: ten games scored by what people do, 3,644 readings, as each seat and a watcher at every mark. Read by this release, and after a save of nothing, everybody's table is what it was.
  With every number the show gives moved by one, as the desk might, five of those tables would have moved, and none did. What the preview says is what the table then says, and undoing gives the game back whole.
  `real-leagues-same.js --ref=dba9b6c91` (release 5.7): every league and every read the same.
- **The built package** (8c4cc11c1, `try-release.sh`, port 3135): `check-scoring-change.js` at 390 and 320, on a made-up couch: who may; a preview writes nothing and is right; every other game on the couch byte for byte the same; nobody told when it's undone in time, everybody
  told once when it isn't, and told again if it's undone later; what's refused; names; the page from tap to Undo. 114 checks, all passed.
  `check-scoring-page.js`: all passed. `check-new-ours.js`: all passed, with the desk really changing a number under a scored game. `check-new-backstage-ii.js`: its points and rules parts passed; two lines about waivers (the waiver row after Episode 5, and the strip's deadline) failed, which this release doesn't touch, and weren't looked into.
- **The unit set:** 4,576 passed, none failed, 2 skipped, `tests/scoring-sets.test.js` among them. **Types:** clean. **Lint:** clean on the page's files.
- **Migration 0509** on a copy that had 0510 already: it runs, runs twice safely, and every game's row is the same.
- **Golden, once** (`--before=dba9b6c91`): Survivor 49 and 50, 52 games, 5,940 reads, every one the same. The engine isn't changed. Dancing with the Stars made no games on this machine's database (its season isn't set up for games here), and 12 taped seasons aren't loaded here, so it read none of those.
- **The look:** `impeccable critique`, two reviewers, then one batch of fixes. Pictures at 390 and 320 with `scoring-page-static.js`. The story: https://claude.ai/artifact/BaQiqjcdEH7J3PWNoiiicN.
- No blind or rehearsal: nothing scores differently unless somebody changes it.

## Known, and left

- Changing only something that tells a secret role, and seeing whose total would move, could hint at who has one. Everybody's total already counts it, so it isn't new.
- Two pushes if somebody saves twice: each save is told. The preview is there so they needn't.
- Asking whoever runs it to change something is a later release, as are Start a game's own Scoring and your own moments on this page.
