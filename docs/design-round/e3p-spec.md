# Round e3p: the Survival pool in its own terms (page spec)

BACKLOG 452 (the pool's design list, from E3's review: .ui-atlas/review/e3-lives/review.md) with BACKLOG 455 inside it (a game's own
currency as one visual for every game). The pool works (every objective check passes) but reads as the lineup's game: it speaks in
"pts", ranks, podiums and "led all season" where the game is **who lasts**. Situations: before any result, mid-season (still in /
out / behind / a buyback), the finale's eve, the end (everyone out, or one standing, or decided early at strict), solo, with a
computer player. Archetypes: Joanna forgets, Andrew drives by, Conor tinkers. Phone first, 390.

## The game's loop and its ledger (the user, 2026-12-10: "nothing tells us what our point balance is nor how to get points")

**Loop:** pick one castaway each episode who stays; a wrong pick (or none) costs a life; last one standing wins; ties go to points,
then the best streak. **Ledger:**

| Resource | Balance shown | Earned | Spent | At zero | Decisions that use it |
|---|---|---|---|---|---|
| Lives | hearts: header, standings, pick chip, out card, reveal | (start with 2) | a wrong pick or none, automatically | the buyback, if left; else out | every pick |
| Points | `3 pts`: header tally, standings line, pick chip | `+1 a right pick` (the spec's points) | a buyback takes its cost, automatically | stays at 0 (a tie-break) | ties at the end |
| Buyback | the pick chip while open; the token once used | (one, until the merge) | automatically when lives run out, `−1 pt` | none left: out at zero lives | none: it isn't a choice, so never worded as an offer |
| Streak | `4 in a row`, best streak on standings and Final | a right pick | a wrong pick resets it | 0 | the last tie-break |

## The pool's own measures (one source, every surface)

A seat in a pool is told in this order, and never in points:
1. **Standing:** `Still in` with its lives as hearts, or `Out Ep 6`. The order of a pool is last one standing (rankKey): still in
   first, then by when each went out (latest first), then lives, then best streak. A place is said only where the order is real
   (the end, or a still-standing seat ahead of an out one), as `Tied 1st`, never `T1`.
2. **Lasted:** `lasted 5 of 13` (episodes survived) and `right on 3 of 6 picks`.
3. **Streak:** the current run while in, the best streak as a second figure (`best streak 4`).
4. **Buyback:** `Buy back in once before the merge · costs 1 point`; once used `Bought back Ep 5`; after its window `Buyback closed at the
   merge`. Shown only while it means something to this seat.

## The tally (BACKLOG 455: one control for a game's own currency)

A seat's resources as **figures, not words in a sentence**: one component, `Tally`, taking items `{ kind, ... }`:
`lives { have, of }` (hearts, filled = held, outline = lost, one style everywhere), `buyback { state: open | used | closed, cost, until }`
(a token), `streak { n, best }` (a number with "in a row"), and for later games `bank { balance, staked }`, `cash { cash, worth }`,
`budget { left, of }`, `distance { to, line }`. Sizes: `sm` (a row: Tonight, standings), `md` (the header and the pick), `lg` (the
reveal, Final). A change shown once where it happened: the reveal animates a lost heart (`−1 life · 1 left`). Used on: the game page
header line, the pick card and sheet header, standings rows, Tonight's game row, the reveal's pool slide. The rule picture
(PicLives, before the first result) stays the rule; once results start the seat's own tally replaces it.

## Surfaces

### The end (item 1: broken today)
- **Final's champion and how they won:** `Last one standing: Fan · 1 life left after Ep 13` / everyone out: `Drive-by and Forgetter
  went out last, in Ep 13 · tied` / decided early at strict: `Tinkerer won: last one out, in Ep 12`. With a computer player: `Ada, the
  computer player, outlasted everyone`.
- **The podium:** each place captioned by its exit (`out Ep 13`, or `still in · ♥`), not `N in a row`; ties as two faces on one step
  labelled `Tied 1st`.
- **Your season:** leads with the exit: `Out Ep 6 · lasted 5 of 13 · right on 3 of 6 picks · best streak 3`; missed picks labelled
  `no pick`.
- **Tonight's finished card:** the same lines (no `By N pts`, no `led all season`, ties naming both, `You` for yourself); the gap in
  exits (`out Ep 6 · Fan lasted to Ep 7`).
- **The reveal's end line:** `Out Ep 6 · 3 still standing` / `You won · last one standing`; never `N so far` after the last episode.
- **Decided early** (at most one seat still standing at strict): the finished state at once.

### Being out (item 2)
- **Header:** `Out Ep 6 · best streak 3` (at the end `Finished 4th · out Ep 6`), one place rule shared with standings and the reveal.
- **The out card:** `Out in Ep 6 · lasted 5 of 13 · best streak 3` with `Bought back Ep 5` when used, then a **Still standing** list
  (each seat's tally and whether its next pick is in), so being out is following the race.
- **Result row:** `Ep 7: you were out`, never `your pick went home` for a night without a pick.
- **Tonight:** no strip for a game you're out of; its row reads `Out Ep 6 · best streak 3`, no green dot, opening standings.

### Lives as lives (item 3)
- **Reveal pool slide:** the tally large; a pick gone home shows a heart breaking (`−1 life · 1 left · still in`), the last one
  `Out of lives`; the pips filled with each week's result (never empty grey boxes); who else lost a life tonight (`Fan is out · 2
  still standing`); the out slide tags your pick (`Your Ep 7 pick`).
- **Standings:** rows ordered by standing with the figure that orders them: still in: hearts; out: `Out Ep 9`; streak second, labelled;
  one heading per group (`Still in`, `Out`), no stray label; the line under the tab says the order (`Last one standing: still in
  first, then who went out last`).

### The pick (item 4)
- **Saved pick first:** the picked face leads the six, lit, `Kyle · Set ✓ · until you start watching` at the top.
- **The guide stat:** hidden until the first result (`Stats start after Ep 1`); then with its unit (`0 votes`).
- **One verb:** `Pick who stays` (strip, sheet, button); the finale `Pick the winner`.
- **The strip names the pick** (`Ep 4 · Kyle stays · until you start watching`) with the seat's hearts; one move opens the pick
  itself, never a list of one.
- **The sheet:** titled with the game's name; Save disabled until a face is chosen, then `Pick Kyle`; used faces greyed `Used Ep N`.

### One lock form (item 5)
Own pace `until you start watching` on every surface (no `Locks when you reveal it`, `until you reveal`, `Picks close when you reveal
it`); playing together the weekday and time (no `until it airs`). The driver's "words agree" check reads every surface.

### Before results (item 6)
Standings: no ranks; one list of each seat with its tally and `Picked ✓` / `Not yet`, headed `Scoring starts with Ep 1 · <lock>`.

### Solo (item 7, decided: BACKLOG 451)
No rank, no podium, no `1st of 1`: header `Lasted 7 of 13 · right on 6 of 7 picks · ♥♡`; Final and the finished card the same
yardstick large, then the pick strip; the reveal's end `Lasted 9 of 13`.

### The computer player (item 8)
`Ada, the computer player` wherever Ada wins, leads or finishes (Final, the finished card, the reveal).

### Start a game (item 9)
The setup's closing line says the pool's rules (`Pick one to stay each episode · 2 lives · buy back once for 1 point`); no Scoring row
for a survival base; a game made lands on its game page at every pace; toasts name the game by its title.

### Own pace's reminders (item 10)
A pick at own pace is reminded as `Ep 2 is out · your pick locks when you start watching`, never `airs in about 2 hours`.

## The drill tree, with verdicts

| Level | Verdict |
|---|---|
| Final (champion, podium, your season) | **restructure**: exits and lasted, not streak points |
| Tonight's finished card | **restructure**: the pool's how, ties whole |
| The out card | **restructure**: when, the buyback, the race still on |
| Header line | **repaint**: standing first, `Tied 1st`, solo's yardstick |
| The tally (new) | **new display**: one control, reused by later games |
| Reveal pool slide | **restructure**: lives, the heart breaking, filled pips |
| Standings | **restructure**: ordered and figured by standing; no ranks before results |
| Pick card and sheet | **repaint**: saved first, one verb, named Save, stat with unit |
| Strip and moves | **repaint**: names the pick, one move opens it, one lock form |
| Setup, reminders | **repaint**: the rules said; own pace's words |

## Left out, and why
- The finale's own moment (finalists large) and a winner-relevant stat: a stats round, listed.
- Tonight's ruler stacking four marks and the skeleton rows on Back: not the pool's, listed (BACKLOG 451's ruler item).
- Late moves chosen in the setup for Together: Start a game's own round (PLAN-create-a-game).
