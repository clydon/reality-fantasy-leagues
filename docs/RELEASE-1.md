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
- **The two live tests' fixes,** including every invite link's Join, which threw on the redesign, and all three blockers: a direct
  link on a new phone keeps a delayed viewer's place; reveals and places are kept with your account, so a reveal on one phone holds on
  another; and someone behind live on their own clock sees every game (Squares and its pays, Call it, the over/under, Pick a few, the
  draft, the week's Pick'em) and the bell at their own moment.
- **Two spoiler holes closed on the final cut** (both on production today): a game of last week's that ran past midnight showed its
  final on the league's Games tab to someone behind on their own clock; and on a league held by the day (the NBA), a week's Pick'em
  was marked watched as soon as its first day was over, a game still on that night included.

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

No other branch adds a migration. Lane 5's end and the three top-ups (to 49a9026d) add none, so the Neon rehearsal at e32efa9b stands.

## Checks

Results on the final cut: `release-prep` at 49a9026d (the three top-ups to redesign 104826e0, redesign-sports 1faa8663, live-test-nba
7bcc2bf8) plus release prep's commits to the head named in the handoff. Every check ran once on it.

| Check | Result |
|---|---|
| Unit suite | 3,354 tests: 0 fail, 2 skipped (the two database-wide files re-run alone after blind came down: 15/15; beside blind they read its half-made league) |
| tsc · eslint (changed files, with the style baseline) | 0 · the source is clean but for warnings; scripts and tests carry the repo-wide `require()` style. The two react-hooks/purity errors fixed (77717664) |
| compare-totals, prod-2026-12-20, against origin/master | no league's totals move (78 leagues) |
| Neon rehearsal (`e32efa9b`) | stands: the top-ups add no migration |
| check-busy-buttons | ALL PASS |
| check-moves-run | all passed |
| check-reveal-wait: pace, airing, steps | all passed |
| check-mini-stages | ALL PASS, both bingo lines included (nothing to bisect) |
| check-invite-join (tonight's NE at KC) | 21/21 |
| **The double-tap gate** (check-double-taps.js, new) | ALL PASS: every flow below one write, its effect once |
| Fix 1: place-direct-url.js | PASS: a fresh phone resumed "2 h 23 min behind", saving only its own clock |
| Fix 2: a reveal held across phones | 861bc11d (reveals and places on the account); place-direct-url's fresh phone read the account's place |
| Fix 3, walked at 390 (the NBA test's IND at LAC, sam at Q3 on her clock) | the watch along at her moment: 105–98, Call it "LAC down 7", Pick'em 2nd, Squares "Yours", nothing of the final |
| **A holder at a final** (check-holder-moment.js, new) | ALL PASS (42) after two fixes (b0712294); no page marks the game shown: the possible casey leak doesn't reproduce |
| check-new-notify (throwaway push keys) | 185/185 after the triage (b71f825d) |
| The chips at 390 | each game's whole name ("WHO GOES HOME?", "COUCH CUP"), after 9f637a50; the catalog's fresh-picks watch along at mid stays B (lane 4's), not re-shot here |
| golden `--before=origin/master` | 5 seasons pass, every read the same (14,140 reads). Below Deck 11 and 12 made no game: this database has no Below Deck game ("Make Below Deck a game first") |
| blind | the-challenge 41: 125 games, all played through; it stopped at the-challenge 40, not loaded in this database (loading needs the bot, blank here) |
| season-forward rehearse, prod-2026-12-20, `--before=origin/master` | passes, every invariant holds, flag off and on; but 0 reads compared: Survivor 51 is past its finale on the 12-20 backup, so nothing plays forward |
| `next build` | compiled, 173 of 173 pages |

The final cut's fixes:
- **Two spoiler holes** (both on production too): a game that ran past midnight into the next week showed its final on the league's
  Games tab to a holder behind on their clock (the hold read only the week's list: hide.ts finishedMoment); and held.ts ageMarks marked a
  whole week's Pick'em watched on a league held by the day once its first day aged, a game still on that night included.
- **The chips** said "WHO", "CALL", "MORE" for a one-episode or one-matchup game: its whole name now.
- **Your settings' install row** read the phone in its render: a hydration mismatch on every iPhone.
- The two react-hooks/purity errors (Date.now in render).
- check-new-notify brought to the page: lane 1's results words, the couch moment's types, the toast's half-second Undo guard, the
  install plate's words; the Bingo line rightly reaches alex, who'd seen Episode 6.
- What the checks noticed and left is BACKLOG 621.

The review's fixes (before the top-ups, `00b7dde3`, `d1d53779`, all kept through the merges): a co-op game on a question the players
settle threw on every read; Standings' kept draft board spoiled a seat behind; "tied for 1st" to everyone in Weekly Calls, Bingo and
question games; Reddit re-polled forever after a failed read; "picks open" after every kickoff; Lock in's and a Yes/No chip's second
tap; the bell's join lines by first name.

### The double-tap flows

Tonight's moves (Lock in, Show the score, Reveal); the lineup Save and the picks (Call it, Pick a few, Squares' Take, a draft pick);
Place it, Sure Thing's Save, Join and the invite page, Start a game; a waiver claim, Settings saves, Score it. Five of them are held by a
disabled button rather than the busy look (BACKLOG 616, 621).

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
