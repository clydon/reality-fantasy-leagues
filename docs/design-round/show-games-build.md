# Show games redesign: what to build (the entry page)

> **For Lane A, the build.** The user approved this design for building on 2026-12-01; it isn't waiting on a pick. Every decision
> made that day, which design pages are current, which mock frames are the chosen design, and what's out of scope. Read this first;
> the pages it links hold the detail. BACKLOG 318–322.

## Where to build

- **Make the build's worktree from `show-games-design`, not master.** That branch has the design docs and the tools
  (`glance-world.js`, `glance-mock-data.js`, `glance-before.js`, `walks/glance.js`); master doesn't. It sits on master as of 792320dd,
  so rebase it onto origin/master first.
- **Lane A works in its own worktree** (`scripts/lane.js`; it branches from master by default, so start it from `show-games-design`
  instead).
- **Lane B (coverage designs) stays in the main checkout** (`C:/Users/conor/reality-fantasy-leagues`), where the gitignored mock
  lives. Copy `.impeccable/mocks/glance/` from there into the build's worktree.
- **Lane B may add frames to the mock while you build** (to `window.PROPOSED`), but never changes a chosen frame.

## What was chosen

| Part | The design | The story (screenshots) |
|---|---|---|
| **The game page** | A fantasy league page, yours first: [game-page-league.md](game-page-league.md) | https://claude.ai/artifact/Bd3BfLyQPkBLysQpvaTKgB |
| **Everyone's plays, you and them, the night's stories** | [game-compare.md](game-compare.md) (on the chosen page, everyone's plays are the results tab) | https://claude.ai/artifact/NPcFxodei1onnytde65UcX |
| **Tonight's board, the Games tab's cards, moves as sheets** | [game-glance.md](game-glance.md) (its own game page is superseded; the board, the cards, the registry and the sheets stand) | https://claude.ai/artifact/Xv2v3pxNdVQiE2wMZH4EDR |
| **How it scores, the waiver schedule, one name per game, watchers, the cross-couch link** | Round 1: [show-games-journey.md](show-games-journey.md) (its directions are superseded; its findings, shared parts and data rows stand) | https://claude.ai/artifact/GLAc9b2K8cXhG1nwXPBbVK |

**The user's decisions (2026-12-01):**

- **The game page** is a fantasy league page: a header with your line, pill tabs named by job, a yellow dot on the tab that needs
  you, and Rules, the gear and ⋯ in the header. Familiar navigation; new ideas go inside the tabs, never into the frame.
- **The first tab is yours,** your lineup, pick or answers for the upcoming episode. Then everyone's results, then Standings, then
  Castaways.
- **Moves:**
  - A lineup changes in its sheet: Swap and Start on My team open today's lineup editor.
  - A pick or an answer is chosen right on the tab: "Pick Linnea", "Answer Devin". "Lock in" stays the strip's word for closing
    all your moves.
  - The sheet for every move is the same one, from any screen.
- **Tapping anyone, anywhere,** opens you and them, side by side, never their sheet alone.
- **Watchers** (on the couch, not playing) see everything players see, nothing past the episode they've watched, and join from where
  they are where the game allows it (own pace).
- **A friend who keeps missing:** a one-tap Nudge on their row, at most once an episode, seen only by them.
- **The live season's timing isn't a deadline.** The three real leagues' data must never be damaged, and nothing they have today is
  lost (below).
- **Sports games are out:** they keep their own page (decisions.md, 2026-11-30, "A sports game's place").

## Nothing today's page has is lost

Every section today's game page draws (`src/new/show/game-page.tsx`) gets a home on the league page:

| Today's section | Its home |
|---|---|
| The strip (your move) | My tab, first, with the yellow dot |
| Side bets (`SideBetsRow`) | My tab, under your entry, opening today's bets sheet |
| Questions in place, finale picks (`InPlaceQuestions`) | My tab (My answers for a question game; under your entry for any other game with questions, like an Outlast's finale picks) |
| A twist to choose, group slots (`TwistChooser`, `SlotPicker`) | My tab, under your entry |
| Lives, a secret role (`Notes`) | My tab (only yours, never anyone else's role before the reveal) |
| Your team week by week (`YourTeam`) | My team: each castaway's season, and "Week by week" to today's sheet |
| The other matchups (`WeekGames`) | Matchup |
| The season grid (`SeasonGrid`) | Standings, under the ladder |
| Against the bot (`AgainstTheBot`) | The results tab |
| Everyone in this game | Castaways |
| Again, once it's over (`AgainRow`) | My tab when the game's over (the coverage round designs the whole Final state) |
| How it plays | Rules |
| The gear (Manage this game) and ⋯ (Leave) | The header, as today |

## Superseded (don't build)

- [game-page-landing.md](game-page-landing.md): the moment slot and view pills.
- The four-tab combo (game-glance.md, "The tabs combo (not taken)").
- The league page with Scores first.
- Round 1's directions A, B and C (the merge stands as the Games cards and Tonight's board).
- The `+scoring` sheet (Rules replaces it).

## The mock

`.impeccable/mocks/glance/index.html` (gitignored; see Where to build). Open `#guide`: it lists the chosen frames, and every kind of
game has a `league-<game>` frame. Any superseded frame opens stamped red, with a link to the chosen one.

| Chosen frames | What |
|---|---|
| `league-<game>[~tab][-watch \| -sam]` | The game page per kind (lineup, outlast, pool, lives, picks, objectives, week, race, cut, matchup, worth, together, card, ballot), each tab, watching (the first tab is Join) and behind |
| `tonight`, `tonight-open-<game>`, `tonight-all`, `tonight-sam`, `tonight-watch` | Tonight's board, a row opened to the night |
| `games`, `games-watch` | The Games tab's cards |
| `+<game>`, `+moves`, `+vs-<person>`, `+rules` | A move's sheet, everything before the next episode, you and them, Rules |

**The mock's placeholders (don't copy):**
- the air time `Wed 8:00 PM`;
- "next after Ep 9" in the waiver texts;
- the simulated `!live` state;
- choosing in place, which saves nothing (the build saves through the existing move routes);
- Rules' points table, which lists only the moments that happened in the world (the build reads the game's own points table: every
  moment);
- bingo's squares on My card, which are the show's moments (the world has no card: the build deals the episode's card from its bank,
  `bingo.ts` `dealCard`, as today's card does);
- the gear, which shows to everyone but a watcher in the mock (the build shows it only to whoever runs the game, as today).

`glance.js` is the glance's prototype (`GLANCE` registry, `glanceOf`), and `compare.js` the comparison's (`DECIDE`, `playsOf`,
`awardsOf`, `pickedOf`, `saidOf`, `versusOf`). In the app they become `src/lib/game/glance.ts`, grown from `NIGHT_ROWS`, beside
`pageModel`.

## The data

| What | Status |
|---|---|
| Everyone's plays per episode, each one's points and why | Sent (`table[].weeks[].started`) |
| A bench's points | Derived from `castWeeks.points` |
| Picks and who stayed, records, hearts, episodes won, the cut | Sent |
| **Small adds** | The game's points table in the games read; one name per game everywhere; everyone's locked answers for the comparison views (the answers read); the season's waiver windows as a list |
| **A watcher's view** | The server sends `castWeeks`, `was` and `bets` only to someone with a seat (`src/lib/game/game-view.ts`, around 440 and 533–537). A couch member without one needs them, under the same lock and mark rules: a small add, with slice 3 |

## Slices (Lane A)

1. **The game page, whole, for every designed kind:**
   - `GLANCE` and `glanceOf`;
   - the header (Rules, the gear, ⋯) and the tabs, yours first;
   - the results tab with the night's stories, and you and them from any tap;
   - Standings with the season grid, Castaways, and Rules with the points table;
   - everything today's page has, in its new home (the table above);
   - the behind state;
   - the short fix for the cross-couch link (BACKLOG 320).
2. **Tonight's board, the Games tab's cards, and moves as sheets** (`+moves` from the strip).
3. **Watchers:** their way in from the Games tab (319), their data (the small add above), and the nudge (321).

Each slice is checked the same way:

- on `scripts/dev-test/glance-world.js --live` (the same 14-game world as the mock) and on a restored production copy;
- walked with `scripts/dev-test/walks/glance.js` (its chosen paths are named at its top), rewritten as walkthrough.js scenarios on
  the app;
- told as a before and after story;
- before any push: a rehearsal on a production copy and a totals comparison (no league moves). No merge on a Wednesday.

## Not in this build

- The coverage states (the draft, waivers' editor, stages, the end game's Final, bots, multipliers, banks): Lane B designs them first
  ([game-page-coverage.md](game-page-coverage.md)).
- The night's awards in the couch's chat (BACKLOG 322).
- Buying advantages (paused, an idea: 323).
- Co-op with someone behind (the engine's rule question in game-compare.md, "Noticed"): the build draws the engine's verdict and
  changes no rule.
