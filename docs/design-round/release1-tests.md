# Release 1's unit tests (2026-12-20)

Release prep, step 1, on `release-prep` (made from `redesign` at f651d90e). The full suite, `node --test "tests/*.test.js"`, with no
`.env.local` (as the main session's comparison ran it, so the local-database tests skip on every line below):

| Tree | Tests | Pass | Fail | Skipped |
| --- | --- | --- | --- | --- |
| origin/master (the main session's run) | 3,161 | 3,152 | 0 | 9 |
| release-prep before (f651d90e, the same 21 as 3b4a0a55) | 3,269 | 3,239 | 21 | 9 |
| release-prep after (af762b0c) | 3,283 | 3,274 | **0** | 9 |
| release-prep merged with redesign-sports (not made: below) | 3,288 | 3,278 | 1 | 9 |

The 14 more tests after: the three whole files' 13 now run (they failed to load, counted as 3), and one new case.

Every one of the 21 was new on the redesign branches; none is a regression in the product. Two of the lanes' moves were deliberate but
landed without their records (the scoring shapes, a bench replay), one import left three test files unable to load, and one check
took a page's word for a league type.

## Each failing test

| Test | Verdict | The commit that changed it | What was done |
| --- | --- | --- | --- |
| matchups-playoffs, matchups-placed, matchups-odd, matchups-bye, matchups-outlast, teams-matchups, pool-matchups, pool-teams-matchups, dq-matchups, x-outlast-matchups, b-lineup-matchups, t-lineup-matchups: "every read as before the sequence" | Intended | b8635515, lane 2 part 1: head to head's schedule (`MatchupLogic.view`'s `schedule`) | 216 reads move, all `week.views[].schedule` (null before); nothing else in them. Record rewritten, its header names it. It had no unit case: tests/matchups.test.js "your schedule" proves it by hand. ebea5e7b |
| pool-second, pool-second-counts, pool-total: "every read as before the sequence" | Intended | 702bf05a, lane 4 part 2: a pool's streak counts nights (`Seq.poolNight`, the main session's call; decisions.md "Lane 4, part 2" item 7) | 38 reads move: the run and best run (`currentStreak`, `longestStreak`, the week's rows' `streak`) one less from a night with two right picks. Record rewritten, header names it. ebea5e7b |
| "a pool's second pick: … (exact replay)" (gameplay-bench-runtime) | Intended | 702bf05a, the same streak by nights | Bo's two right picks are one night. A streak pool's table total is the best run, so it moves too: `[1, 1]` after night 1 with counts, `[2, 2]` after night 2 either way. 702bf05a had updated pool-parts' twin, not this one. af762b0c |
| "a pool that never repeats: … (exact replay)" (gameplay-bench-runtime) | Intended | 721b2648, lane 4 part 1: a night's row carries the lives left after it (`RowPick.lives`) | The skipped night `lives: 2`, the missed one `lives: 1`. af762b0c |
| "nothing in scoring reads a league type or compares one by name" (pieces.test.js) | Intended (the check's false positive) | 6e5f271b, lane 1 part 1: modules.ts `leadOf`, `page.main === "stages"` | The page's main block (game-page/compile.ts: "stages" exactly when the spec has stages), the one main block named like a league type. The check already set aside a spec's own part (`.by === …`); it now sets aside `.main` the same way. modules.ts unchanged. 1509e8c1 |
| tests/episode-research-apply.test.js, tests/match-season.test.js, tests/night-order.test.js (whole files) | Neither: a test harness gap | 4def03dc, lane 2 part 3: push-events.ts imports hub-standing.ts (`leadOfState`, the finale's push), which reads answer-points.ts and `@db/format-timeline.js` | season-decisions.ts imports push-events, so loading it through jiti with only `@` failed. The three tests name `@db` as the others do, and so do scripts/dev-test/check-bet-settle.js and check-decision-units.js (the same break, not in the suite). Not a product break: Next resolves `@db` from tsconfig. season-decisions.ts is the only server module newly needing it. b045c94d |

## What the pass checked besides

- **Every read but the two:** all 2,808 scoring-shape reads equal origin/master's engine with the schedule and the streak fields set
  aside (no total, place, points, series or row moves).
- **No league's totals move** (scripts/dev-test/compare-totals.js on backups/prod-2026-12-20, 78 leagues, against origin/master):
  on release-prep, and on the tree the merge with redesign-sports would make.
- **The fixture's own tool:** `scoring-shapes.js --diff/--print/--write --ref=<ref>` exported only the ref's src/lib/game, but
  game-view.ts reads a sport's categories and squares views from src/lib/sports since lane 6 part 12 (04d4324e), so every ref after
  it failed to load. It now exports src/lib/sports too where the ref has it (ebea5e7b).
- **tsc:** clean but for 35 errors of one kind, Next's generated route types (`PageProps`, `LayoutProps`, `RouteContext`), which only
  exist after `next dev`, `build` or `typegen` has written `.next/types`. This folder runs none of them.
- **Not run:** golden.js, blind.js and the rehearsal. This pass changed no engine code (tests, the fixture's tool and two dev checks).
- **Not judged here:** game-spec's "every league in the local database round-trips through its spec" skips without `.env.local` (as
  on master). The lanes saw it fail against their own databases before and after their changes (decisions.md "Lane 4, part 2").

## The merge with redesign-sports: not made

The session loop refuses `git merge`, so the merge waits for the main session. What it brings, worked out without making it
(`git merge-tree`, its tree exported to a scratch folder with node_modules linked, the suite and compare-totals run there; the same
export of release-prep gives release-prep's exact numbers):

- **Two conflicts, both one hunk of UI, keep both sides:** src/new/show/game-week.tsx (the bench's number: redesign's `text-num-row`
  with sports' best ball `!best`, "that didn't count" label and blank zero) and src/new/sports/results.tsx (redesign's `text-detail`
  with sports' "hidden" for "held"). state-logic.js and game-view.ts merge by themselves.
- **One failing test, the sports lane's:** tests/gameplay-bench-sports.test.js "sports keep independent progress and reject unknown
  decision adapters" fails on redesign-sports itself since 581af5db (rule 2; it passes at its parent). Intended: a friend two behind
  reads Episode 4's lineup as `locked: true`, `sportLock: "kickoff"` (the view is right), but the test still writes it. It can't be
  changed here first: without rule 2 the write is accepted. The patch, proven on the merged tree (9 of 9 pass), replaces the write
  with: assert `g.lineup.locked` is true and `assert.throws(() => B.command(s, { type: 'lineup', … }), /lineups are locked/)`, then
  the reveal moves only that viewer as before.
- **The scoring shapes' record holds** on the merged tree (rule 2 moves no recorded read), and no league's totals move.

## For the lanes

1. **A step that moves a recorded read updates the record in the same commit:** `node tests/fixtures/scoring-shapes.js --diff
   --ref=<the commit's parent>`, read every line, `--write`, and a sentence in the file's header naming the reads and why. Lanes 2
   and 4 moved reads on purpose without it, and the suite went red for every lane after.
2. **An engine change finds every test of its piece:** the bench's replays (tests/gameplay-bench-runtime.test.js,
   gameplay-bench-sports.test.js) restate pool-parts' and the sports rules' cases. 702bf05a and 581af5db each updated one and missed
   the bench's.
3. **"Pre-existing" means failing on origin/master,** not on a redesign commit. All 21 here were new on the redesign branches.
4. **A test or script that loads a server module through jiti names `@db`** (and `next/server` where it runs one): a new import in
   one server module can pull db/ into another that never needed it.
5. **pieces.test.js:** nothing under src/lib or src/app/api compares a league type id by name. A spec's own part (`.by`) and a
   page's main block (`.main`) are the pieces' own words and are set aside.

## Open for the user

- **A night with one right and one wrong pick counts toward the best run.** Right picks go first, then the wrong one ends the run.
  In the second-pick replay Ann's first night is right and on her second her first pick goes home and her second stays: her best
  run reads 2, though the second night ended it (in a game with lives, it cost her one). That was so per pick before 702bf05a; by
  nights it reads oddly, and a streak pool ranks by the best run. Keep it, or count a night toward the run only when every counted
  pick on it was right? No production league moves either way today.
