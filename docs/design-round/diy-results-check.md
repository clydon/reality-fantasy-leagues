# The DIY results round: the check (once), and what was fixed

On the built parts at 390 (`scripts/dev-test/story-diy-results.js`: 33 frames from `/welcome/diy-results`, the real results
card, Get the results sheet and return page on made-up states). One look, one batch of fixes, one confirming look
(docs/DESIGN-PROCESS.md). Story: https://claude.ai/artifact/TKUMU7xVC7DBBX44kRduBy.

## Against the first-view requirements

| | Holds? | Seen in |
|---|---|---|
| R1 the card's three conditions told apart by shape; the episode the largest words | Yes on the card. **Not yet judged on Tonight**: the card isn't placed there | every card frame |
| R2 one yellow, only when she can act and nothing's coming | Yes: yellow in nothing, offered, who, flagged, split, final-near; an outline in getting, bot, all, unwatched, couch, changed | cards 01 to 18 |
| R3 three short lines and one button; one instruction on return | Yes | sheets 20, 22, 23 |
| R4 one height, changed in place | Yes: 304 px in all 19 states (the script fails if they differ) | the script's PASS line |
| R5 who brought it on the second line; Undo and Something wrong? quiet, last row; no names in the carrying | Yes | cards 07, 08; sheets; the return page |

## Found in the first look, fixed in one batch

- "Who went home" wrapped under its stage and pushed that column's line down: the stage reads `Went home`.
- The card's quiet action said only `I watched it`: it says what the tap does, `I watched it: tap who went home`.
- The drawing of ChatGPT's Continue link sat on the line above it.
- The first card height (321 px) came down to 304 px with the stage label on one line.

## Left open (listed, not chased)

- The quiet row is empty in six states (someone's getting them, unwatched, changed, ...): it holds the height and reads a
  little hollow.
- One-line titles sit low in their two-line slot, so the card's top looks deeper than its sides in those states.
- The faces picker's one-tap confirm isn't built; the card isn't on Tonight; nothing is wired (PLAN-diy.md, the build's steps 2
  to 8). The second walk waits for that.
- No unit tests yet for `src/lib/game/results-card.ts` (pure: each state's words).
