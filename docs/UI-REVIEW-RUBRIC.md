# The UI review rubric

One rubric for every review of real screens: E2's games as made, E3's games at their marks, any story's shots. The packer
(`scripts/dev-test/ui-review.js`) groups a run's shots and writes each group's manifest; a reviewer reads one group against this page
and writes one verdict file in the shape below. The user, 2026-12-08: judge "the UI both as a presentation (intuitive and exciting,
feels like a proper production-ready app controls) and functionality", and "our test need to determine objectively if the game works,
then subjectively if it plays well thru the ui".

The objective verdict (does the game work: pass or fail, by script) is never this page's. This page is the subjective one, in two
parts kept apart, so a screen that works but looks unfinished, or looks finished but misleads, reads as exactly that.

## How to look (the user, 2026-12-10)

- **Two views of every page:** the **first view** (the phone's first screen at 390 × 844, no scrolling: what's noticed first, what's
  missing from it that a person needs to act or to know where they stand) and the **whole page** (everything below the fold, judged as
  a person who scrolls). The packs carry both (`…-full` frames).
- **Every surface a game touches, not only its page** (the user, 2026-12-10): Tonight (its strip, its rows, the Seen-it ask), the
  quick actions (Your moves, the move sheet the strip opens), the reveal and its recap screens, the Games tab, the game page and its
  sheets, and notifications (docs/UI-REVIEW-MAP.md's list). Each gets its verdicts and may get its redesign.
- **The reveal for every seat** (the user, 2026-12-10): not only the playing seat's: at every mark each seat's latest watched
  episode is replayed as it would play for them (the pack's `replay` frames: behind, out, bought back, a computer player's rival).
  Does each seat's reveal tell their own night (their pick, their lives, where it leaves them) and end on their next move?
- **The watch along** (the user, 2026-12-10): how the game appears while the episode airs (the pack's `watch` frames): is the
  seat's move, its stake (lives, a bank) and what tonight decides there without leaving the show, and does it stay out of the way of
  watching?
- **Start a game as a flow** (the user, 2026-12-10): the sheet as it opens, the game chosen, each row opened, the setup whole and
  where Start lands (the pack's `made` frames): can someone make this game without knowing its rules first, does the setup say the
  game's rules and its ledger (lives, a buyback, a bank) before it starts, and does it land where the game begins?
- **Notifications and pushes as words** (the user, 2026-12-10): each seat's notifications between marks are in the pack (`pushes`).
  Judge them like a screen: does each reach the archetype who needs it, before the deadline, in the app's words (the same lock, the
  same move), never giving away an episode the person hasn't seen, never noise (too many, or for nothing to do)?
- **Expansive redesigns are welcome.** A verdict may propose new sections, new screens or new ways to show the data (a structural
  change, not only a repaint: docs/DESIGN-PROCESS.md's structural lens), whenever that's what makes the page intuitive and beautiful,
  never tacky or gimmicky.
- **A working playthrough comes first.** Full functionality (every move playable, every rule kept, every promise true) outranks any
  redesign: a broken or false screen is raised before a design idea, and a redesign never trades away a working move.

## Each screen gets two verdicts

**1. Works for a person** (*as intended · needs a change · broken*)
- **What to do now:** can someone tell what to do, how, and by when, from wherever they are (Tonight's strip, the game page, the Games
  tab)? Is a move that's waiting obvious, and one that's done confirmed? How many taps?
- **The game as its rules work:** lives as lives, a streak as a streak, head to head as this week's opponent and a record, a race as
  distance to the line, a bank as a balance, knockouts as who's out and when, a stage as where you are in the season. Can you see why
  your score is what it is?
- **The game's economy closes (the user, 2026-12-10: "nothing tells us what our point balance is nor how to get points"):** for
  every currency the screen names (points, lives, a buyback, mulligans, a bank, cash and worth, a budget, a streak): is its balance
  shown where the decision is made, is it said how it's earned and what spends it (and whether a spend is the player's choice or
  happens to them), and what happens at zero? A cost or a reward with no balance beside it, or a currency with no way to earn it on
  screen, is *needs a change*; an automatic spend worded as an offer ("Buy back once for 1 point" for a buyback the game makes for
  you) is *broken*.
- **Context and comparison:** does each player get everything they need to understand where the game stands for them, and, where it's
  a competition, how they compare (their matchup, the gap to the leader, who's still alive, what others picked once shown)?
- **Words that agree:** do this screen's words agree with each other and with the other screens (a lock time, a count, who's told)? A
  promise the game doesn't keep is *broken*.
- **The human guards:** a mis-tap or Back costs nothing; a double tap does one thing; every tap answers at once.
- **Alone and with bots:** solo, does it still read as a game (standings of one, a score against what?); with bots, do their moves and
  places read as players'?

**2. Feels finished** (*production-ready · close · rough*)
- **Intuitive:** the one thing first (the lay of the land test), Joanna and Andrew on instinct, Conor finding the numbers beside the
  decision (the busy test; docs/DESIGN-ROUND-PACKET.md).
- **Exciting:** does it feel like the show and the game, with something to look forward to, or like a form? Motion and pictures that
  carry the game, not decoration.
- **Production-grade controls:** controls look and behave like a shipped app's (steppers, segments, sheets, toasts), sized for a thumb,
  nothing clipped, overlapping or misaligned at 390, no placeholder words, no debug, no empty boxes.
- **One system:** the design system's type, colour and spacing (UX direction A, Lower Third); cards on a sheet as the mock draws them.

## A verdict file

`<group>.json` beside the group's manifest:

```json
{
  "group": "pool",
  "screens": [
    {
      "shot": "win.standing/3-game.jpg",
      "screen": "game page",
      "works": "needs a change",
      "finished": "close",
      "notes": [
        { "lens": "context", "what": "1st of 1 before anyone else has joined reads as a result", "change": "say who's in and who's still to join until the first lock", "kind": "works" }
      ]
    }
  ],
  "summary": "one or two sentences for the group"
}
```

`works`: as intended · needs a change · broken. `finished`: production-ready · close · rough. A note's `kind` is `works` or
`finished`; `change` names the screen and the change, never a fix made on the spot. `ui-review.js report` merges the files into the
design list (by screen, then by how many groups ask for the same change) for the next design round (docs/UI-REVIEW-MAP.md's screens).
