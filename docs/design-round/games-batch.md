# A game's page by type (piece 6): the check's one batch, 2026-12-19

The three checks of the built page (Impeccable's [games-critique.md](games-critique.md), PFD's [games-pfd-eval.md](games-pfd-eval.md),
the [cold read](games-cold-read.md)) merged into one list and fixed in one pass, then walked once with route g as alex and casey
(`.ui-atlas/stories/games-after2/`, `g-alex`, `g-casey`, 390 x 844). Already done before the batch: the watcher's kind line from the
game's own slot count (`playsLine`) and a watcher's "vs you" door opening that person's season (`game-sheets.tsx` `Level`).

## The fixes

Who asked: **C** the critique (P1 to P3), **P** PFD's findings 1 to 12, **R** the cold read's "worth one batch now" 1 to 12.

| # | Fix | Where | Asked by |
|---|---|---|---|
| 1 | Scores' starters: a 28px face at 2px corners, the first name under it in 11px condensed caps, the points under that, in 40px cells | league-page.tsx `BoxBody` | C P1 4, P 1 |
| 2 | Picks' pickers: each face with the first name under it; yours says "You" | `PickedBody` | C P1 4, P 1 and 9, R 10 |
| 3 | The pool grid on Standings: the pick's first name under its face, cut to the square ("CART…"); the square's label names the pick and how it went | game-page-parts.tsx `SeasonGrid`, `Tile` | C P1 4, P 1 |
| 4 | The pool's due head led by the 8px `chyron-line` dot ("● Pick who stays in Ep 6"); it goes once the pick is made | `MineHead` (`dot`), `PickEntry` | C P2 6, P 2 |
| 5 | My team under 80 words: each row says only the season's points ("7.5 pts"; "· +1 Ep 5" and "0 Ep 5" cut), the suggestion without "more points lately" | `LineupEntry` | C P1 3, P 3, R 7 |
| 6 | The pool plate: "with 2 others" when the names would wrap it (measured once laid out) | `YourLine` | C P2 6, P 6 |
| 7 | "All set · locks Wed 8:00 PM": "All set" in the ink, the lock muted | `LineupEntry`'s head | P 7, R 8 |
| 8 | The grid's outline only on a column's best while fewer than half the rows share it (a tied column marks nothing); tiles at 2px corners | `SeasonGrid` (`lone`), `Tile` | C P3, P 8, R 4 |
| 9 | Nudge a quiet text action: the 14px bell and 13px bold muted words, no ring, 32px drawn in a 44px target | `Ladder` | C P2 7, P 9 |
| 10 | "Last time" becomes "Picked Ep 5" (every place a pool's used face is named); "Used Ep N" stays. The face's caption in condensed caps so it fits | dock.tsx (four places), `PageFaces` | C P2 8, P 10, R 9 |
| 11 | The white top rule only on a seat's own plate (a watcher's plate, and the waiting line for a watcher, have none) | `YourLine`, `WaitingLine` | P 11 |
| 12 | Castaways' "Per episode" head whole: the heads keep their columns' full width (the names lend only on the rows) | stat-table.tsx (`headGrid`) | C P3, P 12, R 12 |
| 13 | Castaways' holders: "Everyone" when every player holds the castaway; "+2 more", never a bare "+3"; where one name and "+2 more" can't fit, "3 players" (never a plate cut mid-word) | people-look.tsx `Plates`, `MorePlate`; stat-table.tsx passes `of` and the room less the tribe square | R 3, C P3 |
| 14 | "Only Sam started Jenna · +4.5" as one sentence, no ONLY ONE tag (`Awards` draws a tag only when there is one) | `BoxBody`, `Awards` | R 5 |
| 15 | "Level" becomes "Tied" in You and them | league-sheets.tsx | R 6 |
| 16 | "Alex and 2 others lead · streak of 5" (a streak's bare "on 5"); "Ori +2 on your bench" for "Bench · Ori +2" | glance.ts, `BoxBody` | R 11, R 12 |
| 17 | One yellow while a replacement is owed: the in-place "Start Jelly, Eric and Cristian" is yellow only when nothing is owed (the old button's test), else grey | `LineupEntry` | C P1 1 |
| 18 | The swap for a screen reader: each row button names the trade ("Start Ori, bench Cristian", "Bench Jelly, start Ori", "Swap Cristian out", "Cancel the swap: Ori stays on the bench"); `aria-pressed` on the lifted row's button; a polite live line ("Ori picked to start · choose who sits"); focus to the moved row's button after the save; a 2px ink focus ring on the row buttons and the pool's faces | `LineupEntry`, dock.tsx `PageFaces` | C P2 5 |
| 19 | The toast stays while its button has focus, and goes 2s after focus leaves; house ease-out `cubic-bezier(.16,1,.3,1)` for the bounce; a focus ring on its button | ui/toast.tsx | C P2 5, C P3 |
| 20 | The lineup toast's button says where it goes back to: "Back to Cristian" (a swap, the suggestion), "Bench Ori" (an open spot filled); none when the save only set the lineup as shown (Undo had nothing to put back) | `setStarters` | C P3 |
| 21 | Picks' foot: "Ep 6: 0 of 4 have picked · Picks show when it locks" | `PickedBody` | C P3 |
| 22 | Your season's lost pick: the quiet tag's cross, never red; the face with its name ("Ori · Ep 5") | `YourSeason` | C P3, C P1 4 |
| 23 | 44px targets: the game tabs (36px drawn) and the header's buttons (40px drawn) by their hit areas, the open spot's "Start X" (32px drawn) | `LeaguePage`'s tab strip, `BAR_BTN`, the open spot | C P3 |
| 24 | The two explaining sentences gone: "Your 3 starters score Ep 5. The bench scores nothing." and "Change your captain in Edit lineup." | `LineupEntry` | C P3 |
| 25 | Scores' chevron at the row's end, after the total (shape §6) | `BoxBody` | C P3 |
| 26 | Corners: the open spot's squares, Picks' castaway faces and Set your lineup at 2 to 3px | `LineupEntry`, `PickedBody` | C (DESIGN.md breaks) |

**The critique's two choices, made one way each (the user's to overturn).** A: the kind line always shows (as built). B: a used face stays
silent and disabled; it says "Picked Ep 5" or "Used Ep 3".

**The walker:** route g's lineup Undo step looked for a button named "Undo" only; it now takes "Back to …" and "Put it back" as well
(scripts/dev-test/redesign-map-walk.js). Before that, the first walk left alex's Ep 6 lineup swapped; it was put back through the real
route (Jelly, Eric and Cristian, as the world has it).

## Left, and why

- **Side bets' result line in My team's first view** (the critique's third cut): 77 to 81 words without it, inside the budget; Side bets' name is another piece.
- **The swap's optimistic move and FLIP, the pick's motion, Castaways opening on the pool's Picks:** BACKLOG 575, a later step.
- **A used face's quiet toast:** choice B was made the silent way.
- **The stat table's connected chip groups and its white pick ring, the older yellow stacks** (BehindAlert's tint, the due side panels' ring and button), the parlay's ×2 square, `TONE.you`: their own pieces, as the critique says.
- **The tab's due dot over "MY PICK"'s K** (shape §6): not in the checks' batch; it stays absolute.
- **Tribe order leaving Sharonda alone on a row** (PFD 13): Intent's question.
- **Out of scope by the brief:** the Join card's words, Jelly's sheet, Side bets' name, the Games tab card, Nudge's who-may-nudge.

## First views, before the batch and after (route g's JSON)

Before is `games-after/` (the built page); after is `games-after2/`. Alex's after numbers for My team and the pool are from the first
walk, before the lead's watch-along walk (route l) left Ep 6 aired: its put-back step stopped on `column "settings" can only be
updated to DEFAULT`, so the confirming walk's frames 04 to 18 show "until you start watching" and the pool's "Have you started
watching?" gate (77 words each). The batch's own fixes look the same in both.

| First view | Budget | Before | After |
|---|---|---|---|
| Alex, lineup, My team (set) | 80 | 98 | **81** |
| Alex, Scores | 85 | 71 | 84 |
| Alex, Standings | 100 | 95 | 95 |
| Alex, Castaways | 90 | 90 | 88 |
| Alex, pool, My pick (due) | 65 | 61 | 61 |
| Alex, pool, picked | 65 | 70 | 70 |
| Alex, pool, Picks | 65 | 64 | 66 |
| Alex, pool, Standings | 70 | 68 | **87** (the grid's names) |
| Casey, lineup / pool (Join) | 45 | 39 / 47 | 44 / 48 |
| Casey, Scores | 85 | 52 | 68 |

**Alex, My team.** Before: *Ep 6 · your lineup · Set · Locks Wed 8:00 PM · Starting · Jelly Loblack · 7.5 pts · 0 Ep 5 · Swap · Eric
Macksoud · 8.5 pts · +1 Ep 5 · Swap · Cristian Chavez · 4.5 pts · 0 Ep 5 · Swap · Bench · Devin Way · 0 pts · 0 Ep 5 · Start · Ori Jean
Charles · 6.5 pts · +2 Ep 5 · Start · Start Ori, bench Cristian · more points lately · Side bets · Ep 4: you called 1 of 1 right.* After:
*Ep 6 · your lineup · All set · locks Wed 8:00 PM · Starting · Jelly Loblack · 7.5 pts · Swap · Eric Macksoud · 8.5 pts · Swap · Cristian
Chavez · 4.5 pts · Swap · Bench · Devin Way · 0 pts · Start · Ori Jean Charles · 6.5 pts · Start · Start Ori, bench Cristian · Side bets ·
Ep 4: you called 1 of 1 right.* (The header in both: *Lineup League · Start 3 each episode · most points wins · Tied 2nd · 21 pts · 1 pt
to catch Jordan.*)

**Alex, Scores.** Before: *Ep 5 · Final · Only one · Sam started Jenna +4.5 · 1 · Sam · +4.5 · +1 · 0 · +5.5 · 2 · Riley · +2 · +1 · 0 ·
+3 · 3 · Jordan · +1 · 0 · 0 · +1 · 3 · You · +1 · 0 · 0 · +1 · Eric · +1 · Went on a journey · Bench · Ori +2.* After: *Ep 5 · Final ·
Only Sam started Jenna · +4.5 · 1 · Sam · Jenna +4.5 · Eric +1 · Jelly 0 · +5.5 · 2 · Riley · Ori +2 · Eric +1 · Jelly 0 · +3 · 3 · Jordan ·
Eric +1 · Cristian 0 · Jelly 0 · +1 · 3 · You · Eric +1 · Cristian 0 · Jelly 0 · +1 · Eric +1 Went on a journey · Ori +2 on your bench.*

**Alex, Standings.** The same words before and after (95); what changed is drawn: the outline marks only Jordan's +8.5 in Ep 4 and Sam's
+5.5 in Ep 5, never the tied columns of Ep 1 to 3.

**Alex, the pool (due).** Before: *Tied 1st · best streak 5 · with Riley and Sam · … · Pick who stays in Ep 6 · Locks Wed 8:00 PM · Dina ·
Cristian · Used Ep 4 · Eric · Kristin · Maggie · Used Ep 3 · Sharonda · Toka · Danny · Jelly · Used Ep 2 · Lewis · Mike · Savu.* After:
*Tied 1st · best streak 5 · with 2 others · … · ● Pick who stays in Ep 6 · Locks Wed 8:00 PM · Dina · Cristian · Used Ep 4 · Eric · Kristin ·
Maggie · Used Ep 3 · Sharonda · Toka · Danny · Jelly · Used Ep 2 · Lewis · Mike · Savu · Ori.* Further down, Ori says *Picked Ep 5* and
Your season *Ori · Ep 5*.

**Alex, the pool's Standings.** Before: *Best streak · 1 · You · 5 · 1 · Riley · Nudge · 5 · 1 · Sam · Nudge · 5 · 4 · Jordan · Run ended
Ep 5 · Nudge · 4 · You · Riley · Sam · Jordan · 1 · 2 · 3 · 4 · 5 · Ep 6 · Due · – · – · – · Streak · 5 · 5 · 5 · 4.* After: the same
ladder (Nudge now quiet words), and the grid's squares each with the pick's name: *You · Carter · Jelly · Maggie · Cristian · Ori · Due
… Riley · Devin · Maggie · Sharonda · Mike · Eric · – …* That is the 17 words over the 70: the user asked for every face named; the
grid's 33px squares can only cut the names, so the cut stays games-pfd's named gap.

**Casey.** Her plates have no white rule; the pool's reads *Alex and 2 others lead · streak of 5*; her lineup's *Start 3 each episode ·
most points wins*; Castaways says *Everyone*, *Sam*, *2 players* and *3 players* where she holds none.

## Noticed, left alone

- The world after the lead's route l walk: Ep 6 reads as aired for alex and its put-back stopped early (the error above). That walk's
  owner takes it; route g needs it put back before its next run.
- A stray backspace character sat in Scores' "Only one" rewrite (a `\b` written raw); the rewrite it was in is gone.
- "3 players" in place of names is a judgment for the cramped rows: it says how many hold the castaway, never whose. A tap on the row
  opens the castaway's sheet, which names them.

## Checks

`npx tsc --noEmit -p tsconfig.json`: clean for these files (its two errors are in `src/new/ui/live-chat.tsx`, the watch along's, in
progress elsewhere). `npx eslint` on every file touched: clean.
