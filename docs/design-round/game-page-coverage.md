# The league page: what's covered, what isn't (show games)

> **Status (2026-12-01): Audit, for the next design round.** The user, after the league page ([game-page-league.md](game-page-league.md)):
> "Have we covered all game types and capabilities? Multipliers? Point bank? 'Buying multipliers/advantages'? Stages? Mid season
> drafts, replenish, swap. The drafting stage. The winning/end game stage? The states where someone is behind? Playing with bots?"
> No: the main kinds and a few states are drawn; the season's lifecycle and most dials aren't. Checked against docs/ENGINE-CAPABILITIES.md.

## Coverage by construction

Every dial value in the engine already has a place on a game's page (`src/lib/game/game-page/grammar.ts`, seven kinds of place).
`tests/game-page.test.js` fails when a value has none. So the way to cover everything is to give each kind of place a home on the
league page, rather than design capability by capability. A new dial then lands somewhere by itself, and the test keeps it honest.

| Place (grammar.ts) | Examples | Its home on the league page |
|---|---|---|
| main | lineup, pool, h2h, co-op, bank... | The tab set and what My tab and the results tab draw (designed: 12 kinds) |
| move | draft, lineup, pick, captain, twist, waivers, buyback, mulligan, auction, keepers, vote | My tab: the editor for the upcoming episode, or the stage's move (draft, waivers window), with the yellow dot |
| control | person, yes/no, number, confidence, ticket... | My answers: one frame for every kind of answer |
| rider | stake, double or nothing, parlay legs, beat the bot, rollover, majority | On the answer in My answers (what it risks), and on its result in Answers |
| badge | captain, bounty, secret role, lives, saves, used, counted, group, ×2 | On the face, wherever it shows (My team, Scores, Standings, Castaways) |
| table | points, streak, W–L, worth, bank, budget, cut, teams, handicap, overall | Standings: the column it ranks by, the lines drawn, the header's line |
| event | ×2 tonight, the cut, the draw, the merge's change, a twist chosen, redraft, rollover | A chip on that episode: My tab's header for the upcoming one, Scores' header for a past one |
| lock | start, daily, weekly, finale | My tab's "Locks …" |
| line | everything else | Rules |

## What you asked, item by item

| You asked | In the engine | On the league page | Where it lands |
|---|---|---|---|
| Multipliers | ✅ A captain (×2/×3), an episode or phase or the finale counting ×2, parlays, double or nothing, the top scorer's twist, replacements scoring differently | **Not drawn** | A "C" on the captain's face and Make captain in My team; "×2 this episode" on My team's header and on that episode in Scores; the twist's chooser gets the move in My tab |
| Point bank | ✅ Start with a bank, stake on answers, tickets (2 to 5 calls, all right multiplies) | **Not drawn** | The bank in the header's line; the stake control on each answer in My answers; each stake's result in Answers; Standings by bank |
| Buying multipliers or advantages | ❌ **Not in the engine.** The nearest: trades (a stock market's buy and sell with cash), an auction's budget, a pool's buyback, mulligans | — | A new capability: spend points on an advantage (a ×2 on one castaway, an extra life, a free swap). Needs an engine step first; see the question below |
| Stages | ✅ A second draft at the merge, rules by phase, halves with an overall, a season of mini-games, two shows | **Not drawn** (the explorer makes stages live only) | The header names the stage ("Stage 2 of 2 · After the merge"); Standings gets Stage and Overall pills; My team is the stage's; the change is an event ("The merge: a new draft opens") |
| Mid-season drafts, replenish, swap | ✅ Waivers windows (claims, swaps, replacements, rolling order, free agency, the commissioner's actions), a redraft, auto-fill | **Not drawn** (My team only says "Replace who went home in Waivers") | My team during a window: "Waivers open until Tue 8 PM · replace Aaliyah · 1 swap", the claim editor (a free agent for each loss, in your order), then the result ("You got Kelly"). Castaways shows free agents with Claim |
| The drafting stage | ✅ Snake, blind, auction, a draw (out of a hat), spread across tribes, keepers | **Not drawn** (the app has its draft room) | Before the game counts, My tab is **Draft**: when, your slot, your queue, Enter the draft room. Snake: "You're up in 2". Blind: "Pick 5 by Wed 7 PM, revealed at once". Auction: your budget. Standings becomes **Teams** (who's in, the order). Castaways is the pool to scout |
| The winning or end game | ✅ Finale picks (who wins, the final three), the finale ×2, playoffs and a bracket, last one standing, game over | **Not drawn** | Finale picks are My answers before the finale. A playoff week puts a Bracket pill on Standings. Over: the header says "Final · Riley won", and the first tab becomes **Final** (the podium, your season, the season's awards: best night, best call, who carried you) |
| Someone behind | ✅ Own pace, catching up one episode at a time | **Drawn for you** (held at your mark, your own episode's move, Watch Ep 7) and **for friends** in Scores ("Hasn't watched it") | The catch-up sheet (make the move, watch, reveal) stays the app's own; the page holds at your mark everywhere |
| Bots | ✅ Bots in any game; beat the bot | **Not drawn** | A bot is a row like anyone, with a Bot tag (never ringed) in Standings, Scores and you and them. Beat the bot: "The bot said Devin" on the answer once it locks, and "You beat the bot" on the result |

## Also not drawn on the league page yet

- **Scoring dials:** bounties, secret roles, best ball's counted starters, scoring in reverse, points that shrink with time.
- **Answer kinds:** confidence picks, Weekly Calls, trivia, a rotating host's card.
- **Drafting:** group slots, a draft spread across tribes, keepers, two people sharing one team.
- **Rankings and players:** teams of players, handicaps.
- **Shape of the game:** one game across two shows.
- **Sports** (out of scope: sports games keep today's page): the three sports-only blocks (categories, slate, squares).

## For Lane B: what the design sessions knew (read before starting)

**Where to work.**
- **Lane B stays in the main checkout** (`C:/Users/conor/reality-fantasy-leagues`, branch `show-games-design`). The mock is gitignored
  and lives only there.
- **Lane A builds in its own lane,** `../rfl-show-games` on `show-games-build` (show-games-build.md, "Where to build"), from a copy
  of the mock. Don't run both lanes in one directory.
- **Changing the mock:** add frames to `window.PROPOSED` in `.impeccable/mocks/glance/index.html`, and never change a frame in
  `window.CHOSEN`, since Lane A builds to those. When the user picks a proposed frame, move it to `CHOSEN`, add a line to
  [show-games-build.md](show-games-build.md), and copy the mock into Lane A's folder again (git doesn't carry it). Until then, the
  build keeps today's component for each of these states.

**The tools (all in the repo):**

| Tool | What it does |
|---|---|
| `scripts/dev-test/glance-world.js` | The world, on the explorer's runtime. `--dress=real` for real faces; `--live` writes zt-gb- rows to the local database; `down <key>` takes them away. This round adds `--state`. |
| `scripts/dev-test/glance-mock-data.js` | The world into the mock's `data.js` |
| `scripts/dev-test/story-mock.js` | Shoots the mock's frames at 390. It reads `window.FRAMES` as `{ id, title, full }`, and a bar marked `data-full-static` sits in place in a whole-page shot. Frame ids can't hold a colon (Windows file names), so the compare sheet is `+vs-<person>`. |
| `scripts/dev-test/walk-mock.js` with `walks/glance.js` | The walk; its chosen paths are named at its top |
| `scripts/dev-test/glance-before.js` | Today's app on the same `--live` world, for the before half of a story |
| `.ui-atlas/stories/glance/league-story/league.html` | The story's page to copy (gitignored, in the main checkout) |
| `scripts/dev-test/glance-stats-data.js` | The server's own stats tables at every span into the mock's `stats.js`, on the `--live` world (the stats table draws them) |
| `scripts/dev-test/stats-before.js` | Today's stats surfaces on the same world (the Cast tab's Stats, a pick's and a lineup's Stats side, a castaway's sheet), for a before |

**Each state, and what will trip it up:**

| State | How to make it |
|---|---|
| Stages | The runtime makes a game in stages live only (own pace is refused): give it `timing: 'live-only'`. |
| The draft | The runtime seeds who owns whom and never plays a draft. Use `node scripts/dev-test/draft-fixture.js up --live=6` on the real app (Couch Cup's snake draft 6 picks in with alex up, Lineup League's blind draft not started; `down` removes it), shot with `glance-before.js`'s way. |
| Waivers | The runtime has the actions (`waiverWindow`, `claim`, `waiverRun`, `freeAgency`: see `tools/gameplay-bench/campaign/generator.cjs` `nextAction`). Open a window after an episode and leave a claim in. `night-fixture.js --owed` is the real-app version. |
| Bots | The games read's rows carry `bot`. Check whether the runtime seats a bot. If not, `scripts/dev-test/playtest.js` seats computer players. |
| Dials (a captain, ×2 episodes, a bank with stakes, the top scorer's twist) | The campaign generator's `definition()` already builds each: borrow its specs. |
| The finale and game over | Season-long questions settle at the finale; `spec.span.to`, or a world whose events have all aired, ends the game. Today's week card (`WeekBlock`) draws Final, its line ("Jordan won · you 2nd of 4") and the champion: the build puts that line in the header until this round's Final. |
| A one-episode show game | `glance-world.js` plays only full-season games: add one (`span` of one episode). Today's page treats it apart (no season grid, the week card is its result, "Again for Ep N"), and the build keeps today's page for it until this round designs it. |

**The mock's placeholders** (not real data; Lane B should replace them where its states need it):
- the air time `Wed 8:00 PM` (data.js `airs`);
- "next after Ep 9" in the waiver texts (index.html: `howTab`, `mineTab`, the doors);
- airing, which no chosen frame draws (the mock's `!live` was the superseded landing page's);
- choosing in place, which lights "Pick Linnea" but saves nothing;
- Rules' points table, which lists only the moments that happened in the world;
- bingo's squares on My card (the show's moments: the world deals no card);
- the gear, shown to everyone but a watcher (the build: only to whoever runs the game).

(Swap and Start opening the lineup sheet isn't a placeholder: it's the design.)

**Reuse the stats table** (chosen 2026-12-01, [stats-table.md](stats-table.md)). Any list of castaways a state needs is this table,
not a new one:
- **The draft room's pool** is the table under Still in, the player nameplates saying who drafted whom so far, and a ring to draft.
- **Waivers' free agents:**
  - the plates show who has whom;
  - in an exclusive draft, Free is a plate and a scope (Still in · Free · Everyone; recommended in the round, never yet drawn on a
    real row);
  - the ring claims.
- **Stages:** a season's turning points are already the span's presets ("Since the merge"), so a stage's own numbers are one tap.
- **Bots** wear a plate like anyone (a Bot tag, never ringed).

**The user's rules for new states:**
- The frame stays the fantasy apps': the header, few pill tabs (four at most), and a dot on the tab that needs you.
- A state changes a tab's name and content rather than adding tabs: Draft replaces My team before the game counts, and Final replaces
  it when the game's over.
- Avoid a second row of pills inside a tab. The "Stage and Overall pills" and "Bracket pill" ideas above need checking against this
  first.
- Every design goes through docs/DESIGN-PROCESS.md and reaches the user as a before-and-after story at 390, then pauses.
- Made-up first names only; zt- accounts only.

**The co-op rule question, decided (the user, 2026-12-01):** with someone behind, their answer counts once they catch up, so a life the
couch lost can come back ("Ep 7 cost a life · Sam hasn't watched yet, and Sam's answer could still save it"). An engine step and a small
design: BACKLOG 325.

## Lane B's rounds

- **Round 1, the season's lifecycle (2026-12-01): chosen** (the user took all four recommendations; slice 4 of the build).
  - What it covers: the draft (snake and blind), a waiver window, the finale and Final.
  - Where it is: [game-page-lifecycle.md](game-page-lifecycle.md), story https://claude.ai/artifact/R5YYkBHS8FjGKqkkNmrNDt, mock
    frames `state-*` in `window.PROPOSED`.
  - Decided: Standings sits out a draft; the finale picks lead while due; co-op counts a behind player's answer once they catch up
    (BACKLOG 325).
  - Its frames moved to `window.CHOSEN`. **Lane A needs the mock copied again** (the whole folder, for `data-<moment>.js` and
    `stats-<moment>.js`).
- **Round 2, stages, bots, one-episode show games and the dials (2026-12-01): chosen** (slice 5 of the build; computer players with robot faces).
  - Where it is: [game-page-dials.md](game-page-dials.md), story https://claude.ai/artifact/Cr8tS34kn4E7TM7syUXz5h, mock frames
    `state-stages*`, `state-bots*`, `state-oneep*`, `state-dials*` in `window.CHOSEN`. **Lane A needs the mock copied again.**
  - Decided: computer players keep their names with a robot face; the stage's own place stays beside the overall.
- **Round 3, the last dials and round 2's later moments (2026-12-01): chosen** (slice 6 of the build).
  - What it covers: a pair slot (the show's groups), bounties, a secret role, a parlay, three legs; a twist chosen but sealed, the
    chooser's Change, a twist looking back, beating the bot, a lost stake.
  - Where it is: [game-page-dials.md](game-page-dials.md) section 6, story https://claude.ai/artifact/24NwGDh4oDsKL8fs2j1qSm, mock frames
    `state-more-*` and `state-dials-stakes~answers.ep-7` in `window.CHOSEN` (world `glance-world.js --state=more`).
  - Decided: everyone is told plainly whether they hold the secret role (never who); the check's fixes to chosen frames went in (a
    real minus, quarter points, a negative total's bar, Beat the Bot's Won tag, the stakes head, a pick's caption, a lineup row's
    last episode). **Lane A needs the mock copied again** (the whole folder).

## The next round

1. **Worlds.** `glance-world.js` grows a `--state` for each moment of a season:
   - `draft` (snake mid-draft, blind before the reveal);
   - `waivers` (a window open, a claim in);
   - `stage` (the merge's change, a stage 2 draft);
   - `finale` (finale picks open);
   - `over` (a winner);
   - `bots` (two bots seated);
   - `dials` (a captain, a ×2 episode, a bank with stakes, a twist chooser).

   The explorer's runtime and campaign generator already play most of these. Stages need its live path.
2. **Frames** on the league page for each: the tab set and My tab at that moment, the badges and events on faces and episodes, and
   Standings' columns.
3. **The walk** grows those paths; then the story.

## Buying advantages: paused (the user, 2026-12-01), in the backlog's Ideas (323)

The user said yes, then paused it the same night: it's out of the coverage round, kept as an idea. The shape, as proposed, for whenever it's picked up:

- **The familiar model: FPL's chips.** Triple Captain, Bench Boost, Free Hit and Wildcard are power-ups everyone understands, played
  once and shown to the league when played. Here they're named in the show's own words where it has some (Survivor's advantages and
  idols).
- **The currency.** Recommended: a purse, separate from your score. Games that already have a bank spend it; others give everyone a
  small purse that grows as you play (a coin an episode, more for the night's best). Spending your score instead is the other choice:
  a real trade-off, but a casual player can end up below zero.
- **A first menu.** Every effect is something the engine already does once, here for one episode:

  | Advantage | Effect | The engine already does it as |
  |---|---|---|
  | Double | One starter scores ×2 | A captain |
  | Bench boost | Your bench scores too | Best ball / every holding counts |
  | Shield (Survivor: an idol) | One starter's minus points don't count | New: a floor on one starter |
  | Extra life | A pool's wrong pick forgiven | A mulligan |
  | Free swap | One swap outside a waiver window | A waiver swap |

- **The rules of the shop.** Each advantage has a price and a limit (once a season, or once an episode). You buy and play before the
  lock, and it's revealed at the lock, so everyone sees who played what (the competitive moment).
- **Where it lives on the league page:**
  - **My tab:** an Advantages row (what you hold, what you can buy, play one on this episode).
  - **The header's line:** your purse.
  - **Faces:** a played advantage as a badge (×2, a shield).
  - **The night's stories:** they can name it ("Riley's double on Maggie: +3").
  - **Standings:** a purse column where it counts.
  - **Rules:** the menu and prices.
- **The engine step.**
  - A dial, `extras.advantages { purse, earn, menu: [{ id, cost, limit, effect }] }`.
  - A buy-and-play move settled at the lock, each effect built on the existing mechanics.
  - Grammar places: move (buy, play), badge (on the face), table (purse), event (played this episode), line (Rules).
  - An explorer adapter, so campaigns test it.
