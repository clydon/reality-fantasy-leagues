# E3 playthroughs: the guide

How to play a game through a whole taped season in the real app, check every screen against the engine, look again at any moment
without replaying, open any moment for a person or Claude to walk, and hand the frames to the AI reviewers. Read this instead of the
scripts; their header comments carry the same flags in more detail. The why and the history are in
[PLAN-e2e-games.md](PLAN-e2e-games.md) (E3, "Faster runs at the same confidence"); what's open is BACKLOG 459 to 463.

## The rule that saves the most time: confirm with a look, never a replay

**A fix is confirmed by `look --mark=<checkpoint>` from the moment it shows at, in minutes, never by playing a season again** (the
user, 2026-12-11, after round e3o spent hours replaying whole seasons to confirm screen and server fixes: "we need to make sure that
never happens again ... that was a huge time waste"). Run `plan` after a change: it names the looks. An engine change plays on with
`run --from=<checkpoint>`. The whole six-way replay runs **once**, as the step's final gate, before the story. The driver enforces it:
`run --again` on a run that has checkpoints refuses unless `--gate` (that final gate) or `--remake` (the making or the draft changed).
A new case (a new `--waivers=` or base) is the only full season you play before its first look: play it once, then look.

**No server, no build and little memory: a page from the source.** `node scripts/dev-test/page-here.js --db=<database> --port=<port>` puts up a
checkout's own pages in under a minute (esbuild for the browser, the app's own routes run in the same process, about 400 MB), so a change is seen a minute
after it's made; `--root=<another checkout>` draws what it was before. It works where `node_modules` is a link to another folder's, where Next mustn't run.
Which pages: `ROUTES` in it, a line each. **What it can't show:** the server's own first paint (what stands before the page's script runs), the installed
app's service worker and no signal, what a phone keeps between visits, what the edge caches, how long anything takes, or how big a page is. Those, and the
last look before a release, are on a package.

## A playthrough design round

The whole process for one game has a name (the user, 2026-12-11): a **playthrough design round**. In order:

1. **The playthrough**: the game played through a taped season by the driver (below), six ways (own pace and strict; the couch, solo,
   with a computer player), until every check passes or what fails is a listed finding. Working comes first.
2. **The review**: the three AI reviewers on the look frames ("The review round" below), the first view and the whole page of every
   surface the game touches, the ledger for its currency.
3. **The design round**: Intent, then Perception-First Design, then Impeccable, one check and one batch of fixes
   ([DESIGN-PROCESS.md](DESIGN-PROCESS.md)), built and confirmed by looks.
4. **The story** at 390, before and after from real renders, published as an Artifact; then a pause for the user's review.

It is not the **Human walkthrough design session** ([HUMAN-WALKTHROUGH-DESIGN.md](HUMAN-WALKTHROUGH-DESIGN.md): one flow walked as a person,
mis-taps and Back included). When the user asks for a "design session", a "walkthrough" or a "design round" without naming which, ask
whether a playthrough design round is what they mean, or something else, before starting.

## The idea

Four test friends play one game through a real recorded season (Survivor 50's tape), each with their own habit: the **Tinkerer**
watches live and makes every move in the browser at 390, the **Fan** is two episodes behind, the **Drive-by** binges (nothing until
mid-season, then everything), the **Forgetter** misses one week (Ep 4). After every episode the script checks each friend's screens
against the engine (points, order, what's due and when it locks, nothing past what they've watched) and saves the game's rows as a
**checkpoint**. Any checkpoint can be loaded again in about a second, with every date moved to now, so a screen fix is confirmed by
**looking** at a saved moment (a minute or two) instead of replaying a season (about six minutes; an hour before checkpoints). A
**planner** reads your diff and says which looks or replays it needs. The frames go to **three AI reviewers**, whose findings feed a
design round.

## Before you start

| Need | How |
|---|---|
| The app's code to test | The checkout you're in. A lane (`node scripts/lane.js setup`) has its own worktree, database copy, port and npm install. |
| A server to run against | `node scripts/dev-test/e2e-serve.js start --port=3103`: a production build of this checkout (built only when the code changed, about 25 to 70 s), AI keys blank, its own `.next-prod`. A dev server works too (`--base-url=http://localhost:<port>`), slower under load. Never build beside the user's own dev server (memory dev-server-running). |
| The test people and couches | `node scripts/dev-test/e2e-create.js up` once per database (`--shards=5` adds people sets 2 to 5). |
| The taped season | Survivor 50's tape loaded (`node scripts/dev-test/tapes.js status`). |
| The database | `.env.local`'s (`AUTH_DATABASE_URL`); `--db=` overrides. Local only: every script refuses anything else. |

Rules: zt rows only (the run's show is `zt-e2e-play-<run>`); never real accounts or leagues; no paid AI (results come from the tape);
don't play or look at runs another session is using (another session's lives-* runs, for one: give yours another name with `--name`).
Postgres runs in Docker (`survivor-draft-pg`): if every script fails with ECONNREFUSED, `docker start survivor-draft-pg`.

## Runs

A run is one game played one way. Its name is `<base>-<case>-<pace>` (`fantasy-couch-own`), or `--name=<run>` with its own people
(`--seats=k`), so it never shares a folder, rows or a Tonight with another run.

| Choice | Values |
|---|---|
| `--base` | `fantasy` (the Fantasy league: blind draft, a weekly lineup, somebody new for whoever's out), `lives` (Last one standing: a pick a week, 2 lives, a buyback) or `outlast` (Outlast: a snake draft of 3 in the draft room, no weekly move, a team that only loses people; the finale call "Who wins?" opening once you've seen the episode before the finale; every seat's finale reveal checked: BACKLOG 464) or `bank` (a betting pool: a bank of 500, three even-money bets a week and an optional ticket; the Tinkerer stakes in the browser, the Fan goes all in from Ep 5, the Drive-by never bets; every bank graded by the engine: BACKLOG 466) or `nfl` (the NFL lineup on the sports tape: "Sports" below) |
| `--case` | `couch` (the four friends), `solo` (a couch of one), `bots` (the four and a computer player) |
| `--pace` | `own` (each plays an episode when they watch it) or `strict` (everything locks at airtime) |
| `--asked` | what the friends who never pick somebody new are told, read each week on the Games tab and the game's page |
| `--waivers=merge` | nobody replaced till the merge, then everybody fills their team up, with one swap (run name ends `-merge`) |
| `--waivers=always` | whoever goes home is replaced, with a swap every three episodes, for a base that replaces nobody: Outlast, where teams are one of a kind (run name ends `-always`) |

**Checkpoints and marks.** Every run keeps these in `<run>/checkpoints/`: `made`, `drafted`, `ep<n>-moves` (the moves made, before
Ep n airs), `ep<n>` (its results in, everyone watched as their habit) and `last`. Names you can use instead:

| Name | Is | The moment |
|---|---|---|
| `first` | `ep1-moves` | the first move, before Ep 1 airs |
| `mid` | `ep7` | mid-season (13 episodes) |
| `eve` | `ep12` | the finale's eve |
| `end` | `ep13` | the end (the friends behind catch up during the look) |
| `forgot` | `ep4` | the Forgetter inside the week it forgot |
| `binging` | `ep6` | the Drive-by with every episode before mid-season unwatched |

**Where things land** (all under `.ui-atlas/e2e/play/`): `<run>/run.json` (every check, look, push and checkpoint), `<run>/mark-<mark>/`
(a pass's frames), `<run>/look-<checkpoint>/` (a look's frames, `extras.json` for what `--open` opened), `<run>/moves/`, `0-made/`,
`0-draft/`, `watch/`, `results.md` (every run's checks), `plan.md` and `plan.json` (the planner's). Frames are `<arch>-<n>-<screen>.jpg`
(`behind-3-tonight.jpg`), `-full` for the whole page, `-x-<key>` for an opened screen, `-f-<key>` for a flow.

## The commands

All `node scripts/dev-test/e2e-play.js <command> --base=… --case=… --pace=… [--name=…] --base-url=…`.

| Command | Does | Time |
|---|---|---|
| `run` | plays the season, or resumes it from `run.json`; `--again` from scratch; `--from=<checkpoint>` restores there and plays on; `--through=N`, `--stop=made\|drafted`; `--hands-off=<arch>` leaves that friend's moves to a person | a whole season about 6 min |
| `look --mark=<checkpoint>` | restores that moment, reads every friend's screens and checks again, prints each check that changed against the run's own pass (`NOW PASSES`, `NOW FAILS`), puts the run back | 20 s to 90 s |
| `look … --seat=<arch>` | one friend only (adds to the moment's record) | about 20 s |
| `look … --watch` | on an `ep<n>-moves` checkpoint: puts the episode on air and shoots the watch along (Start sheet, then the live view) | +20 s |
| `look … --open[=all\|live,behind]` | also opens the screens a moment doesn't (EXTRAS) and plays the flows (FLOWS), for those friends (the Tinkerer by default) | +1 to 2 min a friend |
| `look … --stay` | leaves the rows at that moment (prefer `explore`) | |
| `look … --max-min=N` | stops a look that never ends and puts the rows back (10 by default, 25 with `--open`) | |
| `explore --mark=<checkpoint>` | loads a moment and leaves it; prints each friend's sign-in (`/signin`, the test password), the couch id and the pages, so a person or Claude can walk any screen as anyone. Moves there are real writes on the copy; explore again to start over | about 1 s |
| `explore --done` | puts the run back; `run` and `look` refuse until then | |
| `plan` | reads git's diff since the runs' checkpoints (or `--since=<ref>`, `--files=a,b`) and writes the steps it needs to `plan.md`, with what it didn't run and why. `--go [--jobs=2]` runs them; `--gate` adds the six-way replay; `--all-cases` includes solo and bots | seconds |
| `checkpoints` | lists a run's checkpoints | |
| `checkpoint --name=<n>` | saves the run's rows as they stand now | |
| `report` | every run's checks as a table (`results.md`) | |
| `keep --as=<name>` | copies a pass's folders to `.ui-atlas/e2e/play-<name>/` before a replay overwrites them | |
| `overlaps` | words over words on each friend's game page and Tonight, as the run's rows stand | |
| `down [--run=<run>]` | deletes a run's season copy and game | |

The other tools:

| Tool | Does |
|---|---|
| `e2e-serve.js start\|build\|status\|stop [--port=3103]` | the production build to run against; `e2e-play.js` refuses a build older than the code (the fingerprint is the files on disk, so a commit alone never makes it stale) |
| `ui-review.js pack --from=play --looks --run=<round> [--only=<prefix>]` | packs the latest looks (else the pass) into three groups for the reviewers: `marks-first-mid` (first, forgot, binging, mid), `marks-eve-end`, `moves` (making, draft, weekly moves, watch along) |
| `ui-review.js report --run=<round>` | merges the reviewers' verdicts into `.ui-atlas/review/<round>/review.md`, with what each said the pack didn't carry |
| `run-checkpoint.js capture\|restore\|sizes` | a checkpoint of any zt world by hand (a bench case, a story's world) |
| `e2e-impact.js [--since] [--files]` | what each changed file reaches (the planner's input) |
| `e2e-markers.js [--missing]` | every page marker the drivers read and where the app sets it |

## Recipes by kind of work

**A quick test (one screen, one moment).** `look --mark=mid --seat=behind` on the run that shows it. Read the `NOW PASSES/NOW FAILS`
lines and the frames in `look-ep7/`.

**A screen fix or small redesign.** Commit or leave uncommitted, then `plan`: it picks the looks (the marks the changed screens show
at, `--open` when they reach Rules, the hub, the bell or Scores). `plan --go --jobs=2` runs them. Look at the frames.

**A big redesign.** `plan` says "big redesign": every mark and friend, `--open=all`, the watch along at Ep 1, mid, eve and the finale,
`forgot` and `binging` on the couch runs, then `ui-review.js pack --looks`. Run the three reviewers (below), then the design round
(docs/DESIGN-PROCESS.md) and its story.

**An engine or rules change.** `plan` replays the bases the changed blocks play, from `drafted` (or `made` when the draft changed):
`run --from=drafted`. When a rule changes what a screen should say, change the driver's expectation in `engineFor` (it restates the
rule from the engine, never from the app's code) in the same change.

**A new base or game.** `plan --base=<new>` says run the dry run first: `run --base=<new> --case=couch --pace=own --through=3`, read
its checks by eye (the driver's expectations for a new game are often wrong the first time), then the first six-way pass.

**The final gate before a story.** `plan --gate` (or each of the six `run … --again`): every check passes, or
what fails is a listed finding.

**A second run of a base beside someone else's.** `e2e-create.js up --shards=5`, then `run --base=lives --case=couch --pace=own
--name=pool-couch-own --seats=5`.

**Explore a moment (by hand or with Claude).** `explore --mark=eve` prints, for example:

```
fantasy-couch-own loaded at ep12 (Ep 12); the app at http://localhost:3103, its clock now (times moved by the restore).
Sign in at http://localhost:3103/signin as one of these (test accounts on this machine's database only), then pick the couch if asked:
  Tinkerer       zt_e2e_maker               zt-pass-12345   watched through Ep 12 · live
  Fan            zt_e2e_two                 zt-pass-12345   watched through Ep 10 · behind
  …
The couch: localStorage gys.couch = <couch id> (set it before the first page, as the driver does)
Pages: /home · /show/<season>/tonight · /show/<season>/game/<league> · /show/<season>/games
```

Claude walks it with the Playwright browser tools (sign in at `/signin`, set `gys.couch` in localStorage, open the pages), or with a
short script on `scripts/dev-test/browser.js` (`open({ user, pass, width: 390, height: 844, keep: true })`). `explore --done` after.

## Sports: the tape and the NFL lineup (`--base=nfl`)

A sport plays on its own **sports tape**: a whole season that's over, recorded once from ESPN, replayed as ESPN to the run's app server
on the run's clock (scripts/dev-test/sports-tape.js; the coverage map's rows 25 to 27). Nothing asks the real ESPN during a run.

| Need | How |
|---|---|
| The tape | `node scripts/dev-test/espn-snapshot.js record --season=2025` then `record --season=2025 --summaries` (about 330 and 285 calls to ESPN, **once**; the 2025 NFL season is on this machine already). It lands in `~/rfl-tapes/sports/` (outside every worktree, shared by lanes, real names never in git): the calendar, 285 games with box scores, each game's summary as the app reads it (drives and plays, scoring plays, injuries), 1,867 players with that season's positions and faces. |
| The stand-in | `node scripts/dev-test/sports-tape.js start` (port 3139; `status` lists each run's league and its tape moment; `weeks` lists the tape's weeks and game days). The driver starts it when nothing answers. |
| The app server | `node scripts/dev-test/e2e-serve.js start --port=3131 --tape=3139`: every sports read goes to the tape (`SPORTS_TAPE_URL`, loopback only, never on Vercel). The driver refuses a server that doesn't read the tape. |
| The tape's own check | `node scripts/dev-test/check-sports-tape.js`: served and read back with the app's client, the slate made and filled, the clock, a week's finals through the hourly job, a checkpoint restored in step, and **the scoring path**: every stat of all 285 games through the app's reader against the box scores, every defense's points allowed against the scoring plays. Run it after any change to a sport's reader or the stand-in. |

**A sport's run.** `run --base=nfl --case=couch|solo|bots --pace=own|live` (a sport has no strict pace: its lineup locks at each player's
game either way; live takes strict's people set). Each run plays its **own copy of the league** (`football/zt-e2e-<run>`, "ZT National
Football League"), so its games, finals and lines are its own. The game is made by tapping the league's Games tab › Start a game ›
Fantasy football (`sp-league`: 15 drafted, 9 starting, half PPR, Weeks 1 to 17 with the final between the top two), in the preseason,
11 days before Week 1 (BACKLOG 469 f: the league's Games tab checked then, offering "The season to come"), drafted in the draft room
then (a 15-round snake: the Tinkerer's picks found by name in the room's search; whoever sets no Week 1 lineup gets the draft's:
BACKLOG 469 h), then played a week at a time. Solo plays too: Start a game holds the league off for a couch of one and its way in,
"Play it with 5 computer players", makes it a league of six (BACKLOG 469 g):

- **the week's moves** 12 hours before its first game (the hourly sports job first: it links the week's games), the Tinkerer's lineup
  in the browser from the game page (Change your lineup), the others' through the lineup route;
- **each game day** played: the clock half an hour past its last final, then the hourly job (finals and their lines in), as production
  runs it within the hour; the job reads a game only from three days back, so the days go one at a time;
- **the results**: an hour after the week's last final, each seat watching as its habit has it at own pace (never more than one game
  behind, and never past the sport's honour window: a week counts as watched 48 hours after its last game, a player shut 48 hours
  after his own: BACKLOG 469 d; the Fan one behind, setting the week it's on before revealing it; the Drive-by never watching, moved
  on by the clock; the Forgetter missing Week 4). Live, nobody reveals anything.

**Time passing.** Moving a sport's clock moves **every time in the run's rows** with it (run-checkpoint's capture and restore by the
amount: a lineup set before a game started still was when the game is scored; the engine counts whoever was in at each kickoff), and
each checkpoint keeps the tape's shift, so a restore puts the tape back in step. A restore also refills the season's people from the
tape's rosters as they stood then (`castFromEvents`), so a fact kept after the checkpoint was taken (a jersey number, migration 0476)
is there in the look.

**Checkpoints and marks.** `made`, `drafted`, `ep<n>-moves`, `ep<n>-day` (the week in progress: every game day but its last played, a
Monday night still to come), `ep<n>`, `last`. The marks follow the game's span (Weeks 1 to 17): `first` (Week 1's moves), `mid` (`ep9`),
`eve` (`ep16`), `end` (`ep17`, the final), `forgot` (`ep4`), `binging` (`ep8`).

**A sport's mark** reads, for each seat as itself at 390: the game page (first view and whole), the matchup sheet, the lineup sheet when
there's one to set, the league's Games and Schedule tabs and Home. Its checks: the season table's records and order against the engine at
the seat's mark, nothing past the mark (own pace), this week's opponent on the week card, the last result's card, the lineup sheet saying
one lock and being a sport's (slot rows: `[data-sport-lineup]`, a seat behind's too), the champion at the end, and once a mark **every week's points: the engine against the oracle** (each seat's starters' lines as
the app kept them, scored at the game's table by `tools/gameplay-bench/campaign/sports-oracle.cjs`).

**Things that bit (sports).**
- A league's season game couldn't be started before its regular season's first day (round e3n's finding, BACKLOG 469 f): it can in the
  preseason now (league-now.ts `pre`), so the run makes and drafts it 11 days before Week 1.
- A season remade under the same slug kept its old id in a running server's cache, so its results never came in (score.ts stampStats:
  fixed, it looks a removed season up again).
- The game page's strip (`data-game-due`) is a wrapper: tap its button, never the strip.
- A sport's game page lists your team's rows too: wait on the sheet's (`[role=dialog] [data-starter]`), not the page's.

## One matchup: a game on one game (`--base=matchup`)

Round e3x (PLAN-e2e-games.md row 28, BACKLOG 471): the Game-night draft on one game of the sports tape, Bills at Patriots by default
(`--event=401772795 --team=17`: any game and the fans' team). The run makes its own copy of the league as `--base=nfl` does, moves the
clock to two days before the game, has every seat follow the fans' team, and makes the game as a fan finds it: the league's Games tab,
its next game, the Game-night draft's tile (a one-game season of its own; a couch of one gets its computer players). Then the draft in
the room, and the game as the tape plays it. Give each case its own people: `--name=matchup-<case>-<pace> --seats=k`
(`e2e-create.js up --shards=8`; the rounds used couch 5/6, solo 5/6, bots 7/8).

| Checkpoint (and mark) | The moment |
|---|---|
| `made`, `drafted` | as every base's |
| `first` | 20 minutes before kickoff |
| `mid` | halftime (the third quarter's first play, less two minutes) |
| `final` | half an hour after the final: the Tinkerer, who watched live, has revealed it; the others haven't |
| `end` | two days on: everyone but the Drive-by revealed (the honour window moves it) |

Each seat's table is read against the engine at its own mark (a sport's results are held until revealed, at either pace), nothing
promises a second game, nothing says "Starts" or "Airs" once it has kicked off, the winner is said once it's over as far as the seat has
seen, and every seat's points are checked against the oracle from the kept box-score lines. Making the user's own versions of the game
by tapping (Draft from, What scores, Positions) and reading back what was stored: `scripts/dev-test/matchup-make.js` on an `explore
--mark=made`.

## The review round

1. `ui-review.js pack --from=play --looks --run=<round> --only=<base>-` writes three manifests in `.ui-atlas/review/<round>/`.
2. One reviewer agent a group, each given: [UI-REVIEW-RUBRIC.md](UI-REVIEW-RUBRIC.md), its manifest, what's already known (BACKLOG
   numbers) so it isn't raised again, that a look's dates are moved to now (judge whether words agree, not the calendar), and to write
   its verdict file in the rubric's shape plus a `missing` list (what it needed that the pack didn't carry). A brief that worked:
   round e3-fast's, summarized in PLAN-e2e-games.md "The gap closed".
3. `ui-review.js report --run=<round>`; the findings go to the backlog and a design round, the `missing` lists to the driver.

## Extending it

| To add | Where |
|---|---|
| A screen a look should open | a row in `EXTRAS` (e2e-play.js): `{ key, at: "game"\|"tonight"\|"waivers"\|"home"\|"reveal", what, open: (p) => tapSel(p, "<marker>") \|\| tapName(p, /<button name>/), sheet?, full? }`. A row that can't open says why |
| A flow that writes (a move and what follows) | an entry in `FLOWS`: `play(r, dir, seats)` finds the friends it applies to, plays the move (browser, or the route a Save calls), shoots, returns rows. Flows run after every screen is read |
| A check | the expectation in `engineFor` (or `poolChecks` for a pool), the read in `lookAt`'s `add(what, ok, saw, want)` |
| A marker the driver reads | a literal `data-*` attribute in the app (not built from a variable: `tests/e2e-markers.test.js` fails otherwise) |
| A screen the planner knows | its row in docs/UI-REVIEW-MAP.md's table (the planner reads it), or `MORE_SCREENS` and `READS` in e2e-impact.js; a component the map doesn't name is followed to the screens that import it |
| A new base | its weekly move in `kindOf` and the move's browser steps, its checks, its marks; then the dry run |

**When a redesign breaks the driver:** `npm test` names the marker it dropped and the driver line that reads it. Keep the marker on the
new element that does the same job, or move the driver's read to the new marker in the same change. A check reading words (`still to
play`, `won`) changes with the words.

## Things that bit before

- A Playwright read on an element that isn't there waits 30 s before failing: read with `textOf`/`attrOf` (they return at once), and
  wait with `settle(p, "<marker>")` on the page's own marker. A marker that never appears costs its whole timeout: grep a run's log for
  "never appeared".
- Tonight keeps hidden dialogs (the reveal) mounted: read the open one with `[role=dialog]:visible`.
- A production server rate-limits sign-ins: friends keep their sessions (`keep: true`, cached in `.ui-atlas/sessions/`).
- A look stopped by hand leaves the rows at its checkpoint: `run-checkpoint.js restore --file=<run>/checkpoints/last.json.gz`.
- Windows: stopping a background `next start` task can leave the node child serving: `e2e-serve.js stop`, or find it by port and
  taskkill it. CRLF files: edit with a tool that keeps line endings.
- `--seats` people sit on every show's couch: set `gys.couch` before the first page, or Tonight shows another couch.
- A strict game's friend behind and an own-pace game's are different screens: run both paces before calling a screen done.
- `next start` serves only the public files there when it started: a run's first copy writes its cast photos to `public/test-art/` after
  that, so they 404 until `e2e-serve.js stop` then `start --no-build` (round e3b).
- Two looks on one run at once restore over each other (round e3b lost a watch along look that way): a run's looks go in turn; looks on
  different runs can go side by side.
