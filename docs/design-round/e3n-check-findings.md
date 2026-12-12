# e3n check (one look: perception, then craft; one batch of fixes)

The round's built frames at 390 (the sports tape's 2025 NFL season, the couch at own pace and live), judged against
[e3n-spec.md](e3n-spec.md) and [e3n-first-view.md](e3n-first-view.md). Frames: `.ui-atlas/e2e/play/nfl-couch-own/look-ep1-moves`,
`look-ep9`, `look-ep16`, `look-ep17`, plus the swap story (`story-swap/2-5`) and the behind seat's sheet (`story-behind/2-lineup`).
Before frames (`.ui-atlas/stories/e3n/before/`) used only for comparison.

How it ran: Perception-First Design `evaluate` once (its corpus and rules loaded; scores left out, as the brief asks; its HTML
rebuild and insight log skipped, outside a frames-only check). Impeccable `critique` once, in one context: no detector, browser or
saved snapshot, because the check runs no scripts or servers; its questions go to the user through the round's story, not here.
Not re-reported (already being fixed): the behind seat's `I've watched Wk 9 · Reveal`, its rival line `Tinkerer's 9 show when the
week locks`, and its old tile sheet (confirmed below).

**Better than before?** Yes, clearly, on the two surfaces the round restructured: the lineup sheet (15 first-name tiles, two `JOSH`,
`NEW` for the Patriots, `Episode 10`) is now nine slot rows with opponent, time and points and a one-tap swap; the champion's hero
is the title, not `You vs A bye · Nobody to play`; `The final` is `The championship`. Not better: Home's strip (unchanged), and the
3rd-place seat's season-over hero, which swapped `YOU` for someone else's win as its headline.

## Pass 1: perception (what's noticed first, load, R1 to R5)

| Surface / state | What's seen (exact words) | Verdict | The change |
|---|---|---|---|
| Lineup sheet, first view (Wk 1, Wk 9) | Eye goes to the yellow `Save`, then the slot column. Nine rows `QB`, `WR`, `WR`, `RB`, `RB`, `TE`, `W/R/T`, `K`, `DEF`, each face, `J. Allen` / `Bills QB · vs Ravens · Wed 4:48 AM`, points under `PTS THIS SEASON` | R1 met for nine-in-view and aligned slot tokens. Order is not the spec's (RBs before WRs). No `Bench` head peeks at the fold: the `Lineup / Stats` switch took that room, so nothing says a bench exists until you scroll | Spec order QB, RB, RB, WR, WR, TE, W/R/T, K, DEF; a `Bench · 6` head peeking above Save (shrink the title block or the switch) |
| Lineup rows, the game field | `Bengals WR · vs Bears · Tue 10:41 ...`, `Ravens RB · vs Dolphins · Sun 4:56 ...`, `Seahawks K · vs Commanders · Wed 6:...`; swap list `Panthers WR · vs Packers · Tue 10...` | R3 fails where it matters: the kickoff, the field the lock turns on, is the part cut. Full team names, and `vs` on both sides (Bills vs Ravens and Ravens vs Bills) with no `@` | The spec's short form: `CIN WR · vs CHI · Tue 10:41 PM`, `@ BAL` for away |
| Lineup sheet's title line | `WEEK 9 LINEUP` / `Week 9 · each player locks when his game kicks off` | R4 met (the one lock sentence, also in the foot). The line repeats the week and drops the first kickoff the spec puts there | `First kickoff Thu 8:15 PM · each player locks when his game kicks off` |
| Swap list (tap D. Moore) | `WHO CAN PLAY WR`: `C. Sutton … ⇆ Swap`, `D. Smith · Eagles WR · BYE ⇆ Swap`, `T. McMillan … ⇆ Swap`, `Bench D. Moore` | One tap, only who fits, `BYE` in red: R3's swap met. But the candidates carry no points: the number you'd compare (Moore 53.8) is in the row above and Sutton's isn't shown at all until after the swap (split attention) | Points right-aligned on each candidate row, the row itself the tap; `Swap` word can go |
| Bench row tapped | `START D. SMITH FOR`: `J. Chase WR`, `C. Sutton WR`, `D. Achane W/R/T` | Good: the slot each starter holds, including W/R/T. Same missing points | As above |
| Week hero (Wk 1, Wk 10) | Eye goes to the two seat tiles and `YOU` / `FORGETTER`, records under; `WK 10` tag and `FIRST KICKOFF TUE 12:50 PM` beside it; faces with slot labels; `Change your lineup` | R2 met: the matchup is the focal, the time secondary. R5 met: one move, plain when set. Faces' order `QB RB RB W/R/T WR WR TE K DEF` on one seat, `QB RB RB WR WR W/R/T TE K DEF` on another (the flex sits by his own position): a third order | The faces in the same fixed slot order as the sheet |
| Week 1 hero vs the Week 1 sheet | Hero `FIRST KICKOFF SUN 4:48 AM`; the sheet's rows `Wed 4:48 AM` (Bills, Ravens), earliest `Tue 9:28 PM` | Two surfaces disagree on the day of the first lock. Possibly the tape's shifted clock; on screen it's a contradiction | Verify both read one kickoff clock (listed below, check first) |
| Last week's result plate (Wk 10, eve) | `LOST TO DRIVE-BY · 104.4–125.3 · DRIVE-BY HASN'T CAUGHT UP YET` in three lines of caps, on a white plate | The brightest thing on the page, with a headline as heavy as the hero's names: a second focal under the hero. The courtesy note is what makes it three lines | Headline the result only; `Drive-by hasn't caught up yet` on the plate's second line beside `See how it went` |
| Championship eve, in it | Green tag `THE CHAMPIONSHIP`, `WK 17`; `YOU 15–1 · Seed 1` vs `DRIVE-BY 8–8 · Seed 2`; `Most points wins the title · You're set` | R2 partly met: the name is a tag; the page reads as any week with a different tag. Words right | (Craft pass: give the title game a moment) |
| Championship eve, matchup sheet | Title `WK 17` / `You vs Drive-by · each player locks at his kickoff` | Spec's Works first 4 not met: the sheet's title is the week, not the championship | `The championship · Seed 1 vs Seed 2 · most points wins the title` |
| Championship eve, out (Forgetter) | Green tag `OUT OF THE CHAMPIONSHIP` `3RD`; the largest type is `YOU` beside the F tile; `5–11 · the top two played for the title`; a card with a grey `F` square: `The championship · Tinkerer (1) vs Drive-by (2)` | R2 partly met: out-ness is in the tag, but the place is small grey and the record body text, while the display type says only `YOU`. `played` is past tense before Week 17 is played. The grey `F` beside the championship reads as this seat being in it | Display line `3rd · 5–11`; `the top two play for the title in Wk 17`; the card shows the two seats' marks |
| Season over, champion | `SEASON OVER`; `YOU WON IT` `15–1`; `You won the championship · 15–1`; plate `THE CHAMPIONSHIP · YOU BEAT DRIVE-BY · 138.1–118.2`; grid `15–1 CHAMP` | R2 met (the title is first). Load: one fact said three times, the record three times in one view, past the spec's one headline and one supporting line | Headline and record once; the plate as the one tap with the score; drop the middle line |
| Season over, 3rd (Forgetter) | `SEASON OVER`; the T tile and `TINKERER WON IT` `15–1` in display type; `You finished 3rd · 5–11`; card `The championship · Tinkerer beat Drive-by · 138.1–118.2` | R2 not met, and the spec's table says the opposite: the seat's own place leads, the champion below. The champion is also said twice (headline and card) | `3rd · 5–11` as the display line; `Tinkerer won the title` once, in the card |
| Matchup sheet (Wk 1, 10, 17) | `Myers PK 82`; the flex as his own position (`Sutton WR`, `Jeanty RB`, `Achane RB`); order QB, RB, RB, RB, WR, WR, TE, PK, DEF | R4 not met (spec 7: `K`, and `W/R/T` wherever it's a slot). A fourth slot order | Slot labels and order from the lineup sheet |
| Home's strip (Wk 10) | `UP NEXT Wk 10`; `TUE 12:50 PM · IN 3 DAYS`; `All set for Wk 10 · Change anything until it airs` | R4 not met (spec's Works first 1 names the strip); unchanged from before | `First kickoff Tue 12:50 PM · in 3 days`; `Change anyone until his game kicks off` |
| Behind seat's lineup sheet (known) | `YOUR MOVES · Week 9 · change it until you start watching`; tiles `A.J.`, `DERRICK`, `DRAKE`; `Saving doesn't lock anything. Starting to watch it does.` | Confirmed: fails R1, R3, R4 (the old tile sheet). A fix is coded | (already in hand) |

## Pass 2: craft and words (heuristics)

| Surface / state | What's seen (exact words) | Heuristic | The change |
|---|---|---|---|
| Slot order across surfaces | Sheet QB-WR-WR-RB-RB; hero's faces with W/R/T moving by seat; matchup by position with `PK` | Consistency: the same nine look different on three screens, so a glance can't carry from one to the next | One order and one set of slot names, wherever the nine appear |
| Short names across surfaces | Sheet `J. Cook III`, `D. Achane`, `C. Sutton`; matchup `Cook III`, `Achane`, `Sutton`, but `J. Allen`, `Z. Flowers`, `D. Moore` | Consistency | One short-name rule (`J. Allen`) on both sheets |
| After a swap | `story-swap/4-swapped`: C. Sutton now in the WR row; nothing else changes, `Save` looks as before | Visibility of status: no mark on the row that changed, nothing says it's unsaved | A brief lift on the changed row; Save reads `Save 1 change` until saved |
| `Bench D. Moore` in the swap list | A plain row under the candidates | Error prevention: it leaves WR empty (scores 0) without saying so | `Bench D. Moore · leaves WR empty` |
| The tag colour | `WK 10`, `THE CHAMPIONSHIP`, `OUT OF THE CHAMPIONSHIP`, `SEASON OVER` all the same bright green | Match with the real world: being out wears the same go-colour as being in; green isn't a named role in DESIGN.md (teal is good news) | The quiet tag for out; keep the bright one for the week and the title |
| Champion's page | Three statements of the win (above) | Minimalism | As in pass 1 |
| Season-over grid's note | `Dashed: Drive-by still plays Wk 17; Fan still plays Wk 17, and can change those lineups until then.` under a headline `YOU WON IT` and a plate `YOU BEAT DRIVE-BY`; no dashed square is visible | Match with the real world: the page says the final is won and that the loser can still change its lineup; the legend explains nothing on screen | Listed for the next round already (the dashed-week note, Open question 1); it now sits on the champion's page |
| `PLAYOFFS` divider | Unchanged, dashed | The spec's Kept says its words become `Playoff line` | `Playoff line` |
| Seeds | Hero `Seed 1`; out seat's card `Tinkerer (1) vs Drive-by (2)` | Consistency | `Seed 1` / `Seed 2` both places |
| Championship eve, in it | Only the tag's word differs from any week | Emotional journey: the season's biggest week has no moment (the user picks motion-rich when close) | For later: the title game's own treatment |
| What works | The sheet's rows: slot chip, face, two lines, right-aligned condensed points, the tapped row lifted grey and its list joined in one panel (the No White Blocks and Connected Group rules); `BYE` in red; the one yellow is Save; the lock sentence in the title line and the foot | | Keep |

## The batch (ranked, at most 8)

1. On the season-over page of a seat that didn't win, make its own place the display line (`3rd · 5–11`, `Runner-up · 8–8`) and name the champion once, in the card below (look-ep17/forgets-1-game).
2. Use one slot order and one set of slot names everywhere the nine appear (QB, RB, RB, WR, WR, TE, W/R/T, K, DEF): the lineup sheet, the hero's faces (W/R/T now moves by seat), and the matchup sheet (`PK` becomes `K`, the flex shows `W/R/T`, not `RB`/`WR`) (look-ep1-moves/live-3-lineup, look-ep9/live-1-game, look-ep9/live-2-matchup).
3. Put the spec's short form on lineup rows and swap lists (`CIN WR · vs CHI · Tue 10:41 PM`, `@ BAL` away) so the kickoff time stops truncating, and make the title line `First kickoff … · each player locks when his game kicks off` (story-swap/2-lineup, 3-swap-list).
4. Show each swap candidate's season points on its row, the row itself the tap (story-swap/3-swap-list, 5-bench-list).
5. Home's strip: `First kickoff Tue 12:50 PM · in 3 days` and `Change anyone until his game kicks off`, never `until it airs` (look-ep9/live-6-home).
6. The championship eve for a seat that's out: `3rd · 5–11` as the display line in place of `YOU`, the quiet tag for `Out of the championship`, `the top two play for the title in Wk 17`, and the two finalists' marks on the card instead of a grey `F` (look-ep16/forgets-1-game).
7. Title the championship's matchup sheet `The championship · Seed 1 vs Seed 2 · most points wins the title` (look-ep16/live-2-matchup).
8. Say the champion's win once: the headline and record, then the plate with the score as the one tap; drop `You won the championship · 15–1` (look-ep17/live-1-game).

## Listed for later

- **Check first:** Week 1's hero says `FIRST KICKOFF SUN 4:48 AM` while the sheet's Bills and Ravens rows say `Wed 4:48 AM` (look-ep1-moves): the same time on different days. If it's not the tape's shifted clock, both must read one kickoff.
- The bench gives no sign in the sheet's first view (no `Bench` head at the fold; the `Lineup / Stats` switch took the room).
- After a swap, nothing marks the changed row or unsaved changes (story-swap/4-swapped).
- `Bench D. Moore` leaves a slot empty without saying so.
- Last week's result plate: the `hasn't caught up yet` note belongs on its second line, not in a three-line caps headline (look-ep9).
- Short names differ between the lineup and matchup sheets.
- Matchup sheet before the lock: the opponent's whole roster sits row-for-row beside your nine, so rows read as pairs (`Achane RB 151.5` beside `Stafford QB 163.3`); and its rows carry no opponent or `BYE` (spec 6 names the matchup sheet; no bye was in these frames to verify).
- `Patriots D/...` truncated on the Wk 17 matchup; the league's Games tab row shows a bare `Tue 12:50 PM`.
- `PLAYOFFS` divider still unrenamed (spec: `Playoff line`); seeds as `(1)` beside `Seed 1`.
- The season-over grid's `Dashed:` note contradicts the champion's headline (already listed; Open question 1).
- The season grid's first visible column is a clipped sliver on the Forgetter's frames (look-ep9, ep16, ep17).
- A dark bar sits behind the lock line on look-ep9/forgets-1-game (`Tinkerer's starters show as each game kicks off`).
- The championship in it looks like any week but its tag: the title game's own moment.
- The behind seat's tile sheet (known, fix coded): `YOUR MOVES`, first-name tiles, `Starting to watch it does.`
