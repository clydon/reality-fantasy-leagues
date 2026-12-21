# Release 1: the redesign

The branch is `release-prep` (folder `C:\Users\conor\rfl-release`), cut from `redesign` at lane 5's part 7 with `redesign-sports`, `live-test`
and `live-test-nba` merged in, then release prep's fixes. **The release is held (the user, 2026-12-20, 11:40 PM) for three fixes from the NFL
live test**, which the main session merges in with lane 5's end; then the checks under "Still to run" run once on that final cut, and the
user gives the go-ahead. Never on a Wednesday, nor right before the couch's evening. The release itself is the main session's
`bash scripts/server/release.sh` (docs/DEPLOY.md).

## What changes for people

What plays differently comes first.

- **A show's lineup is always full.** In every show game with lineups, an empty starting slot plays the first on the bench. There's no
  setting for it any more (Game settings' switch is gone). It starts from each live game's next episode, so nothing already played moves.
  On production that's two games: The Challenge 42's from Episode 15 and Survivor 51's from Episode 14. The Traitors games already had it
  from their first episode. Sports lineups aren't touched.
- **Sports lineups, picks and drafts lock at kickoff for everyone,** whatever the game's pace. The pace only says when you see results.
- **You see your opponents' starters before airtime** in a head to head lineup game, once their lineup is set. Hide starters until the lock
  is still a switch in Game settings.
- **Side bets are gone** from new games. Bets already made keep their points in the history.
- **Everyone has a face.** It's picked for you from a set of drawn faces, and you can change it in Your profile (one face per couch).
- **Sports scores: "Straight away"** joins the spoiler shield's choices. Sports are held by default; "Straight away" shows a game's results as
  they come in.
- **The bell says who joined by their first name** ("Riley and Sam joined Week 15 picks"), never a username. Production has this slip today.

Everything else is the new look and new screens:
- **The Prime Time look:** team-colour fields, a white rule for what's yours, and one type scale.
- **Every game type's own screens.**
- **The watch along's notes:** a moment no game tracks ("Jelly cried").
- **Home's champion plate,** which you can dismiss.
- **Hide player names in Reddit's comments** (Settings › Watch along).
- **The two live tests' fixes,** including every invite link's Join, which threw on the redesign.

## Migrations, in order

Each runs once, inside a transaction, through `db/migrate.js` (the release runs it). Each is safe to run twice, and safe for the code
before it (so a rollback needs no migration undone).

| # | What | Safe twice | Production |
|---|---|---|---|
| 0483 | `watch_reactions` takes a `note` kind (Score it's typed note) | drops and re-adds its two checks | the check names match 0131's (asserted on the Neon branch) |
| 0484 | `user_settings.champ_closed` (the champion plates you closed) | `IF NOT EXISTS` | a column with a default: instant |
| 0485 | `user_settings.face` (the face you chose; none = your default) | `IF NOT EXISTS` | nullable, no backfill |
| 0486 | `user_settings.reddit_names_hidden` | `IF NOT EXISTS` | a column with a default |
| 0487 | `settings.benchFill` on show lineup games that lack it: their next episode still to play | writes only where missing | 2 leagues, the 12-20 backup and the Neon branch alike |

No other branch adds a migration. Lane 5's end has none.

## Checks

Results on this cut (`d1d53779`, before the top-up):

| Check | Result |
|---|---|
| Unit suite | 3,330 of 3,332 on the cut, 1 skipped. The 1 failure was the settings round trip, since fixed: tests/game-spec.test.js 14/14 with the local database. Re-run on the final cut. |
| tsc | 0 errors |
| eslint (changed files, with the style baseline) | the source files are clean; scripts and tests carry the repo-wide `require()` style |
| compare-totals, prod-2026-12-20 | no league's totals move (the main session, on the cut) |
| 0487's dry run (`check-bench-fill.js --backup=…prod-2026-12-20`) | every check holds: 2 take it, 6 keep theirs, 70 untouched, run twice, no totals move against origin/master |
| **Neon rehearsal** (the main session, `e32efa9b`, a fresh branch of production) | migrations applied; benchFill on the same 2; "78 leagues: no league's totals move"; 0483 to 0486 ok; room and card versions pass. The old `rulebooks-flag.js check` step fails: **pre-existing**, since origin/master's check gives byte-identical output on the same restore (33 leagues already play edited rulebooks; BACKLOG 620). |
| check-invite-join (Monday's NE at KC) | 21/21. The first run's one failure was a cold compile. |
| check-moves-run | all passed |
| check-reveal-wait: pace, airing, steps | all passed |
| season-forward rehearse, prod-2026-12-20, `--before=origin/master` | passed |
| golden `--before=origin/master` | 5 seasons pass, every read the same (14,140 reads). Below Deck 11 and 12 made no game: this database has no game for Below Deck ("Make Below Deck a game first"). |
| check-new-notify (local throwaway push keys) | 168 ok, 16 fail: to triage on the final cut (below). The output is in `.session-loop/release1-notify-*.txt`. |
| A code review of the whole change (engine, server writes, UI and double taps) | 8 found and fixed (`00b7dde3`, `d1d53779`); the rest are in BACKLOG 620 |

The review's fixes:
- a co-op game whose life rides on a question the players settle threw on every read;
- Standings' kept draft board spoiled a seat behind ("Dropped Ep 7");
- the new end and finale notices told everyone in Weekly Calls, Bingo and question games "tied for 1st";
- Reddit re-polled forever after a failed read;
- "picks open" came after every kickoff;
- Lock in's second tap took the place of "Locked in" and its Undo;
- a Yes/No chip's second tap took the answer back;
- the bell's join lines.

**The double-tap gate, as read so far.** Every listed flow makes one write from one phone. Each is held either by the button (a busy flag
or an in-flight guard) or by an idempotent server write (a set value, an upsert, a 409 on a repeat):
- Tonight's moves (Lock in, Show the score, Reveal);
- the lineup Save and the picks (Call it, Pick a few, Squares' Take, a draft pick);
- Place it, Sure Thing's Save, Join and the invite page, Start a game;
- a waiver claim, Settings saves, Score it.

Two side effects were fixed: Lock in, and the Yes/No chips. The browser walk that proves it is still to run (below).

### Still to run, once, on the final cut

After the top-up, in this order. The dev server needs .env.local plus throwaway push keys (web-push `generateVAPIDKeys`, passed as
environment variables, never written to .env.local).

1. **The unit suite, tsc and eslint.**
2. **The three fixes, re-walked as a person would:**
   - a holder on a delay passes a pay and sees it at their moment;
   - a reveal on one phone holds on another;
   - a direct link on a new phone keeps a delayed viewer's place.
3. **A holder never sees "You won" before Show.** A holder hides scores and hasn't watched. At a final, nothing may show "You won", a place
   or points before Show:
   - Pick a few's page;
   - Home's sports rows;
   - the Games sheet;
   - the draft's row.
4. **The double-tap walk:** walkthrough.js's touch double taps with `slow()` on each flow above, counting the writes. Each must make one.
5. **check-new-notify's 16:** sort the check lagging the new Settings page from real faults. One looks real: alex got "Bingo: zt_nd_jordan
   got a line" before seeing Episode 6, which C24 holds.
6. **The chips at 390, on screen:**
   - each chip says its game plainly, with no cut word: a show game, a sports matchup game, and a one-episode show game ("X · Episode N");
   - the catalog's fresh picks in the watch along at mid-season match lane 4's frame (B).
7. **check-mini-stages,** whose two bingo lines failed on redesign: run it on the cut, and on origin/master if it fails.
8. **The long checks, once each:**
   - golden `--before=origin/master`;
   - blind;
   - season-forward rehearse `--from=<prod-2026-12-20> --before=origin/master`.
9. **`next build`,** with the dev server stopped.

## What the user does

1. **The Neon rehearsal: done once (passed).** Run it again only if the top-up adds a migration, which no branch does today. To run it, in
   PowerShell in `C:\Users\conor\rfl-release`, with a fresh Neon branch of production's connection string from the Neon console (Branches ›
   the new branch › Connect, the direct string):
   ```
   $env:REHEARSE_DATABASE_URL = "<the branch's connection string>"
   node scripts/rehearse-migrations.js
   Remove-Item Env:REHEARSE_DATABASE_URL
   ```
   Then delete the branch. Expect every line to pass except the old `rulebooks-flag.js check` step's FAILs (pre-existing).
2. **BACKLOG 544: your OK, or leave it.** New sports games show picks as they're made. The question is production's sports pick games
   already running:
   - **switch them now:** a one-off data change, so their picks show as made too;
   - **leave them:** they stay sealed until each game's start, and end on their own within their week.

   **Recommendation: leave them** (no data change, and they're gone in a week).
3. **A last look at 390:**
   - Game settings' "Who scores each week" (no bench switch);
   - Tonight's strip with Lock in;
   - a sports game at its final as a holder;
   - the watch along's game chips;
   - the bell's join line;
   - Standings' kept draft board;
   - an invite link's Join, signed out and signed in.
4. **The go-ahead,** once the checks above pass on the final cut. Not on a Wednesday, nor right before the couch's evening.

## Rollback

`bash scripts/server/rollback.sh` goes back to the release before (docs/DEPLOY.md). It leaves migrations as they are, and each of 0483 to
0487 is safe for the code before it:
- the new columns go unread;
- the looser check only admits notes;
- production's engine already reads `benchFill`, so the two games play the same either way.

To take always-full back out of those two games, a one-line data change removes `settings.benchFill` where 0487 set it. Ask first: it's
production data.
