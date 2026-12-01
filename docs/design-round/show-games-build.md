# Show games redesign: what to build (the entry page)

> **For Lane A, the build.** Every decision the user made on 2026-12-01, which design pages are current, which mock frames are the
> chosen design, and what's out of scope. Read this first; the pages it links hold the detail. Branch `show-games-design` (not
> pushed); BACKLOG 318–322.

## What was chosen

| Part | The design | The story (screenshots) |
|---|---|---|
| **The game page** | A fantasy league page, yours first: [game-page-league.md](game-page-league.md) | https://claude.ai/artifact/Bd3BfLyQPkBLysQpvaTKgB |
| **Everyone's plays, you and them, the night's stories** | [game-compare.md](game-compare.md) | https://claude.ai/artifact/NPcFxodei1onnytde65UcX |
| **Tonight's board, the Games tab's cards, moves as sheets** | [game-glance.md](game-glance.md) (its "The game page" and "Three distances" page parts are superseded by the league page; the board, the cards, the registry and the sheets stand) | https://claude.ai/artifact/Xv2v3pxNdVQiE2wMZH4EDR |
| **How it scores, the waiver schedule, one name per game, watchers, the cross-couch link** | Round 1: [show-games-journey.md](show-games-journey.md) (its three directions are superseded; its findings, shared parts and data rows stand) | https://claude.ai/artifact/GLAc9b2K8cXhG1nwXPBbVK |

**The user's decisions:**

- **The game page** is a fantasy league page: a header with your line, pill tabs named by job, a yellow dot on the tab that needs
  you, and Rules in the header. Familiar navigation; new ideas go inside the tabs, never into the frame.
- **The first tab is yours,** your lineup, pick or answers for the upcoming episode, edited in place. Then everyone's results, then
  Standings, then Castaways.
- **Moves** open as a sheet over whatever screen you're on.
- **Tapping anyone, anywhere,** opens you and them, side by side.
- **Watchers** (on the couch, not playing) see everything players see, nothing past the episode they've watched, and join from where
  they are where the game allows it (own pace).
- **A friend who keeps missing:** a one-tap Nudge on their row, at most once an episode, seen only by them.
- **The live season's timing isn't a deadline.** The three real leagues' data must never be damaged.

## Superseded (don't build)

- [game-page-landing.md](game-page-landing.md): the moment slot and view pills.
- The four-tab combo (game-glance.md, "The tabs combo (not taken)").
- The league page with Scores first.
- Round 1's directions A, B and C (the merge stands as the Games cards and Tonight's board).

## The mock

`.impeccable/mocks/glance/index.html`. It's gitignored: in another worktree, copy the folder from
`C:/Users/conor/reality-fantasy-leagues/.impeccable/mocks/glance/`. Open it with `#guide`, which lists every chosen frame. Any
superseded frame opens stamped red, with a link to the chosen one.

| Chosen frames | What |
|---|---|
| `league-<game>[~tab][-watch \| -sam]` | The game page per kind (lineup, outlast, pool, lives, picks, objectives, week, race, cut, matchup, worth, together, card, ballot), each tab, watching and behind |
| `tonight`, `tonight-open-<game>`, `tonight-all`, `tonight-sam`, `tonight-watch` | Tonight's board, a row opened to the night |
| `games`, `games-watch` | The Games tab's cards |
| `+<game>`, `+moves`, `+vs:<person>`, `+rules` | A move's sheet, everything before the next episode, you and them, Rules |

**The mock's placeholders (don't copy):**
- the air time `Wed 8:00 PM`;
- "next after Ep 9" in the waiver texts;
- the simulated `!live` state;
- Swap and Start, which open the sheet (the build swaps in place, as ESPN's My Team does);
- choosing in place, which saves nothing (the build saves through the existing move routes).

`glance.js` is the glance's prototype (`GLANCE` registry, `glanceOf`), and `compare.js` the comparison's (`DECIDE`, `playsOf`,
`awardsOf`, `pickedOf`, `saidOf`, `versusOf`). In the app they become `src/lib/game/glance.ts`, grown from `NIGHT_ROWS`, beside
`pageModel`.

## The data (from the games read, mostly free)

| What | Status |
|---|---|
| Everyone's plays per episode, each one's points and why | Sent (`table[].weeks[].started`) |
| A bench's points | Derived from `castWeeks.points` |
| Picks and who stayed, records, hearts, episodes won, the cut | Sent |
| **Small adds** | The game's points table in the games read; one name per game everywhere; everyone's locked answers for the comparison views (the answers read); the season's waiver windows as a list |

## Slices (Lane A)

1. **The game page for all designed kinds,** plus the short fix for the cross-couch link (320):
   - `GLANCE` and `glanceOf`;
   - the league page: header, yours first with in-place edits, the results tab, Standings, Castaways, Rules with the points table;
   - the behind and watching states.
2. **You and them** from any tap, and the night's three stories.
3. **Tonight's board,** the Games tab's cards, watchers' couch games (319), and the nudge (321).

Each slice is checked the same way:

- on `scripts/dev-test/glance-world.js --live` (the same 14-game world as the mock) and on a restored production copy;
- walked with `scripts/dev-test/walks/glance.js` (its chosen paths are named at its top), rewritten as walkthrough.js scenarios on
  the app;
- told as a before and after story;
- before any push: a rehearsal on a production copy and a totals comparison (no league moves). No merge on a Wednesday.

## Not in this build

- The coverage states (the draft, waivers' editor, stages, the end game, bots, multipliers, banks): Lane B designs them first
  ([game-page-coverage.md](game-page-coverage.md)).
- The night's awards in the couch's chat (BACKLOG 322).
- Buying advantages (paused, an idea: 323).
