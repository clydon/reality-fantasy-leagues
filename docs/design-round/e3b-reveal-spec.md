# Round e3b, the reveal: your move before you watch, at your own pace (page spec)

## Problem

A player at their own pace who is behind (watched through Ep 5; Ep 6 and 7 aired) opens a game. Their move for Ep 6 (bets, a
lineup, a pick, a sheet of questions) is open **until they start watching Ep 6**: the honour system. Today three screens lead them
past it:

- **The game page's behind card** leads with the yellow `I've watched Ep 6 · Reveal`; `Ep 6 · Place your bets` sits below it. One
  tap on the yellow locks Ep 6 unplaced (a betting pool's 100 bonus bets lapse).
- **Tonight's reveal control** asks first when a move isn't in ("No pick for Ep 6 … Pick first · Reveal anyway"), but its test
  (`movedIn`) knows only picks and lineups: a betting pool, a prediction sheet or any game of questions counts as moved, so nobody is
  asked, and the ask's words say "pick" whatever the game.
- **The reveal's last screen** offers the next episode's move as "Pick for Ep 7" for every game that isn't a lineup, opening the
  pick's sheet: wrong words and the wrong place for bets or questions.

The app already has the right order once: the join-game catch-up step shows **your move for it, then `I've watched it · Reveal`**,
the reveal quieter until the move is in, with one line on what revealing without it costs.

**Success:** a player behind makes their move before watching whenever they still can, without being nagged, and nobody is ever
invited to make a move for an episode they've already seen.

## The one rule the design keeps

**Before you watch: your move. After you've watched: reveal.** The app can't know whether you've watched; only you can say it. So
the screen puts the move first while it's still yours, and when you tap Reveal with it undone, asks the one question only you can
answer: have you started Ep 6? Never "place your bets first" to someone who has: that would ask them to bet on what they've seen.

## The people (friend-group archetypes)

- **The Tinkerer** opens the app before watching, every time: needs the move first and reachable in one tap.
- **The Fan, two behind,** watches in a run: needs the order kept episode by episode (Ep 6's move, watch, reveal; then Ep 7's).
- **The Forgetter** sometimes watches first and remembers the app after: needs Reveal to work without a lecture, and the honest
  consequence said once (the bets lapse), never a way to bet late.
- **The Drive-by** never makes moves: Reveal must stay one tap away, the move offered, not forced.

## Situations, content in rank order

### Behind card (the game page), and Tonight's reveal control

**A. About to watch Ep 6, move not made** (the common case, and today's bug)
1. Where you are: `Ep 6 and 7 are out` (as today).
2. **The move, primary** (the yellow): `Place your bets for Ep 6` · `Set your lineup for Ep 6` · `Make your pick for Ep 6` ·
   `Answer Ep 6's questions`: the game's own move word. Under it, quiet: `Open until you start watching`.
3. **The reveal, secondary** (plain, full width): `I've watched Ep 6 · Reveal`.
4. Tapping the reveal opens **the ask** (below).

**B. Already watched Ep 6, move not made**: the same card. They tap the reveal; the ask's second answer reveals. One question, then
done; no second warning.

**C. Move made, about to watch**: the reveal is the primary again (`I've watched Ep 6 · Reveal`), with one quiet line above it:
`Your Ep 6 bets are in · Change` (Change opens the move: still open until you watch).

**D. Several behind (Ep 6 and 7 out)**: the card works on the earliest only. Ep 7's move isn't offered until Ep 6 is revealed (one
episode at a time: the user's rule); the reveal's last screen hands on to it (below).

**E. No move that week** (a game with no weekly move, or none open for Ep 6): the reveal is primary, as today.

### The ask (one sheet, shared by the game page and Tonight)

Shown only when the reveal is tapped with a move undone for the episode.
- Title: `Have you started Ep 6?`
- One line: `Your bets for Ep 6 are open until you do.` (the game's move: bets, lineup, pick, answers). In a betting pool, the cost
  said plainly: `Reveal without them and Ep 6's 100 bonus bets are lost.` Several games: their names, one line.
- **`Not yet · Place my bets`** (primary): closes the ask, opens the move for Ep 6.
- **`Yes · Reveal Ep 6`** (secondary): reveals; the move stays unmade.

Why a question and not "Reveal anyway": "anyway" reads as overriding a warning; the question asks for the one fact only the
player has, and both answers are right answers.

### The reveal's last screen (after a reveal, more out)

1. Where it leaves you (as today).
2. **The next episode's move, primary**, in the game's own words and opening the right place: `Place your bets for Ep 7` (the
   game's sheet) · `Set your lineup for Ep 7` · `Make your pick for Ep 7` · `Answer Ep 7's questions`.
3. `Done for now` (quiet).
No move for Ep 7: as today (Done, or the caught-up line).

## Drill-downs and returns

- **The move** opens where the game makes it (the sheet in place on the game page; Your moves' lineup or pick). Saving returns to
  the game page, where the card is now in situation C.
- **The ask's `Not yet`** goes to the same place as the move.
- **The reveal** opens the full-screen reveal (as today); its end hands on to Ep 7's move.

## Left out, and why

- **No late moves.** Nothing lets a player make Ep 6's move after saying they've watched it (the honour system's whole point).
- **No nag after the fact.** The night's row already says `no bets, bonus bets lapsed`; nothing else repeats it.
- **No new screen.** The card, the ask and the last screen exist; this is order, words and one test.
- **Strict pace is untouched:** there, everyone plays live and a seat behind waits (its own rule).

## The ledger

A betting pool: an episode's bonus bets are used or lost when that episode is revealed (for own pace, when you start watching).
This round makes the "lost" path deliberate (the ask) instead of accidental (the yellow above the bets). Nothing new is spent or
earned.

## What changes, for the build

- `movedIn` (pace-plate.tsx) learns every move: a game of questions' sheet for the episode (`g.sheet`: answered against what's
  open; a bank's bets, any stake placed), beside picks and lineups; and one word source for the move (`bets`, `lineup`, `pick`,
  `answers`) used by the card, the ask and the last screen.
- The game page's behind card (game-page.tsx `reveal` / `leagueReveal`, league-page.tsx's card): situations A, C, E; its reveal
  goes through the same ask.
- The ask (pace-plate.tsx `usePaceReveal`): the question and its two answers, the game's move word, a betting pool's cost.
- The reveal's last screen (pace-plate.tsx `RevealedSheet`): the next move in the game's words, opening the game's sheet for a
  game of questions.
