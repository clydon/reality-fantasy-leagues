# Round e3p: shape (Impeccable)

Mode: **Operate**. Refinement in the committed world (DESIGN.md, Lower Third): one new component, the rest ride on existing parts.

**The tally (`src/new/ui/tally.tsx`, BACKLOG 455).** A row of a game's own resources as figures. Hearts are drawn glyphs (lucide
`Heart`): held = filled `currentColor` (foreground), lost = outline at 40% muted; never red, never yellow (one yellow a screen). The
buyback is a token (lucide `RotateCcw` in a 1px ring): open = foreground ring, used = filled muted with `Ep N`, closed = struck,
muted. The streak is a tabular number (`type-num`) with `in a row` in caption type. Sizes: `sm` 12px glyphs (rows), `md` 16px
(header, pick), `lg` 28px (reveal, Final). Gap 2px between hearts, 8px between items. Screen readers get one sentence (`1 of 2
lives left, buyback used in Ep 5, 4 in a row`). The reveal's change: the lost heart scales 1 → 1.25 → 1 and drains to outline over
600ms (ease-out-expo), `prefers-reduced-motion`: a crossfade. Items for later games (bank, cash and worth, budget, distance) render
as a number with its unit word; the component's API takes them now so each game adds a row, not a component.

**Where it rides:** standings rows (the `sm` tally replaces the five pips and the unlabelled big number; out rows show an `Out Ep N`
plate in the number's place), the game page header line (`md`, after `Still in`), the pick card's lock line (`md`), the out card
(`md` for each Still standing row), the reveal's pool slide (`lg`), Tonight's game row (`sm`). Final's podium captions carry the exit
in caption type under each name.

**Words** (one source, `src/lib/game/pool-words.ts`): standing, lasted, the exit, the buyback's state, the how line, the finish line.
Every surface reads these, so the place and champion rules can't disagree (R5).
