# How everyone gets their castaways, as one control: the build (D4b round 2)

Step 3 of docs/DESIGN-PROCESS.md (Impeccable: craft and code), on [draft-control-spec.md](draft-control-spec.md) and
[draft-control-first-view.md](draft-control-first-view.md). 2026-12-05. Built in `src/new/couch/gallery-bold/draft-control.tsx`,
its words in `draft-words.ts` (shared with round 1's team control). Used by the setup screen's Your team (under the team control) and
Describe's "left open" (bold-sheet.tsx `ChangeBody`, `LeftOpen`, `settingsWiring`). Operate mode, Night first, Lower Third, 390
first.

## The pieces, top to bottom

- **The heading and the sentence.** "How the draft runs" in 15 px semibold. On Describe it's for screen readers only: the question
  names it ("How does everyone get their castaways?"). Under it, the sentence in 17 px semibold, the control's readout and live
  region: "By turns · nobody shares", "Everyone picks their own · anyone can have the same castaway", "Bids · nobody shares · 100 to
  spend". It breaks at a dot, its last part kept whole.
- **The ways, one connected group** (round 1's `GROUP`, `ROW` and `Radio`), least asked of everyone first: Out of a hat,
  Everyone picks their own, Bids, By turns. "In private" is renamed: bids are sealed too, and what sets it apart is that you pick
  your own team, nobody drafting against you.
- **Each row has three lines:**
  - The title, with the sharing mark beside it (lucide's one person for nobody shares, two for anyone can). The mark sits in one
    place on every row, so the one way that differs shows down the column.
  - What the way asks of everyone, in 13 px muted: "Nothing to do: dealt at random", "Each of you picks before it starts", "Each
    of you bids from a budget", "A draft together, a pick at a time".
  - The third line, one of:
    - the way's cost, said as a loss from the team there ("13 still in: your 5 becomes 3, 2 playing");
    - what the way opens ("Opens teams past 3 each": choosing everyone picks their own at the cast's limit);
    - otherwise its sharing ("Nobody shares", in round 1's words).
    A cost and an opening are in foreground; sharing is muted. A screen reader hears the sharing too.
  - Every row has all three lines (min 76 px), so no row's height changes with a tap.
- **A way the game can't play** is quiet (60%, a dashed ring for its radio), its reason on the third line. A tap says it in a
  quiet toast, and the arrows skip it.
- **The chosen way's details,** under the group:
  - Bids: the catalog's own budget chips and what a team its bids didn't fill gets (ControlView).
  - The hat: its sharing ("Nobody shares" or "Anyone can", ControlView's segment).
  - By turns: no clock unless you set one; whoever runs the game can pick for someone who's away.
  - Everyone picks their own: revealed once everyone's locked in, and anyone can join later.

## What a tap does

A way's tap makes its settings at once.
- A way that cost changes the team out of view, so a toast says the team after it ("Your team now: 3 castaways each · you choose 2
  to play each week"), with Undo.
- Everyone picks their own, from a way nobody shares, is Make it shared: the same toast as round 1's button, with Undo.
- Make it shared's words follow the way it's tapped from (draft-words.ts `shareWords`):
  - From by turns: everyone picks their own.
  - From bids: the bidding ends too.
  - From a hat (round 1's button): it stays a hat, dealt to several of you.

## On the setup screen

Your team opens on round 1's team control, then this control under a hairline, then the row's toggles: "More for your team: each
says what it changes."

## What it rests on

- Every way and stop is our check's (`test`), with the cast's limit worked out as round 1's: castaways still in for the couch, when
  nobody shares.
- **The catalog's draft writes, fixed this round:**
  - By turns no longer leaves a shared draft our check refuses.
  - A salary cap's or stock market's prices stay across ways.
  - A hat stays a hat when shared.
  - Leaving bids for shared ends the bidding (or the game read as a salary cap).
  - An auction is fitted to the cast like any draft nobody shares, keeping its bids (BACKLOG 405).
  - The engine's message says "A shared draft", not "An shared".
