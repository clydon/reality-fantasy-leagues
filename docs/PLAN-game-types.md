# Every game type, on every view (the game-type plan)

> **Status (December 31, 2026):** live: releases 1 and 2, and sports in release 5 (December 21 to 23). What it left is in BACKLOG (622 and the sports groups).
>
> *Before that:* **Status (2026-12-21): lanes 1 to 5 done on `redesign` (lane 5's end, session 44: release 1 is cut there); lane 6 (sports) runs on its own branch; the gallery pass (BACKLOG 614) is next on `redesign`.** Earlier: lane 1 part 1 built (session 19: the composer, the tools, the watch along). The game-type planning session (the redesign lane, session 18) wrote it. The
> catalog is [design-round/game-types-catalog.md](design-round/game-types-catalog.md), generated from `tools/game-types/catalog.cjs` by
> `node scripts/game-types-grid.js md`; the grid the user scans is the private Artifact
> https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd (`node scripts/game-types-grid.js html`). Six lanes carry it, in the order below; they start after the user's upgrade.

## What the user asked

The user, 2026-12-19 ~9:50 PM, on piece 6 (verbatim): "it seems like we missing head to head and other variations... in standing i feel
a line graph might be either a better representation or a good additional component. Sometimes we want to know who we left on the
bench, or what other players left on their bench. I feel like we are missing that holistic view and really thinking of the perspective
of each game type and it's modifiers. Additionally considering each game type and how these modifiers can drastically change what we
want, we'd need to see a view of each "overview" or "peak" at the game, such as the expander in the watch along, the card on the tonight
tab, how a win/end game card looks like, how a archived look in at a game looks like, etc. Again very holistic, if that means a lane for
each tiny sliver, so be it. If we can approach at a higher level, great. There's a ton of game combinations and I don't feel like we are
giving each combination a good enough look thoroughly. Sure, id rather not have to code specialized view for ever single game
combinations (which could be hundreds to thousands) but the ultra high-level approach isn't cutting it. Still need that grandma persona
benchmark, but it also needs to pass the sports data lover's expectations."

And ~10:05 PM: "Yes. Make sure the "every view" is stressed as well, of course the main focus is the game page itself but it's just as
important in the other smaller glance views. Expanders are totally acceptable btw."

And ~11:00 PM, on the watch along's overview: "dot yes, no buzz, keep people at the top. Still open to changes because I'm not entirely
sold on the top layout because its a bit cluttered. Tho we can move along for now" (lane 1 carries the decluttering).

## What the code does today

The inventory (three read-only passes over the redesign branch at 8c5dd892; the grid holds every cell):

- **Only two views change by kind of game:** Tonight's card and the show's Games tab card, both through `GLANCE` (glance.ts). The watch
  along's row has four shapes (a lineup, a roster, a pool, and "N playing" for everything else: question sheets, bingo, co-op, picks by
  moments, slates). The reveal has four beats (a lineup, questions, a pool, a team) and one table slide, and shows only the first game's
  lineup. Home's Games sheet row, the plate, the bell and the push are the same for every kind.
- **Nothing says a game ended or that you won** outside the page's Final tab and the reveal's table slide: no push, no bell line, no
  Home plate. A couch playing only questions, co-op or bingo never hears "You won" (the reveal's endings render inside its table slide).
- **Head to head:** this week's opponent, the record and the Matchup tab exist; there is no season schedule, no bracket, no W/L in the
  reveal, no opponent on the watch along's row.
- **The running-total line graph** exists only on the Final tab (league-moments.tsx:541). Standings mid-season has bars and the grid.
- **The bench:** yours is on Scores ("Ori +2 on your bench"); everyone's only inside sheets; "Bench cost" only in the person sheet.
- **The draft board** shows only while a snake draft is on and is gone after it. Auction prices live only in the person sheet.
- **Not drawn at all:** categories (a plain W–L), squares, worth's market, couch teams, a streak chart, a lives timeline, a bracket.
- **Lifecycle:** before the start, only pools and lineups hide places (Tonight shows "0 of 0 still in" for a game not started); the
  finale has a panel on the page and nothing on the glance views; the end card is the page's Final tab; an archived game is the same
  Final page (a watcher gets Join), and Tonight doesn't filter archived games out.

The grid's counts at mid-season (built / partly / designed / missing): the game page 16 / 21 / 1 / 4; Tonight's card 0 / 22 / 3 / 15 (built by kind, but its ties read "T2" and it rings you in yellow);
the watch along's chip and row 7 / 5 / 0 / 26; its door 2 / 15 / 0 / 21; the Games row 0 / 23 / 0 / 11; Home 7 / 13 / 0 / 17; the bell
and push 0 / 13 / 0 / 22; the reveal 5 / 7 / 0 / 27. At the win or end, every glance view but Tonight is missing.

## The approach: modules, four sizes, one composer

Neither a screen per combination (the matrix samples 1,315 distinct specs, and the space is far larger) nor one glance per main block
(what we have, and what the user says isn't cutting it). A game is drawn from **modules**, and each modifier that changes what a player
wants to see turns one on:

- **The catalog** (game-types-catalog.md): 47 modules in six groups. **How you win** (one leads every game: points race, streak, lives,
  head to head, categories, weeks won, race, co-op, worth, objectives, stages, couch teams), **what you hold** (lineup, left on the
  bench, best ball, your team, fresh picks, a pool pick, the draft board, budget, waivers, why it scored), **what you answer** (answers
  against results, calls through the episode, stakes, a bracket, a line and where it stands, a slate, bets, payoff rules, season calls,
  trivia), **cards, boards and events** (bingo, squares, what changed this season), **marks** (captain, double points, the cut, group
  slots, who else has them, extras left, used once), and **lifecycle cards** (before the start, the draft, the finale, the win or end,
  archived). All 288 modifiers in the gameplay matrix (8 families, 8 bases, 15 mains, 9 ranks, 31 twists, 216 dial values, the weekly
  card) have a home: a module, or the 21 dial values that change no view (a fallback, who you pick from, the tie rule's words), which
  say themselves in Rules and the move's control. `node scripts/game-types-grid.js check` fails when a new modifier has no home.
- **Four sizes**, each module drawn at all four:
  - **G, the glance line:** at most 6 words and one number with its unit; the plate, the strip, the bell, the push. Every lead
    speaks one grammar: *[place in words] · [gap with its unit] [behind or ahead of] [name]* ("Tied 2nd · 1 point behind Jordan");
    the total moves to the card. Every lead also has a **chip form** (a word of the game over its place or its one number: "2nd",
    "Up 3", "2 lives", "3 of 5") and a **watcher's form** (who leads, nobody ringed: "Jordan leads · 1 point ahead of Riley").
  - **C, the card:** a view's card in total is one lead line, one row of faces (at most 5, names under, ties stacked "+2") and at most
    one mark word: two lines and 14 words. Tonight's closed card, the Games row, the watch along's row.
  - **E, the expander:** one graphic and everyone; at most 40 words of prose (a row a person doesn't count). Tonight opened, the watch
    along's door, a card opened, Scores.
  - **F, the full tab** on the game page.
  - **Every number at C and E is a 44px target** that opens why it scored, for that person and that episode.
- **Both benchmarks, as gates on every size:** grandma reads G and C with no legend, no code ("T2", "VS", two letters), no abbreviation,
  one yellow for the one move, a place in words ("Tied 2nd"). The data lover finds in E and F the exact values, everyone, the history
  by episode, a graph wherever points decide, a tap from any number to its why, and projections where the game has them. Expanders are
  welcome (the user): the depth lives one tap down, never in the first view.
- **One composer** picks a game's modules from its spec and the state: `modulesOf(spec, state)` gives the **lead** (from the ranking),
  **yours** (from how players get and count), the **answers** or **moments** (when it asks or carries a card), the **marks**, and the
  **lifecycle card** for the state. Each view fills its slots from that list in one precedence: **the move when due** (so the
  finale's "Who wins?" is never hidden behind the finale card), then the lifecycle card (in the lead's place), then the lead, then
  yours, then one mark (double points tonight, then the cut, then extras, then captain). Across games, one yellow fill a screen, on
  the soonest lock; other due games carry the needs-you dot. It replaces `GLANCE` and `NIGHT_ROWS` (they become the lead's G and C),
  as a `Record` over the module ids so a module with no size doesn't compile.

## Every view, in every state

The eight views a game appears in, each as weighted as the page, and what fills them in each state (the grid holds each module's
status in each cell):

| View | Before the start | The draft | Mid-season | The final | Won or ended | Archived |
|---|---|---|---|---|---|---|
| **Game page** (F; the plate is the lead's G) | The rule as pictures, who's in, Join; no places for any kind | The draft card, the Board tab | The plate; yours F (My tab); Scores (everyone's yours E with the bench); Standings (the lead F: the line graph, bars, grid); head to head's Matchup and Schedule; Castaways (why it scored) | The finale card on top: what must happen for you to win | The end card first: the podium, your finish, the season graph and its bests | The end card read-only with the record; a watcher gets the look-in, not Join |
| **Tonight's card** (C closed, E open) | "Starts Ep 6 · 4 in", Join; no place | "Draft Sun 7 PM" or "Your turn" | Yours C (faces, the change) over the lead's line and your place; open: the lead E and everyone's night | The finale line under it | The end card C on the last episode | Not shown |
| **Watch along: chip and row** (G, C) | The chip says "Starts"; the row who's in | — | The chip is the lead's chip form; the row one fact and yours C | "Finale" as the fact | The winner on the chip after the finale's result | — |
| **Watch along: its door** (E) | The rule card | — | The game's card: the lead E, compact, and yours | The scenarios | The end card C | — |
| **Games sheet row** (C) | "Starts Ep 6 · 4 in", Join or Joined | "Your turn" in yellow, else the draft's time | The name, the lead's G, the move | The lead's G and "Finale" | "Riley won · you were 2nd" | In the archive: "Ended Ep 12 · Riley won · you 2nd" |
| **Home plate and strip** (G, C) | Join or the draft as the move | "Your turn" takes the hero | The move first, else the lead's G; the strip's due line | The finale's move, else what you need | After your reveal, the champion plate once for a finished season | — |
| **Bell and push** (G) | "Lineup League starts Wed" | "Your turn in the draft" | The move's reminder; before your reveal only "Episode 6 results are ready · 3 games", after it a line a game ("Lineup League: up to 2nd") | "Finale tonight: you win if Jenna wins" | After your reveal: "You won Lineup League", "You and Riley tied for 1st", "Riley won · you were 2nd" | — |
| **Reveal's game slide** (C then E) | — | — | Yours C, then the lead moving (the line steps, the ladder reorders, "Beat Riley by 3") | The scenarios settling | The winner's slide a game, then the end card as three slides | — |

The drill sheets (a person, an episode, a matchup, a castaway) and the Episodes page's line are E-sized views each family lane takes
with its modules; census 5b (the person sheet, Tonight's second screen) folds into them.

## What the user named, and where it lands

- **Head to head and its variations:** the `head-to-head` module (the people's matchup head; both lineups side by side with their
  benches; Matchup, Schedule and a bracket after the cut; standings by record with points for); `categories` for sports; `teams` for
  couch teams. Lane 2 (shows), lane 6 (sports).
- **A line graph in Standings:** `points-race` E and F, the running total, one line a person in their colour, you in white; the bars
  stay under it as "now" (BACKLOG 575's design: an addition, not a replacement). `race` draws the target as a line; `streak` gets a run
  chart; `still-in` a lives timeline.
- **Who we left on the bench, and others' benches:** `bench-left`: "Ori +2 on your bench" on the card, everyone's bench on Scores
  ("Riley left 6: Ori +4, Devin +2"), a season column of points left on the bench and the best lineup each could have started.
- **The peeks** (the watch along's expander, Tonight's card, the win or end card, the archived look-in): lane 1, for every module.

## The coverage plan

**What's played most**, from what we have (there is no "popular" order in the code; production's real games are the couch's three):

1. The couch's real games: one Weekly Lineup, one Survival Pool, one Outlast on Survivor 51 (the lane's fixtures: 12 lineup games,
   9 pools, 3 Outlasts).
2. Start a game's leads (bases.json): fantasy (Weekly Lineup, Outlast, Best Ball), pools (Survival Pool, Weekly Picks, lives), predict
   (Prediction Sheet, Weekly Calls, season predictions), bets (a bank, props, the pot), versus (head to head, head-to-head picks,
   teams), quiz (bingo, trivia), party (secret roles, majority, a host); the wizard's eight bases in its order.
3. Sports, shortest first (PLAN-casual-first.md): one game (Call it, squares, a game-night draft), a week (Pick'em, confidence), the
   season last (the Season league, head to head, which every sport offers; best ball; categories and roto).
4. The user's own asks: head to head, the bench, the line graph.

**Witness games** (`WITNESSES` in the catalog; each a real game from a Start a game base or a sports default, played on the real
engine). Every module appears in at least one, so shooting every witness on every view meets every module on every view (pairwise):

| Tier | Witnesses | Shot on |
|---|---|---|
| 1 | W1 Weekly Lineup · W2 Survival Pool · W3 Outlast · W4 head to head (five of us: a bye; playoffs) · S1 NFL week Pick'em · S2 Call it on one game | Every view in every state |
| 2 | W5 Best Ball, auction, waivers · W6 Weekly Picks, doubles · W7 lives, buyback, mulligan · W8 Prediction Sheet · W9 season predictions, boot order · W10 Weekly Calls · W11 Weekly Bingo · W12 bets · S3 NFL Season league · S4 categories and roto · S5 squares | The page in every state; every glance view at mid-season and the end |
| 3 | W13 confidence · W14 race, top twist, roles, bounty · W15 weeks won, teams, objectives, lowest wins · W16 co-op · W17 guillotine, redraft · W18 market · W19 bingo then trivia · W20 tribe slots, captain · S6 best ball, game-night draft · S7 pick a few · S8 tennis bracket · S9 golf by place | Every view at mid-season; the page in every state |

**How they're rendered:** on the real routes with real pictures, the way the user asked (2026-12-19: logos, players' pictures, cast
photos, league art, made-up profile pictures; local only, never committed):

- the gameplay explorer's scenarios materialized as zt-gb- rows on the real routes (docs/GAMEPLAY-EXPLORER.md), where its adapters
  reach (lineup, best ball, Outlast, fresh picks, a survival pool, and the sports slices); each lane adds the adapter its witnesses
  lack (prediction sheets, calls, bingo, stages, sports questions, pick a few, squares, brackets) rather than hand-shaping a response;
- `scripts/dev-test/glance-world.js` for the kinds it already makes in every state (`--state=draft|finale|over|stages|...`);
- `redesign-map-world.js` and `real-pictures.js` for the couch, the football week and the pictures.

Lane 1 builds the two tools every lane shoots with: `scripts/dev-test/game-types-world.js` (a witness at a state, up and down, zt
rows only, real pictures loaded) and `scripts/dev-test/game-types-shots.js` (every view for a witness and state at 390, frames to
`.ui-atlas/stories/game-types/<witness>/<state>/<view>.png`, each frame added to the catalog's `FRAMES`).

**The ledger is the catalog.** A cell's letter changes only with a frame that shows it; each lane republishes the grid at its URL.

## The lanes

In order, by what's most played. Lane 1 goes first and alone: the composer, the size ladder and the shot tools every other lane builds
on. After it, the family lanes run one after another in the redesign lane (they touch the same composer); lane 6 (sports, its own code
under src/new/sports) may run beside any of them as a second lane (`scripts/lane.js`) if the user wants speed. Each lane follows
DESIGN-PROCESS.md per module set (Intent, then PFD, then Impeccable shape), builds, runs one check and one batch, and publishes its
story at 390 with real pictures, then hands on without waiting (the user's standing order). Every lane is screens and words: no long
checks unless it changes what scores (none should).

1. **L1, the glance views and lifecycle cards (the frame):** the composer, the four sizes, the eight views' slots in all six states,
   the five lifecycle cards, the shot tools; proven on W1, W2 and W3 (the couch's three games) on every view in every state.
2. **L2, lineups and head to head:** W1, W4, W15, W20: the line graph, everyone's bench, head to head's schedule and bracket, captain,
   group slots, best lineup, couch teams, weeks won, objectives.
3. **L3, drafts and seasons:** W3 (Outlast first: BACKLOG 575.5), W5, W14, W17, W18: the draft board kept after the draft, auction
   budgets, waivers, keepers and redrafts, stages, secret roles and bounties, the market, who drafted best.
4. **L4, pools and survival:** W2, W6, W7, W16: the streak run chart, the lives timeline, extras, fresh picks on every view, co-op's
   answers; BACKLOG 575.2's pool leftovers.
5. **L5, predictions, bets and party:** W8 to W13, W19: answers against results everywhere, calls, stakes, payoff rules, season calls,
   bets, bingo on the watch along, trivia.
6. **L6, sports:** S1 to S9: the slate and Call it on every glance view, the Season league's head to head with the sports data
   lover's depth (stat lines, projections), categories and roto, squares, best ball, pick a few, a bracket, golf by place.

### The seeds

Each seed is ready to start as a fresh session's prompt.

**L1, the glance views and lifecycle cards:**

> Opus at high, the redesign lane (folder C:\Users\conor\rfl-redesign, branch `redesign`, port 3027, database rfl_redesign; work only in
> this folder; never push, merge or release; zt- fixtures only). This is lane 1 of the game-type plan (docs/PLAN-game-types.md: read it
> whole, then docs/design-round/game-types-catalog.md and the grid https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd). The user, 2026-12-19: "Make sure the 'every view' is
> stressed as well, of course the main focus is the game page itself but it's just as important in the other smaller glance views.
> Expanders are totally acceptable btw." Build the frame every family lane plugs into: (1) the composer (`modulesOf(spec, state)`:
> the lead, yours, answers or moments, marks, the lifecycle card) as a `Record` over the catalog's module ids with the four sizes,
> absorbing `GLANCE` and `NIGHT_ROWS` without changing what the built modules draw; (2) the eight views' slots in all six states
> (the plan's "Every view" table): Tonight's card with a not-started guard and archived games filtered out, the watch along's chip, row
> and door (no "N playing" for any kind), the Games sheet row naming what kind of game it is through the lead's glance, Home's plate and
> strip (a champion plate for a finished season), the bell and the push ("Your turn in the draft", the finale's "you win if ...", and after your
> reveal a result a game and "You won Lineup League"), the reveal's slide a game (not only the first lineup; "You won" for every kind, not only inside
> the table); (3) the five lifecycle cards (before the start with no places for any kind, the draft, the finale's "what must happen",
> the win or end card, the archived look-in, a watcher's included) on every view; (4) **the watch along overview's decluttering** (the
> user, ~11:00 PM: "I'm not entirely sold on the top layout because its a bit cluttered"; decided then: a changed chip's quiet dot, no
> buzz, your people stay at the top; ~11:05 PM: "I'm open to horizontal swipe scrolling if it's clear that that ability is there.
> Only if you conclude it's a valuable option"): judge the chips, the people row and the cast or field with both benchmarks and
> redesign the top from the catalog's sizes (the chip is the lead's chip form and nothing else; the row one fact and yours C; the
> door's "VS" badge and letter faces gone), and build the catalog's swipe "try" beside it (the chips as the pager, the card under them
> swiping between your games, the next one peeking) so the user picks on real renders; (5) nothing spoils: before a person's reveal
> the bell, the push and Home say only "Episode 6 results are ready · 3 games" (the catalog's rule `held`); (6) the shot tools:
> scripts/dev-test/game-types-world.js (a witness game at a state, up and down, real pictures through real-pictures.js) and
> game-types-shots.js (every view at 390 for a witness and state, frames added to the catalog's FRAMES); (7) Tonight's board's "T2"
> and yellow ring for you, and the Games rows' old two-word kinds. Prove it on W1 Weekly Lineup,
> W2 Survival Pool and W3 Outlast: every view in every state, as alex (in all three), casey (in none) and someone behind. Process:
> DESIGN-PROCESS.md (Intent, PFD, Impeccable shape) on the views' slots and the lifecycle cards, phone first at 390; build; one check
> (critique, PFD evaluate, a cold read) and one batch; update the catalog's letters only with frames; `node scripts/game-types-grid.js
> check`, `md`, `html` and republish the grid at its URL; publish the story (before and after on the same frames, real pictures).
> Keep passing: tsc, eslint on touched files, tests/glance.test.js, night-rows, game-page, watch-along, the walker's routes g, l and h.
> No long checks (screens and words; nothing scores differently). Record decisions in decisions.md and the map; BACKLOG 572, 573 and
> 575's glance leftovers close or move here. End "next" with L2's seed from the plan.

**L2, lineups and head to head:**

> Opus at high, the redesign lane (folder C:\Users\conor\rfl-redesign, branch `redesign`, port 3027, database rfl_redesign; work only in
> this folder; never push, merge or release; zt- fixtures only). Lane 2 of the game-type plan (docs/PLAN-game-types.md; the catalog
> docs/design-round/game-types-catalog.md; the grid https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd); lane 1's composer, view slots and shot tools are in. The user,
> 2026-12-19 (verbatim): "it seems like we missing head to head and other variations... in standing i feel a line graph might be either a
> better representation or a good additional component. Sometimes we want to know who we left on the bench, or what other players left
> on their bench." Your modules, every size, every view, every state: `points-race` (the running-total line graph on Standings and in
> the expanders; the bars stay under it as "now"; the reveal's line stepping), `bench-left` (everyone's bench on Scores, the season's
> points left on the bench, the best lineup each could have started), `lineup`, `best-ball` (counted ticks), `head-to-head` (the
> people's matchup head; both lineups side by side with their benches; Matchup, Schedule, playoffs and a bracket after the cut; a bye
> and the median; W or L in the reveal; the opponent on the watch along's row: BACKLOG 572.2), `captain` (without the white block),
> `multipliers`, `group-slots`, `ownership`, `cut-line`, `weeks-won`, `objectives`, `teams`, `race`. Witnesses: W1 Weekly Lineup and W4
> head to head on every view in every state; W15 and W20 pairwise. Grandma reads the first view; the data lover finds the graph, the
> schedule and every bench one tap down. Process as lane 1's (DESIGN-PROCESS.md; one check, one batch; frames update the catalog;
> republish the grid; a story at 390 with real pictures). Keep passing what lane 1 lists plus the walker's route g. No long checks.
> End "next" with L3's seed.

**L3, drafts and seasons:**

> Opus at high, the redesign lane (same folder, branch, port and database; never push, merge or release; zt- fixtures only). Lane 3 of
> the game-type plan (docs/PLAN-game-types.md; the catalog; the grid https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd). Outlast first (BACKLOG 575.5: "Then Outlast and the
> draft board"; the couch's Couch Cup is one of its three real games). Your modules: `draft-board` (kept after the draft, each pick with
> how it has scored since: who drafted best; keepers, a redraft, a dealt draw), `budget` (auction prices on the board), `team-roster`
> (who's still in, dimmed never folded), `claims` (waivers' results on every view), `season-calls` (Outlast's finale call), `stages`,
> `events` (a merge, secret roles revealed at the end, bounties, the top twist), `worth` (the market), `still-in` for a guillotine,
> `cut-line`. Witnesses: W3 Outlast on every view in every state, from before the draft to archived; W5 Best Ball with an auction and
> waivers; W14, W17, W18 pairwise. Process, checks and ending as lane 2's. End "next" with L4's seed.

**L4, pools and survival:**

> Opus at high, the redesign lane (same folder, branch, port and database; never push, merge or release; zt- fixtures only). Lane 4 of
> the game-type plan (docs/PLAN-game-types.md; the catalog; the grid https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd). Your modules: `pool-pick` (BACKLOG 575.2's leftovers:
> Castaways opening on a Picks chip, Picks' next episode as its own page, the castaway sheet's "Pick Danny for Ep 6"), `streak` (the run
> chart), `still-in` (hearts everywhere, the lives timeline, last one standing), `extras` (mulligan, buyback, a second pick), `used`,
> `fresh-picks` (on the watch along's row, not "N playing"; everyone's picks sealed or shown as the game says), `multipliers`, `co-op`
> (everyone's answers on the couch tab; "The couch won" or lost at the end). Witnesses: W2 Survival Pool on every view in every state
> (a pool of 18+ and one on lives included: 575.4); W6, W7 tier 2; W16 pairwise. Process, checks and ending as lane 2's. End "next"
> with L5's seed.

**L5, predictions, bets and party:**

> Opus at high, the redesign lane (same folder, branch, port and database; never push, merge or release; zt- fixtures only). Lane 5 of
> the game-type plan (docs/PLAN-game-types.md; the catalog; the grid https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd). Your modules: `answers` (your answers against the
> results on every view, never "N playing"), `live-calls` (the watch along's Calls), `stakes` (confidence, chips, a spread), `payoff`
> (only right, the split pot, a rollover, majority, beat the bot: said before the tap and after), `season-calls`, `bank` (bets, a
> parlay, double or nothing), `bingo` (on the watch along, where it's played), `trivia`, `objectives`, `stages` for bingo then trivia.
> Extend the explorer's adapters for prediction sheets, calls, bingo and stages first (docs/GAMEPLAY-BENCH.md lists them as gaps).
> Witnesses: W8 to W12 tier 2; W13, W19 pairwise. Process, checks and ending as lane 2's. End "next" with L6's seed.

**L6, sports:**

> Opus at high, the redesign lane (same folder, branch, port and database; never push, merge or release; zt- fixtures only; or its own
> lane through scripts/lane.js if the user runs it beside another). Lane 6 of the game-type plan (docs/PLAN-game-types.md; the catalog;
> the grid https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd); read docs/SPORTS-NOTES.md first. The user: it "needs to pass the sports data lover's expectations" and the
> grandma bar. Your modules on every view: `slate` (piece 2's, now on Tonight, the watch along, Home, the bell and the reveal),
> `live-line` (Call it's answers standing at your moment on every glance view), `answers`, `head-to-head` and `lineup` for the Season
> league with stat lines and projections (BACKLOG 472's direction), `draft-board` and `claims` for it, `categories` (the category strip
> and split bars; roto's ranks), `squares` (the board, digits, payouts a period), `best-ball`, `fresh-picks` by a stat, `bracket`,
> `points-race` by place (golf). Witnesses: S1 NFL week Pick'em and S2 Call it on every view in every state; S3 to S5 tier 2; S6 to S9
> pairwise; real teams and players (the football week's tape or ESPN), logos through the zt couch's team pictures. Extend the
> explorer's sports slices where a witness has no adapter. Never cut a live sports game at a mark. Process and checks as lane 2's,
> plus the sports checks it touches. End "done" when the grid has no missing cell a witness reaches, or "next" with what's left.

## The check and its batch

One check on the plan and the catalog (Impeccable's critique and PFD's evaluation, against both benchmarks): critique about 26/40
(the size ladder and the disclosure strong; consistency and error prevention weak), PFD about 56/100 (fluency: four grammars for a
place and codes; the pushes would spoil). One batch, applied to the catalog and this plan:

1. **Nothing spoils:** before a person's reveal the bell, the push and Home say only "Episode 6 results are ready · 3 games"; a game's
   result, "You won" and the champion plate wait for that person's reveal (a finale's "You won" would say who won the show).
2. **The move when due comes before the lifecycle card;** one yellow a screen, on the soonest lock; other due games get the dot.
3. **Every lead has a chip form and a watcher's form;** 4. **one grammar** for a place ("Tied 2nd · 1 point behind Jordan");
5. **head to head says the week in words** ("Beating Riley by 3 this week", between episodes "3rd · Riley next"; the chip "Up 3",
   "Won"; "3 wins, 2 losses" under a face), never "vs" or "12–9" beside "3–2";
6. **one number with its unit** in every glance line; 7. **no codes:** "points" not "pts", the captain's "×2" tag and "Captain"
   under the name, "pays at halftime", "1 bingo · 2 squares from the next", "4 playing"; the door's "VS" badge and letter faces go in
   lane 1;
8. **a card is one lead line, one face row (at most 5) and one mark word** in total; the bench shows on a card only when a bench
   player outscored a starter; 10. the rail shows you, the leader and your neighbours, ties stacked; 11. **every number opens its
   why;** a lineup's expander puts projected beside actual where the game has projections; the 40-word cap counts prose only;
12. **the watch along's swipe keeps the chips as its pager** (a pager of dots would hide your other games' standing): lane 1 builds it
   beside today's chips and row; 13. **the end card swipes on the page and its sheet;** in the reveal it is three slides, and the
   first card always names the winner and your finish; 14. one grammar for the end ("You won", "You and Riley tied for 1st", "Riley
   won · you were 2nd"); 15. "All set · locks Wed 8:00 PM" for a set lineup, times as "8:00 PM", and one mark a card in order.

Tonight's built cells became "partly" in the grid: its board still says ties as "T2" and "T1" and rings you in yellow.

## Made one way (the user's to overturn)

- **The line graph is an addition:** Standings leads with the season's line where points decide, the bars under it as "now"
  (BACKLOG 575), not the line in their place.
- **Everyone's bench is on Scores** under each row ("Riley left 6: Ori +4, Devin +2"), changing piece 6's "one tap down in You and them"
  now that the user asked for it.
- **The watch along's chip is the lead's glance only** (a word of the name and your place); everything else is the row's or the door's.
- **A game ended or won is said everywhere once** (the push, the bell, the plate, Tonight, the Games row, the reveal) and then lives in
  the archive.
- **Sports run last** among the lanes (production has no sports games yet; the shows' three real games come first), but may run beside.

## The user's answers (2026-12-19 ~11:20 PM: "go with your picks on all five, keep going")

- Sports (L6) run after the show lanes for now, and beside them once the user upgrades the plan.
- A champion plate on Home for a finished season stays until the next game on that show starts; the person can dismiss it.
- "Ep 6" at the glance size, "Episode 6" everywhere else (TV guides use "Ep").
- Head to head's first read, as built: this week's matchup while it plays, your place between episodes.
- The watch along's top: the user picks on lane 1's real renders of both (today's chips and row, decluttered, and the swipe pager).
