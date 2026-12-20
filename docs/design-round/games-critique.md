# A game's page by type (piece 6): Impeccable's critique, 2026-12-19

Method: dual-agent (A: a design review of the frames, the walk records, the code and the round · B: the detector plus a static check of
DESIGN.md's rules on the code). The built page is `.ui-atlas/stories/games-after/` (g-alex, g-casey), today's page is `games-before/`,
both 390 x 844. No browser overlay: no server runs this worktree (:3000 to :3005 are closed; :3013 is the main checkout's, and it
returns 500). No snapshot in `.impeccable/critique/`: this run writes only this doc.

**Scores: today's 20/40 (Acceptable), the built page's 28/40 (Good).** None of the findings is P0. Four are P1.

| # | Heuristic | Today | Built | What holds the built page back |
|---|---|---|---|---|
| 1 | Status | 2 | 3 | The pool's due state has no present mark on its own tab: no dot, no yellow (15). A swap waits for the server, then the rows jump (07) |
| 2 | Real world | 2 | 3 | Casey, the newcomer, still gets "Lineup · points" (g-casey 04). Ori's "Last time" reads as his last episode (16). "+3" by YOU reads as points (14) |
| 3 | Control | 2 | 3 | Undo covers the swap and the pick, but only for about 4.5 s. After that a first pick can't be cleared: its face does nothing when tapped again |
| 4 | Consistency | 2 | 3 | Faces are named on My pick but not on Scores or the pool's grid. The lineup's toast says "Undo", the pool's "Back to Eric". Nudge is the one round pill |
| 5 | Error prevention | 2 | 3 | A tap saves at once in a grid of 13 faces; Undo covers it. A replacement owed shows two yellows (issue 1) |
| 6 | Recognition | 2 | 3 | The grid's outline lost its legend and now marks 13 of 20 squares (12). "Who's safe" left My pick and Castaways doesn't open on it yet |
| 7 | Efficiency | 2 | 3 | A swap is 2 taps, not 4, and the suggestion does it in 1. A pick is 1 tap, not 2 |
| 8 | Minimal | 1 | 3 | The lineup's first view is 98 words against 80 (88 today). Three outlined Nudges outrank the streaks (20) |
| 9 | Recovery | 2 | 2 | Errors read "Not saved: " plus the server's raw text. No failure was shot |
| 10 | Help | 3 | 2 | Every legend went, including the one mark that needed it (the outline). The kind line reaches Alex but not Casey |

**Specificity.** Authored for this product.
- The pool's faces sit under their tribes, with the tribe's colour under each photo, and "Used Ep 4" on the face itself.
- "Start Ori, bench Cristian" names the move in the show's own names.
- The title sits over the show's art in Prime Time's italic caps; yours is the white rule everywhere.
- The one generic part is Castaways: a stat table with dropdowns, the same as any fantasy app's.

**Detector:** 0 findings on the touched files (league-page, game-page-parts, dock, people-look, stat-table, game-title, and the ui parts
they use), exit 0, the same with `--no-config`. One advisory, and it's real: the toast's bounce easing (`toast.tsx:89`,
`cubic-bezier(.34,1.45,.64,1)`) against DESIGN.md's "No bounce". On all of `src/new/show`, one more: `#000` in
`live-cast-card.tsx:127`, a false positive (a mask's alpha, never a colour). The detector doesn't resolve Tailwind sizes or this
project's colour rules, so B's static pass did that (below).

**What the build fixed:**
- Every first view but one is inside its budget (table below). Scores fell from 113 words to 71, My pick from 84 to 61.
- A pick is one tap on a face, a swap two taps in place, both with Undo. No sheet.
- No frame shows two yellows. The suggestion is outlined, never yellow, and leaves once taken.
- The YOU plate and the stat table's chips are the lift with the ink's top rule, not white blocks.
- The rule, the sort line, the Pick/Stats toggle, "0×", "3 more", "vs you ›", "nothing that scores", the tap sentence and the legends are gone.

| First view | Today | Built | Budget (games-pfd.md) |
|---|---|---|---|
| Lineup, My team (set) | 88 | **98** | 80: over by 18 |
| Lineup, Scores | 113 | 71 | 85 |
| Lineup, Standings | 120 | 95 | 100 |
| Lineup, Castaways | 89 | 90 | 90 |
| Pool, My pick (due) | 84 | 61 | 65 |
| Pool, picked | 84 | 70 | 65 (63 without the toast) |
| Pool, Picks | 60 | 64 | 65 |
| Pool, Standings | 82 | 68 | 70 |
| Casey, lineup / pool (Join) | 42 / 42 | 39 / **47** | 45 |

## Priority issues (built page)
1. **[P1] Two yellows when a replacement is owed.** The new in-place "Start Jelly, Eric and Cristian" (`league-page.tsx:933`) is yellow
   whatever `owesNow` says. The old button checked it (`:945`). With a full lineup, Waivers' "Replace X" is yellow too
   (`league-moments.tsx:849-850`, `fillNow` false). *Fix:* the in-place button takes the same test as the old one: yellow only when
   `!owesNow`, else `bg-secondary`.
2. **[P1] Casey, the one person the kind line is for, doesn't get it; and her Scores rows open a sheet that's wrong.**
   - Her lineup header says "Lineup · points" (g-casey 04). `playsLine` needs `wg.lineup` (`league-page.tsx:262`), and a watcher has
     none (`game-view.ts:549`: `seat && …`). *Fix:* take the starter count from the game (its rules or `slotPlan`), not the seat.
   - Every Scores row now shows her a chevron: the `gl.you` gate went (`league-page.tsx:1293`). It opens "You and Sam · They aren't in
     this game as far as you've seen", wrong on both counts (g-casey 11). *Fix:* put the gate back (or open that person's season).
3. **[P1] The lineup's first view is 98 words against 80** (04; 88 today). The new words: the kind line (+5), "more points lately" (3)
   and Side bets' "Ep 4: you called 1 of 1 right" (8). *Fix:* drop Side bets' result line from this view, drop "more points lately",
   and draw a zero spark as a dash without "0 Ep 5". That makes about 78, kind line kept. Choice A asks whether it stays.
4. **[P1] Faces without names.** DESIGN.md says a face sits with its name, and PFD's R3 calls it settled.
   - Scores' starters: a 34 px face at 8 px corners and a number (`league-page.tsx:1302`). The why lines now skip zero scorers
     (`:1320`), so a starter on 0 is named nowhere. A screen reader hears "Sam, +4.5, +1, 0, +5.5".
   - The pool's grid squares on Standings (20), and Your season's face (`league-page.tsx:1137`, "Ep 5" only).
   - *Fix:* shape §6's cell: a 28 px face at 2 px corners, the first name under it in 11 px condensed caps, the points under that.
     Grid squares get the name, or at least an aria-label.
5. **[P2] The swap is invisible to a screen reader and drops focus.**
   - The row buttons are named only Swap, Start, Bench or Cancel (`league-page.tsx:816`); several share a name.
   - A lifted row is only `data-lifted` (`:799`): no aria-pressed, nothing announced.
   - After the save, focus is lost: the focused button goes `disabled={busy}`, and the row remounts in the other list.
   - The toast's Undo hides itself while focused (`toast.tsx:111-114`).
   - *Fix:* each label names the trade ("Bench Cristian, start Ori"), aria-pressed on the lifted row's button, a polite live line for
     the lift, focus to the moved row's button after the save, and the toast stays while its Undo has focus.
6. **[P2] The pool's head misses two of shape's promises** (15).
   - "Pick who stays in Ep 6" has no chyron dot while due (`MineHead`, `league-page.tsx:691`). With the tab's dot hidden on its own
     tab, the due state is words only (R4).
   - The plate wraps "with Riley and / Sam" at 390 (shape §6 named this break).
   - *Fix:* the 8 px chyron-line dot before the head while due; "with 2 others" when the names won't fit on one line.
7. **[P2] Nudge is the loudest thing on Standings** (20). Three round pills with a 1.5 px ring (`league-page.tsx:1990-1996`) beside the
   streaks. R13 rules outlined Nudges out, and round is for dots. *Fix:* shape §4's quiet action: a 14 px bell, 13 px muted words, no
   ring, a 44 px target.
8. **[P2] A used face is a dead tap, and one state has two names.** The face is `disabled` (`dock.tsx:1695`), so a tap answers nothing
   (the human guards: every tap answers at once). Ori reads "Last time" (`:1687`) where every other used face reads "Used Ep N".
   *Fix:* "Used Ep 5" for every reason; the tap is choice B.
9. **[P3] Polish.**
   - The toast's bounce easing (`toast.tsx:89`): use the house ease-out `cubic-bezier(.16,1,.3,1)`.
   - The lineup's toast says "Undo" (`league-page.tsx:761`). Say where it goes back to, like the pool's "Back to Eric".
   - Picks' foot "everyone's picks show when it locks" (`league-page.tsx:1386`): "Picks show when it locks" (R1's five words).
   - Your season's ✕ on a lost pick is red with `text-white` (`league-page.tsx:1138`). The commit's own rule: never red for a lost
     streak. Make it the quiet tag, with the live-foreground token if red stays.
   - The grid's outline, its legend gone, marks 13 of 20 squares (12). Outline a column's best only when one square is best alone.
   - Game tabs are 36 px (`league-page.tsx:153`) and the header's buttons 40 px (`:186`, its comment says 44). Give both 44 px hit areas.
   - Explaining sentences left: "Your 3 starters score Ep 5. The bench scores nothing." (`:856`) and "Change your captain in Edit
     lineup." (`:925`).
   - Castaways: "Per episode" is clipped at the column's head (14); "+3" by YOU needs to read as people, not points.
   - Scores' chevron sits right after the name. Put it at the row's end, like every other door.

## DESIGN.md rules
- **Pass:**
  - One yellow on every frame shot. The due dot shows only off its own tab (`league-page.tsx:157`). Night tags are quiet (`:1209`).
  - Yours is white and only yours: the plate's rule, your Scores row's rule, the grid's white You, "Your pick" on the lift.
  - No white blocks in the touched parts: YOU (`people-look.tsx:127`) and the stat chips (`stat-table.tsx:528, 551, 599`) are the lift.
  - Targets: pool faces about 76 px, the row actions 44 x 76, the suggestion 44, Your season 56, the toast's Undo 44 with its inset.
  - The toast is `role=status`, polite, and still under reduced motion.
- **Breaks:**
  - Two yellows with a replacement owed: issue 1.
  - Other yellows that can stack with the lineup's: BehindAlert's tint plus its button (`league-page.tsx:434`, and `bg-chyron/10` is a
    yellow tint, which Fill Not Line rules out), and the due side panels' yellow ring and button (twist `:631`, finale, pair slot, draft
    in `league-moments.tsx`). Older, but this page shows them.
  - White left in reach of this page: the stat table's chosen pick ring (`stat-table.tsx:368`), the parlay ×2 square
    (`league-page.tsx:573`), `TONE.you` (`game-page-parts.tsx:139`).
  - A tick means four things: stayed or right (Your season, Picks, the grid), saved (the toast), sent ("Nudged"), chosen (the stat
    table's ring, the pool sheet's plates). The same pick is "Your pick" on the page and a green tick in the sheet.
  - Faces without names: issue 4. Targets under 44 px: game tabs, header buttons, the open spot's "Start X" (32 px, `:868`).
  - Connected groups: the stat table's chip rows are separate tiles (`stat-table.tsx:519-531, 549-551, 597-599`); two or three options
    should be one Segmented.
  - Corners over 4 px in touched code: Set your lineup at 10 px (`league-page.tsx:945`), the open spot's squares at 8 px, Scores' faces at 8 px.
  - No focus-visible style on the faces or the row actions: the browser's outline at half yellow, not the ink DESIGN.md names.

## Persona red flags
- **Jordan (literal first-timer):** "Last time" reads as Ori leaving. "+3" by YOU reads as points. The outline has no key. "Only one"
  is a bare tag. As a watcher, "Lineup · points" tells him nothing.
- **Casey (one thumb):** a tap saves at once, then about 4.5 s of Undo. A first pick can't be cleared after that. Her Scores chevrons
  lead to a sheet that says nothing true. The row actions sit at the right edge, good for her thumb.
- **Sam (screen reader):** Scores' faces are alt="", so rows read as numbers. A lift announces nothing; Bench doesn't name the trade.
  Focus drops after a swap. Used faces are disabled, so focus skips them and he never hears who's used.
- **Joanna (forgets):** on a set lineup the only button that looks like a task is the outlined "Start Ori, bench Cristian". It can read
  as unfinished business. The pool shows her no mark that a pick is due.
- **Andrew (drives by):** the lineup's plate fits one line; the pool's wraps.

## The user's choices
A. **The kind line** ("Start 3 each episode · most points wins").
   - Always: it orients Joanna when she's forgotten the rules, at 5 to 7 words on every visit.
   - Newcomers only (watchers, and a player before their first result): the budget has room to spare; a veteran has Rules one tap away.
B. **Tapping a used face.**
   - Silent, as built: calm and wordless, but a tap that does nothing.
   - A quiet toast "Used in Ep 4": every tap answers, at the cost of one more toast in a grid people tap fast.

## What one batch should take now
Issues 1, 2, 3 (without choice A), 4, 5, 6, 7, the label half of 8, and 9's small ones (the bounce, the toast's label, Picks' foot, the
red ✕, the outline, the 44 px hit areas, the two sentences). Leave for later: the swap's optimistic move and FLIP (BACKLOG 575),
Castaways opening on the pool's Picks (575), the stat table's connected groups and white ring (a stat table piece), the older yellow
stacks (a pass of their own).

Not yet shot (story gaps): the lineup while due (the piece's one yellow, its "Start these 3" fallback, a swap while due); a changed pick
("Back to Eric"), a used face tapped, a failed save; the pool after the merge, with 18 still in, with lives, out, all used, blind; an open
spot, a voted-out starter, a captain lineup; behind on watching, before Ep 1, the game over, a couch of 7 or more; Casey after joining;
Studio (light), reduced motion, large text. Slow load: only the pool was filmed (10 s of skeleton, the same as today); the lineup wasn't.
Questions skipped: run as the design round's check step (no user in the loop); the choices above go to the user.
