# Round e3n, the NFL lineup: the check and its batch

The one check ran on the design build's real renders at 390 (couch-own's looks at Week 1, Week 9, the championship's eve and the
season's end; the lineup sheet and a swap on bots-own's Week 9): Perception-First `evaluate` and Impeccable `critique`, once each, by
a reviewer who hadn't built it. Its tables and every finding: [e3n-check-findings.md](e3n-check-findings.md).

## The batch (one, then one confirming look)

| From | The change |
| --- | --- |
| Check 1 | A season not won leads with the seat's own place (`3rd · 5–11` in the hero's display line), the champion named once under it (`Tinkerer won the title`), never `TINKERER WON IT` over another seat's page. |
| Check 2 | One slot order and one set of slot words wherever a lineup's nine appear: the game's own (QB, WR, WR, RB, RB, TE, W/R/T, K, DEF) on the lineup sheet, the hero's faces and the matchup sheet (`PK` read as `K`, the flex as `W/R/T`). Every owned player's slots travel with the lineup (`lineupSlots`), so the other side is labelled the same way. |
| Check 3 | A starter's row drops the position its slot already says (`Bengals · vs Bears · Tue 10:41 PM`), so the kickoff isn't cut off. |
| Check 4 | Each swap choice shows its season points beside `Swap`. |
| Check 5 | Home's strip for a sport: `Change anyone until his game kicks off`, never `until it airs`. |
| Check 6 | Out of the championship: `3rd · 5–11` as the display line, the tag quiet (`Out of the championship`, not the show's colour), `The top two play for the title in Wk 17`, the championship's card marked with a trophy, not a grey `F`. |
| Check 7 | The championship's matchup sheet is titled `The championship · Wk 17`. |
| Check 8 | The champion's page says the win once in the hero (`You won it · 15–1`), the final's score once on its card. |
| Check, listed | `Bench D. Moore · leaves WR empty`; the season grid's cut is `Playoff line` for a sport. |
| The user, 2026-12-12 | An athlete by last name with his jersey number: `J. Chase #1` on the sheet's rows and swap choices, surnames on the old tile sheet and in every lineup toast (`castName`), the number kept from the roster (season_cast.jersey, migration 0476; the tape's from each player's box score). |
| Carried in (BACKLOG 466) | A sport's page at its own pace: `Show Wk 9's results`, `Not seen the scores yet? Change your lineup`; while the lineup is undone it comes first and the results button sits plain under it; showing them anyway asks `Seen any of Wk 9's scores?`. |
| Found in the round | A seat behind at its own pace got the show's tile sheet (`Your moves · change it until you start watching`): its week's games now come from the whole game's same week (game-view.ts `shownGamesOf`; a league catching up as a whole: air-times.ts `stampShownGames`), shown and never locked, so its sheet is the same slot rows with each opponent and bye; the rival's line says `Tinkerer's lineup shows with Wk 9's results`. |
| Found in the round | Before the draft starts the hero said `You vs A BYE · Nobody to play`: a draft still to come is the card too (`The draft · Your team comes from the draft`). |

## Checked and left

- Week 1's hero `First kickoff Sun 4:48 AM` beside rows saying `Wed 4:48 AM` (couch-own's first mark) is right: the hero's first
  kickoff is the week's opening game (Thursday night's, none of the seat's players in it), and the rows are each player's own game,
  the Sunday night game among them. The confirming look reads the same (`Sun 5:21 AM`; the Sunday 1 PM games `Tue 10:01 PM`, 2 days
  16 h 40 min later, as on the real calendar). The days look odd only because a run's clock is shifted.
- Listed for later: the bench's head below the fold on the sheet's first view; seeds said twice (`(1)` beside `Seed 1`); `Patriots
  D/...` cut on the matchup's narrow column; the league's Games tab's bare `Tue 12:50 PM`.
