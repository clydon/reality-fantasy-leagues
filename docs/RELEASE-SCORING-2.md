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
11. **The show changing its points doesn't move a game that's been scored.** The game keeps the numbers it had, and says how many differ. A game nothing's been scored in follows the show.

A sport's games, and games not scored by what people do, are as they were. So is a game where everything's worth one: it has no numbers to change.

## To put it live

`bash scripts/server/release.sh` from the commit. It runs 0509 itself. The live database has 0510 already: `db/migrate.js` goes by what's missing, not by the last, and that was tried on a copy with 0510 in it.
To take it back, put the release before it back ([DEPLOY.md](DEPLOY.md)). The table stays and nothing reads it. A game whose points were changed keeps them, as before.

## What was checked

CHECKS

## Known, and left

- Changing only something that tells a secret role, and seeing whose total would move, could hint at who has one. Everybody's total already counts it, so it isn't new.
- Two pushes if somebody saves twice: each save is told. The preview is there so they needn't.
- Asking whoever runs it to change something is a later release, as are Start a game's own Scoring and your own moments on this page.
