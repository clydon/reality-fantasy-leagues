# Release 1.1: sports after the NBA live test

The cut is `release-prep`: release 1 as released (0bc55ed6, live since 2026-12-21 3:02 AM ET, with HOSTING ceee1f2b), with
`redesign-sports` from 1faa8663 to d465f850 (lane 6's parts 35 to 41) merged in by the main session as 5baad853, then release prep's
commits on top (below). The release itself is the main session's `bash scripts/server/release.sh` (docs/DEPLOY.md), on the user's word.
Never on a Wednesday, nor right before the couch's evening. There's no rush for the part games' sake: a final kept before 1.1 heals at
its next read again after it, inside 30 days (see the backfill question).

## What changes for people

What plays differently comes first.

- **A question on part of a game settles at the final and stays settled.** "Who wins the 1st half?", the 4th quarter, the next drive:
  on production today every one of them goes back to waiting once its game is final, and never pays (no part game's final ever kept
  its plays). From 1.1 a part game's final keeps them (d465f850), and a final kept without them (production's, or one whose plays
  ESPN didn't give the first time) gets them at its next read again (a28f838f). See the backfill question.
- **A call that came true before the final is told:** "Your call came true: Jets won the 1st half" when a half is won, or an Over
  passes its line. It goes only to who made the call and sees the score. Someone behind on their own clock gets it in the bell when
  their clock reaches that play, never as a push. Nothing is told for a call that went wrong.
- **Squares answers every tap after the lock:** a square nobody took says "Nobody's square · locked at tip-off", never a dead tap.
- **Pick a few starts from a game's own Start a game** (This game), and every kind of game can be set up on a team's games.
- **A game's week is the league's calendar's, everywhere:** a game's name, its results' week and a week's projections say the same
  week (a Prop sheet said "Week 3" beside the Call it's "Week 12").

Everything else is words and screens:
- **Each sport's own start word:** tip-off, puck drop, the first pitch, kickoff, from one source, with a test that fails on a typed
  "kickoff" anywhere else.
- **Stats as each sport writes them:** batting average ".300", field goals "40.9%".
- **The Players tab by surname and number** ("Doncic #77").
- **Pick a few says each pick's stat so far,** live and at the final ("Kelce #87 · 87 yds · 1st").
- **A Call it live says how your pick stands:** "You're losing · Eagles up 4".
- **Finals say who won:** "Jordan won" on the recap's card; Squares "You won the half · 1 point" and "the final score" for the last
  pay; a half that ends level "No winner · it doesn't count"; a matchup's row never says "to go" under FINAL.
- **A Prop sheet's calls on the watch along** ("2 of 3 right · 1 waiting"), its place counting every call.
- **Categories:** the reveal says "You lost to the middle · Took 2 of 9" over the week's strip; the watch along's chip and door say
  the place and your record in categories, never a points table.
- **A sport's reveal names the week:** "Show Week 4's results?", "Add your GIF for Week 4", no "Nobody went home" beat.
- **A shared place said once:** "Tied 1st with Alex".
- **A one-game draft's plate stays on its game** ("IND @ LAC"), never the season's next.

## The backfill question (the user's)

**Where it stands.** Production's 12-20 backup has 3 part games, all made on 12-01 on one game: Panthers at Buccaneers, Week 12 (the
next drive, the rest of the game from the next drive, and the 4th quarter). The backups don't carry the sports tables, so whether
their final was kept without plays can't be counted from a restore; the sports lane's dry run needs a Neon branch. By the code, it
was: no part game's final kept its plays before d465f850.

**With 1.1 they should heal by themselves.** The daily listings job (once an Eastern day) reads a final of the last 30 days again
25 hours after it was kept, and again when the next game of a season that links it is within 30 hours (finals.ts RECHECK_MS,
BEFORE_NEXT_MS). From a28f838f that read keeps the plays a part needs when none are kept. So Panthers at Buccaneers' 3 games should
settle at the first daily run within 30 hours of the next NFL game after 1.1 is live, as long as their final is under 30 days old
then (it was kept about Dec 1, so until about Dec 30). check-part-settle.js proves the heal on a world (its "stuck" and "recheck"
steps). Without a28f838f, "finals inside the 25-hour window heal on their next read" didn't hold: a read again that found the same box
score kept nothing, so every final kept before 1.1 would have needed the backfill.

**So no backfill is needed** if 1.1 is live this week. The sports lane's `scripts/backfill-part-plays.js` (redesign-sports 5567bb65,
not in this cut) heals them at once, or after the 30 days: a dry run on a Neon branch of production, then `--apply` there, then
production only on your word. **Recommendation: no backfill.** The day after the next NFL game, look at one of the three games'
results; if they still say waiting, run the backfill.

## Migrations

None. No file in db/migrations is new since release 1 (0487 is still the last), so the Neon rehearsal doesn't run again.

## Checks

On `release-prep`. eslint, scoring-shapes, compare-totals and the double-tap gate ran on the cut (5baad853); the rest after a28f838f, the
one commit with server code (finals.ts, which none of the first four reads), and the suite again on 311ebf85 (check scripts only). Each
ran once. What the checks noticed and left is BACKLOG 623.

| Check | Result |
|---|---|
| Unit suite | 3,381 tests on 311ebf85: 3,379 pass, 0 fail, 2 skipped (on the cut, before release prep's three cases: 3,376 of 3,378) |
| tsc | 0 errors (on the cut, and again after a28f838f) |
| eslint, src and the changed scripts and tests, with the style and busy ratchets | no ratchet rule fires; two errors in src, both from before 1.1 (use-sheet-swipe.ts, format-timeline.js: unchanged since 2026-11-15); the scripts and tests carry the repo's `require()` style |
| scoring-shapes `--diff --ref=0bc55ed6` | every read the same: no show read moved, and no sports part-question read either (part 41's change is in the server's finals, which the shapes don't read). Nothing re-recorded |
| compare-totals, prod-2026-12-20, against origin/master | no league's totals move (78 leagues): no show league, and no sports league (the engine is unchanged; part questions settle in the server's reads) |
| check-double-taps (all flows) | ALL PASS: 17 flows, 34 checks, each one write and its effect once |
| check-part-settle (new) | ALL PASS on a28f838f: a 1st half settles at the half, stays settled at the final (plays kept), settles from the kept plays alone, goes back to waiting without them (production's state), and heals at the read again. Before a28f838f the last two FAILED |
| check-holder-moment (the NBA test's IND at LAC, with the job and `--reach`) | ALL PASS (42), after the world was taught to make its games on a final already kept (311ebf85: with it kept, it made no Call it or over/under, and ran 37 checks) |
| place-direct-url | PASS twice: a paused own clock resumed "Q4 0:20 Paused", a running one "7 h 32 min behind", each saving only its own clock (311ebf85: a paused place used to read as a FAIL) |
| check-invite-join (tonight's NE at KC) | 21/21 |
| check-busy-buttons | ALL PASS (26) |
| check-moves-run | all passed (34) |
| check-reveal-wait: pace, airing, steps | all passed (15 each) |
| golden `--before=origin/master` | 5 seasons pass, every read the same (14,140 reads), as release 1's. Below Deck 11 and 12 made no game: this database has no Below Deck game ("Make Below Deck a game first") |
| blind | as release 1's: the-challenge 41, 125 games, all played through; it stops at the-challenge 40, not loaded in this database (loading needs the bot, blank here) |
| `next build` (the dev server stopped) | compiled, 173 of 173 pages |
| check-new-notify (throwaway push keys in the dev server's environment only; no push subscription in the database) | 185/185, all passed, nothing to triage |
| check-sports-tape (the sports long check: the lane ran none for parts 35 to 40, and none is named for 41) | ALL PASS (22): the taped NFL week's game days through the daily job's sports part, 15 finals kept, 1,409 stats agreeing with the tape. Its finals are read on today's clock, so their reads again aren't due: that branch (a28f838f's) is check-part-settle's and the unit cases' |
| sports-push-check `--calls` (Eagles at Jets in the 3rd, Jets 10–7 at the half) | everyone holding scores: nobody told; riley on Straight away: "Your call came true: Jets won the 1st half · Eagles at Jets · 10 to 7"; riley on his own clock in the 1st quarter: no push, the bell's line held until his clock reaches the half's end |

### Release prep's commits on the cut

- **a28f838f:** a part game's final kept without its plays heals at its read again (finals.ts), with three unit cases
  (tests/sports-finals-plays.test.js) and the new real-route check (scripts/dev-test/check-part-settle.js). The sports worlds'
  teardown deletes their kept plays too (check-sports-couch.js: the same two lines as redesign-sports' 5567bb65, so its merge is
  clean). Without that, one world's kept Bills at Chiefs final closed the next world's 1st half at once.
- **311ebf85:** two checks fixed: real-game-world.js makes its games on a final already kept; place-direct-url.js judges a paused
  place and can set a running one.

## Rollback

`bash scripts/server/rollback.sh` goes back to release 1 (0bc55ed6; docs/DEPLOY.md). 1.1 has no migration, so nothing is undone. What
1.1 writes that release 1 then reads:
- **kept plays** (sports_plays) for part games: release 1 reads them the same way, so a part settled under 1.1 stays settled;
- **the bell's "Your call came true" lines,** each kept with its own-clock hold (`safe.until`), which release 1's bell already honours.

Nothing else is written differently.
