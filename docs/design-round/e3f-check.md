# Round e3f: the check (PFD evaluate + Impeccable critique, once each)

## R1 to R5

- **R1 partly.** Nothing claims a result while a seat is still to play (live-1-game, strict and solo ends hold), and the grid's dashed, unfilled squares read apart from filled ones (live-2-standings-full). But the Fan's reveal table draws Drive-by's row solid like the rest (behind-after-replay-5-table), and the grid outlines Ep 12's best while the Fan's Ep 12 is still dashed (live-2).
- **R2 partly.** The reveal at the eve has one light primary over a dark `Reveal Episode 11` and a text Back, and the waiting line is plain grey text everywhere (look-ep12 behind-replay-5-table). But the move sits fourth, under the GIF tile and Share.
- **R3 partly.** `You won the Fantasy league by 8.5.` (binge-after-replay-5-table) and `Final · Fan won · you 3rd of 4` (strict live-1-game) hold. Three lines don't:
  - `Drive-by leads, with Ep 13 still to play` doesn't say whose Ep 13 (live-1, behind-after-replay-5).
  - `Ep 11 · 2 of 3 starting` states something instead of naming the move (look-ep12).
  - `19 pts to catch Forgetter` offers a chase to someone with nothing left to play (live-6-games).
- **R4 holds** where shown: the move comes before `Reveal Episode 11` (look-ep12 behind-replay-5-table). No frame shows that a skipped move is still on Tonight's strip afterwards.
- **R5 partly.** The page line, the grid's key and the standings rows agree: Drive-by still has Ep 13 and the Fan has Ep 12 and 13 (live-1, live-2). These don't:
  - The Games row has no waiting line and calls a provisional +15 the `best` (live-6-games).
  - My team still asks for a Waivers move for a season you've finished (live-1).
  - Tonight's game card is below the fold (live-3-tonight).

## Findings (one batch)

1. **live-1-game:** At the season's end, My team shows `Ep 13 · Locked · Starting 0 of 3 · No one left to start 3 spots · Fill it in Waivers` for a lineup that scored −3. It offers a move that doesn't exist and misreports the lineup. Change: once your last episode is played, show the Ep 13 lineup as it played (who started, with their points) and no Waivers prompt.
2. **live-1-game, live-2-standings-full, behind-after-replay-5-table:** `Drive-by leads, with Ep 13 still to play` doesn't name whose Ep 13. In the Fan's reveal, just after watching Ep 13, it reads as if Ep 13 hasn't aired. Change: name the seat. The page line becomes `Drive-by leads · still to play: Drive-by Ep 13, Fan Ep 12 and 13`, and the Fan's reveal says `Drive-by leads · Drive-by still to play Ep 13`.
3. **live-6-games, live-2-standings-full (header):** The yellow `4th · 19 pts to catch Forgetter` invites a chase when you have no episodes left, and the Games row has no waiting line. Change: at your season's end, the line is plain (no yellow): `4th · Drive-by leads · Fan still to play Ep 12 and 13` (from `waitingOn`). The `Lineup locked` chip goes.
4. **live-2-standings-full, live-6-games:** A provisional figure is called "best": the grid outlines You +16 as Ep 12's best while the Fan's Ep 12 is dashed, and the Games row says `Drive-by +15 best`. Change: hold a week's best (the outline and the word) until every square in that week has been played, as Ep 13's column already does. Until then the Games row says `Drive-by +15 so far`.
5. **live-2-standings-full:** The key's `The next ones stay hidden until they lock.` contradicts the dashed squares just below it (open lineups, shown), and at the season's end there are no next ones. Change: drop that sentence once the last episode has aired; the `Dashed: …` line stays.
6. **behind-after-replay-5-table:** Drive-by's row is a solid row like the others, so the table reads final and only the grey line under it qualifies it. Change: put the standings' `1 to play` beside Drive-by's total in the reveal table (the same mark as the standings row).
7. **look-ep12 behind-replay-5-table:** The primary reads `Ep 11 · 2 of 3 starting`, which is the lineup's state, not the move. Change: name the move by its object: `Fill your Ep 11 lineup · 1 spot empty`.
8. **look-ep12 behind-replay-5-table:** The move due is fourth, under `Add your GIF` and `Share your night`. Change: put the move directly under the table line. `Reveal Episode 11` goes second, the GIF tile and Share after it, and `Back to Survivor` last.
9. **binge-after-replay-5-table:** `You won the Fantasy league by 8.5.` is set in muted body text, so the season's peak reads as a footnote. Change: set the ending line at the beat's title weight in bone (still no yellow); the waiting and `finished 2nd` lines use the same slot.
10. **strict look-ep7 behind-4-move-sheet:** The sheet says the same lock time twice (`change it until Fri, Dec 18, 4:34 AM` in the header, `Ep 8 locks Fri, Dec 18, 4:34 AM` in the row), and the locked week is a bordered box, a third container style. Change: the header becomes just `Episode 8`. The locked week is a grey lift row like the Ep 8 row, naming every locked week the Fan hasn't watched (`Locked for Ep 6 and 7: …`).

## Left open

- **live-3-tonight:** Tonight's game card is below the frame (the first view's `You finished it · Season over` is about your watching). Its waiting line is unverified; reshoot it scrolled.
- **R4's second half:** no frame shows that a move skipped in the reveal is still on Tonight's strip afterwards. Shoot the strip after the look-ep12 reveal.
- **The reveal tables (behind, binge, eve):** your own row is a white plate. Against the No White Blocks rule this is a choice for the user: the row is an identity marker that predates this round, not a chosen option.
- **live-2-standings-full, the Fan's row:** `Nudge` cuts off the subline (`−3 Ep 13 · …`). Nudge shows for the Fan but not for Drive-by, though both are still to play; check the rule.
- **live-2-standings-full, negatives:** settled negative squares use muted ink (the Red Is For Leaving rule), the same ink as provisional squares. Fill against a dashed outline still separates them; watch it at small sizes.
- **binge-after-1-game:** `took 1st in the finale` could mean either scoring the most in the finale or moving into 1st. `best night the finale, +15` appears twice (the summary line and the chart's key).
- **solo live-1-game:** the `Your Ep 8: +16` wording, and a Standings tab in a game of one.
- **The reveal's table beat:** about 300 px stand empty above the table (pre-existing).
- **Method:** the Impeccable critique ran in one context, on the rendered frames only: no detector (no markup target), no snapshot (read-only round).
