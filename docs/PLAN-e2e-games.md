# Plan: every game idea, end to end in the UI

> **Status (2026-12-08): E0 done; E1 next.** The user, 2026-12-08: "In our documents somewhere is a list of all kinds of game
> ideas and capabilities. I want to see if that can be created in the ui rather than just being engine compatible. We should
> test end to end. Creation, gameplay, mid point, and end game."

The list is the engine's capability tracker: [ENGINE-CAPABILITIES.md](ENGINE-CAPABILITIES.md) (tests/fixtures/engine-capabilities.json),
296 ideas across the dials, the worked examples, the stretch requests and the words corpus; **241 play now**. "Plays now" has
only ever meant the engine: its check passes and nothing it needs waits. This plan proves each one from the person's side: made
by tapping through Start a game, played through a real (taped) season, and looked at when it starts, mid-season and at the end.

## What exists (an inventory, 2026-12-08)

Every piece exists in a separate tool; nothing chains them for a game made in the UI.

| Need | Tool | What it does today |
|---|---|---|
| Ideas that play | `tests/fixtures/engine-capabilities.json`, game-spec `capabilities.js` | the 241, each a spec on a page |
| Made in the UI | `walkthrough.js --world=create`, `check-start-a-game.js`, `story-create-sheet.js` | open setups, start a ready game; never a given idea |
| A season played | `blind.js` (every ✅ idea on taped seasons, to the end, end checks), `playtest.js` (`--through=N --keep`) | made by server code (labStart), moves by the app's writes, results from tape on Autopilot |
| Looks at a mark | `playtest-looks.js` (a seat's pages at 390, `--reveal=N`, `--moves`) | shoots kept replays |
| Generated worlds | the bench, explorer campaigns, `glance-world.js` | engine and real routes, no creation |
| Taped seasons | `tapes.js` | Survivor 48–50, The Traitors 2–4, The Challenge 39–41, Dancing with the Stars 32–34, Below Deck 10–12 |

## The steps

**E0, can Start a game make it? (done 2026-12-08)** `scripts/dev-test/creatable.js`: for each of the 241, a search over what the
sheet offers (a base, its changes on or off, their controls' options, a stepper set to the idea's numbers, Add a question's kinds
and each question's slots) for a spec of the same shape, compared on the engine's full spec. A moment's points count as numbers
(the Scoring part's editor sets them). Result: **156 made by taps, 24 by taps with a stepper's number, 61 with no tap path
found** (8 s, no database). The 61, by cause:
- **32 differ only in a question's slots** (which moment it counts, what settles it, when it's asked): Add a question and the
  question's slots offer these, so most are likely the greedy search choosing the wrong kind first. E1 settles each.
- **19 details:** a late lock's hours, handicap points, mulligans, a parlay's own legs, a multiplier by how someone joined,
  late joiners open, a draft spread by gender, a bingo line's points, a categories stat (w055), two team-count rows.
- **8 games in stages:** stage names and games beyond Over the season's ways (two shows in one game, a side draft, phases' own
  rules, two ways of scoring at once).
- **2 keepers:** they need last season's game on the couch (dashed "needs" by design).

**E1, settle the 61.** A wider search (a beam, not greedy; two moves at once for a question's kind and its slots) over the 61,
then each left either named a UI gap (on PLAN-create-a-game.md's open list, to design) or marked Say-it-only on purpose (its
row in the tracker says so). `creatable.js --check` exits 1 when an idea that played by taps no longer does.

**E2, made in the UI.** `scripts/dev-test/e2e-create.js` (B6's "every game, started and looked at", taken past Start): each idea's
path from E0 replayed in the browser at 390 on the real sheet (its base's square or tile, each row's change, each control, each
question), Start, then the league's `settings.game` read from the database and compared with the idea's shape: **pass = the
same shape**. On a zt couch on a taped season loaded as a zt season of the idea's show kind (Survivor 49 for Survivor's rules,
The Traitors 4, The Challenge 41, Dancing with the Stars 34, Below Deck 12; a sport's on the NFL stand-in). Shots: the setup as
set, Made with Undo, the game page, its Games tab row. A path that can't be tapped (a control hidden, a row missing) fails with the
step it stopped at: a UI finding.

**E3, played to the end.** The games E2 made, played through their taped season by `blind.js`'s loop (moves by each seat's habit
through the app's own writes, results from tape each episode, computer players, its end checks), stopping at four marks: **the
first move** (the draft or the first lock), **mid-season** (half the episodes), **the finale's eve**, **the end** (after the last
reveal). At each mark, a seat's look at 390 (`playtest-looks.js`'s way): the game page, Tonight, the move sheet, the reveal, the
standings and the champion. For a representative set (one per engine family and key dial, about 25: a lineup, best ball, Outlast,
a pool with lives, a sheet, an over/under, bingo, a bank, head to head with playoffs, knockouts, a race, co-op, Traitors, a stock
market, stages...), the playing seat's moves are made in the browser instead (the lineup, the pick, the answers, the draft,
waivers), mis-taps and Back included (the walks' way).

**E4, the manifest and the review.** For each game and mark, what the screen should show, worked out from its spec and the
engine's table (whose move is due, who leads, lives left, who's out, the champion): never typed. A Claude reviewer reads each
mark's shots against it and gives a verdict (as intended, wrong, needs design), the walks included. Findings go to the backlog;
one batch of fixes, one confirming run; then a screenshot story of each family's four marks.

**Order and size.** E1 (a session), E2 (a session: the driver, then all 180 runs, about two hours unattended, resumable), E3
(a session or two: the representative 25 by hand-free browser moves, the rest by writes, checkpointed per mark), E4 (a session).
Runs touch zt rows only, on the local database; no paid AI (results come from tape).

## Decisions (the main session's, under "run the show"; the user can overturn any)

1. **Every idea is made in the UI (E2); every idea is played to the end (E3), its moves by writes; about 25 also have their moves
   made in the browser.** All 180 by browser moves would be days of runs for little more than the 25 show.
2. **A taped season of the idea's show kind,** not a generated one: real results, real exits, real format changes.
3. **B6 becomes E2 to E4** for show and sports games made from the catalog; B6's coverage gate (`create-coverage.js --check` on
   the built screens' ids) and its walks stay with it.
