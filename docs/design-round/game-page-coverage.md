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
- **Sports:** the three sports-only blocks (categories, slate, squares).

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

## Decided (the user, 2026-12-01): buying advantages, yes

A new capability: points buy an advantage. Lane B designs it and writes the engine step beside the design (BACKLOG 323).
The shape proposed, for the user to confirm in Lane B's story:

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
