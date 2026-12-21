## The finished pool's page: the shape (lane 7, part 8)

Impeccable `shape`, inside Prime Time (DESIGN.md; the incumbent world, refinement), on l7-p8-page-intent.md's structure and
l7-p8-page-pfd.md's R1 to R5. No human in the loop to confirm: assumptions are marked.

1. **Job and audience (Operate):** a pool's player looking back once it's over (end or archived), on a phone. Grandma wants the
   faces she trusted and whether they stayed; the data lover every night, the misses, and what each extra did.
2. **Outcome and proof:** Final answers "how did my picking go, and what saved me?" in one card under the season chart: the
   summary line is the answer; the nights are the proof; the extras are the why. The numbers are the ladder's (R5).
3. **Direction:** a "Your picks" card (the chart's card: `bg-card`, `rounded-[4px]`, `p-3.5`), `type-head` heading, one `text-detail`
   muted summary, then a 7-column grid of nights, then the extras as plain rows under a hairline. The focal moment is the grid's
   crosses: the few nights that went wrong stand out by shape (a cross badge) among ticks (R1). No new colour: the badges are
   YourSeason's (tick on `bg-good`, cross on the quiet tag; red stays for leaving).
4. **Scope:** Final once over, for every pick game (`page.main` ladder or picks): W2, W6, W7 and anything sharing them. Untouched: the
   ladder's order, the chart, Picks/Scores tabs (but one sentence), the end card. Words fixed on the way (intent's table): "Last one
   standing" over a lives pool's winner once over; an out row says its episode once (the chip); "13 in a row, to the end"; a night
   nobody picked says "Nobody picked for Ep 13"; Castaways' "Whole season" once over; a repeat pool's "Last Ep 13" (never "Used").
5. **States and ranges:** 1 to 30 nights (rows of seven: 13 is two rows, 30 is five); a night without a pick ("No pick", an empty
   outlined square); a second pick (a 20 px face on the first's top-left corner); two picks a night (two 24 px faces, the night's
   points under them, "×2" on a doubled night); someone out early (their nights stop where they went out); a watcher sees nothing.
   Extras: only those the game has (facts.mulligans, facts.buyback, a second pick seen in the picks), each said even when unused.
6. **Interaction:** each night is a button opening the castaway's sheet at that episode (as the chart's cells do), 44 px tall at least
   with its number and name; focus ring the app's. The extras are text (nothing to open).
7. **Constraints:** type roles only (`type-head`, `text-detail`, `type-caption` for the episode numbers, `text-badge` for names;
   no new hand-typed text-[Npx]); first names whole (`truncate` only past the cell, which fits "Sharonda" at 11 px in 44 px:
   assumption, checked on the frames); faces ≤ 34 px so the ladder's 34 px faces with names stay the first read (R2).

**Assumptions (no one to confirm):** the summary counts castaways never picked rather than naming them; extras unused say "not used"
rather than hiding (the data lover's "when each was spent" reads both).
