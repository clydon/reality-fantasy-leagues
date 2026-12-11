# Round e3p: the check, the fixes, what's open

Built on branch e3-midseason from [e3p-spec.md](e3p-spec.md) (Intent), [e3p-first-view.md](e3p-first-view.md) (PFD) and
[e3p-shape.md](e3p-shape.md) (Impeccable). Read on E3's Survival pool runs (`e2e-play.js --base=lives`), at 390.

## Built (BACKLOG 452's items, BACKLOG 455's control)

| Item | What it says now |
|---|---|
| 1 · the end | Final's how line in the pool's terms (`Last one standing: Fan · 1 life left`, `Drive-by and Forgetter went out last, in Ep 13 · tied`), podium captions by exit, ties `Tied 1st`, Your season led by the exit, `no pick` tiles; Tonight's finished card and the reveal's end in the same words, never points; the state line `Final · Out Ep 6 · Fan lasted to Ep 9` |
| 2 · being out | header `Out Ep 6 · best streak 3` (end: `Finished 4th · Out Ep 6`); the out card `Out in Ep 6 · lasted 5 of 13 · best streak 3 · bought back Ep 5` and the Still standing rows with hearts; `Ep 7: you were out`; no `All set` strip for a pool you're out of; Tonight's row `Out Ep 6 · best streak 3` |
| 3 · lives as lives | the tally (hearts, the buyback token, a streak) on standings rows, the header, the pick chip, the out card and the reveal; the reveal's slide shows the heart breaking (`−1 life · 1 left`, `Out of lives`), who else went out and how many stand; no empty pips under a broken streak |
| 4 · the pick (part) | your pick first among the six; no stat before the first result (`Stats start after Ep 1`); counts as `0×`; one verb `Pick who stays`; the buyback said whole (`Out of lives? Buy back in once · costs 1 point`) |
| 5 · one lock form | own pace `until you start watching` on every surface (the reveal-it variants gone); together the lock time, the strip included; E3's "words agree" check reads every surface |
| 6 · before results | standings: no places until the first result (`Scoring starts with Ep 1 · no places until then`) |
| 7 · solo | header and Final `Lasted 9 of 13 · right on 7 of 9 picks`, no podium of one, no `1st of 1`; the finished card and the reveal's end the same |
| 8 · the computer player | `Ada, the computer player, won` / `Last one standing: Ada, the computer player` |
| 10 · reminders | own pace `Ep 2: make your pick before you watch · It locks when you start watching`, never airtime |

## The check

**PFD evaluate (R1 to R5 on the renders):** R1 met (standings and the header lead with hearts or the exit; numbers labelled); R2
met (the tally neutral; the screen's yellow stays the due move or the champion's plate); R3 met on every surface built; R4 met on the
reveal and the page (one picture of the state); R5 met (one source, pool-words.ts; the driver's checks read standings, lives and the
words against the engine). **Impeccable critique:** the old pick chip's outline heart beside the standings' filled ones (two heart
styles) fixed with the tally; kept: three seats tied on two lives show `1` each in the rank column (the order is real only below
them), with `Tied 1st` in words where a place is said.

## The look at the season's end (both couch runs, then the fixes)

Reading every seat's end frames after the replays found five things, fixed in one batch: the podium step for a tie read `T1` (now
`1st`, the plate says `Tied 1st`); a winner's reveal, when everyone was out, said `Out of lives` twice and `0 still standing` (now
`Tied for the win` or `You won`, the card's line `Your last life`, the news `Everyone's out · you and Drive-by went out last`); a solo
pool going out would have been told it won (the rule needs someone to outlast); when everyone's out the winners sat dimmed under the
Out line with the losers (now above it, undimmed, their tiles in colour, under `Went out last · won`); the end line `Out Ep 12 · Forgetter lasted to Ep 13`
beside the winners' names read as theirs (now `You went out in Ep 12 · …`). Mid-season, the pool's row line ran under the Nudge chip and
said a run twice (`best streak 7 · 7 in a row`, now `7 pts · 7 in a row`, its best on `data-best` for the driver); the solo grid's key
said `points` for picks.

## Open (BACKLOG 458)

The pick sheet's Save disabled until a face is chosen and then named (`Pick Kyle`), the sheet titled with the game, one move opening
the pick itself (never a list of one), the strip naming the saved pick with its face; Start a game's setup saying the lives and the
buyback in its closing line, no Scoring row for a survival base, a made game landing on its page at every pace (item 9); the finale's
own moment and a winner-relevant stat.

## After the e3-fast merge (2026-12-11)

Round e3f's shared changes reached the pool's screens. The couch's own-pace pool was replayed whole on the merge: first 48/48, mid 44/44, eve 41/41, end 52/52; then looks at the eve and the end after the fixes (41/41, 52/52). The replay reached the pool's waiting state for the first time (the Fan, behind, still in after everyone else played Ep 13). Kept from e3f: the reveal ends on the move due; each seat one colour everywhere; your own row the white plate in the reveal's table. Fixed for the pool: e3f's dashed still-to-play key under the pick grid (nothing dashed there, and a seat already out was said to be able to change its picks): a pool with lives keeps its own rule (game-view `livesPool`); the reveal's table beat ending in points words: the pool's finishWords (pool-words `poolSeatsOf`, shared with the own-pace reveal's end); the own-pace reveal's end in the waiting state named the seat above you as if decided and offered Ep 14: now the game page's waiting line and "Your season's played; it waits on the rest". Left: BACKLOG 458 (6). Story section 8.
