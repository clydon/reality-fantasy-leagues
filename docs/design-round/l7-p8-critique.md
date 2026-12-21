## The finished pool's page: the critique (lane 7, part 8)

DEGRADED: Assessment A (the design review) ran in this agent's own context, since this critique itself runs as a sub-agent;
Assessment B (the detector) ran in a separate sub-agent. B found nothing, so it could not anchor A. No snapshot was saved
(`.impeccable/critique/` skipped on the caller's instruction: this file is the only one written).

Impeccable `critique`, inside Prime Time (DESIGN.md, refinement), on the real frames at 390 (2x PNGs):
after `.ui-atlas/stories/game-types/l7p8-after/`, before `.ui-atlas/stories/game-types/l7p8-before/`, folders end-alex (W2 tabs,
-mine, -picks, -castaways; W7 -mine, -picks, -castaways; W6 -mine), archived-alex (W7, W6 -mine), archived-riley (W7 -mine, a
loser's view), archived-casey (W2 -mine, a watcher). Against l7-p8-page-intent.md, l7-p8-page-pfd.md (R1 to R5) and
l7-p8-page-shape.md; code `src/new/show/league-page.tsx` (YourPicks, lines 2725 to 2806) and `src/lib/game/pick-season.ts`.

Two readers: **grandma**, who wants to see how her picking went and what saved her, and the **data lover**, who checks that the
numbers add up.

### Design health score

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | The game's end is plain ("Ended Episode 13", "Last one standing"). But a night that cost a life can show only a green tick (W7 Ep 13). |
| 2 | Match with the real world | 3 | Mostly plain words. "19 points" in a lives pool is never explained, and "+6 ×2" reads as 12. |
| 3 | User control and freedom | 3 | The tabs, Back and each night's sheet all work. In Pick Two only the first pick's sheet opens. |
| 4 | Consistency and standards | 2 | A tick on a night that lost a life. "2 lives lost" next to two crosses that are a different two nights. Pool cells have names, Pick Two's don't. |
| 5 | Error prevention | n/a | A finished game's page takes no input, so there is nothing to get wrong. |
| 6 | Recognition rather than recall | 3 | The pool cells explain themselves (number, face, name, mark). Pick Two's faces have no names. |
| 7 | Flexibility and efficiency | 3 | Each cell opens that night's sheet, and the Picks tab and Castaways filters are still there. |
| 8 | Aesthetic and minimalist design | 3 | A calm card that sits below the chart. W6 says "best Ep 10, +12" twice and the ladder repeats "mulligan Ep 4". |
| 9 | Error recovery | n/a | There are no error states on a read-only finished page. |
| 10 | Help and documentation | 2 | Rules is one tap away, but nothing on the page says that a second pick going home costs a life, or what the points are for. |
| **Total** | | **22/32** (69%) | **Acceptable**, one point short of Good. The structure is right, and the scores are held down by the numbers not adding up. |

Two heuristics are n/a (5 and 9), so the maximum is 32.

### Design specificity

Authored for this product. The section reuses YourSeason's faces and ticks, the chart's card and the app's type roles, so it reads
as the chart's own row opened up, not a generic grid. **Detector:** `impeccable detect` on league-page.tsx came back clean (0
findings, exit 0). Its purple check was off because DESIGN.md declares chart-orchid. "Whole season" and "Last Ep" live in
`src/new/stats/stat-table.tsx`, which was not scanned.

### Overall impression

Before, the page never showed you your own season. After, W2 is a real win: thirteen faces with thirteen ticks is the season, and
grandma gets it at a glance. The lives pool (W7) is where it breaks. The marks track the **first pick**, while lives are lost
**per night**. So the cells, the summary and the extras each tell a slightly different story, and the data lover can't make them
add up. The single biggest opportunity is to make each night's mark mean "did this night cost you?"

### What's working

- **W2's season at a glance** (end-alex tabs-W2-mine): "13 of 13 stayed" over thirteen ticks says it all, with no legend needed (R1, R3 met).
- **The mulligan line** (end-alex tabs-W7-mine): "Mulligan · Ep 4 · Brady went home; it kept your life" is exactly R4, and the ring on the Ep 4 face ties it to the cell.
- **The word fixes landed.** "Last one standing" replaces "STILL IN". The out rows drop the repeated "Out Ep 13". The leader reads "13 in a row, to the end". Castaways says "Whole season" and "Last Ep 13". The watcher (archived-casey) correctly sees no Your picks.

### Priority issues

**[P1] 1. A night that cost a life shows a green tick.**
- **Where:** end-alex tabs-W7-mine. The Ep 13 cell shows "Sharonda" with a green tick, yet the Picks tab says "Ori went home · You lost a life". Riley's Ep 11 and Ep 13 (archived-riley tabs-W7-mine) are the same.
- **What:** the second pick's loss is shown only by a greyscale 20 px face (`grayscale` in YourPicks). That is a colour change, not a shape, and it breaks R1.
- **Why it matters:** grandma can't find where she lost her second life.
- **Fix:** put the cross badge (the quiet tag) on the second face when it went home. Also mark every night that cost a life the same way the chart does, for example a small broken heart or "−1 life" under the name, so "lost a life" is visible on its night.
- **Command:** polish.

**[P1] 2. The summary doesn't add up against the cells.**
- **Where:** end-alex tabs-W7-mine says "11 of 13 stayed · 2 lives lost · won with 1 life left". The two crosses are Ep 4 and Ep 10, and the mulligan line says Ep 4 "kept your life". So the eye counts 1 life lost, not 2. The ladder says only "Lost a life Ep 13". Riley's view says "10 of 13 stayed · 4 lives lost" over three crosses.
- **Why it matters:** the data lover sees two different counts on one page, and that breaks R5's trust.
- **Fix:** name the nights in the summary: "11 of 13 stayed · lost a life Ep 10 and Ep 13 · won with 1 left". Riley's would be "lost lives Ep 5, 9, 11 and 13 · out Ep 13".
- **Command:** clarify.

**[P1] 3. The second pick's line says what happened, not what it did.**
- **Where:** end-alex tabs-W7-mine: "Second pick · 12 of 13 stayed · went home Ep 13 (Ori)". Riley's: "… went home Ep 11 (Jenna) and Ep 13 (Ori)".
- **What:** R4 is "what it kept". In this game a second pick is a second risk, but the line never says it cost a life.
- **Fix:** "Second pick · cost you a life Ep 13 (Ori went home) · stayed 12 of 13". Where a game lets it save you, say "saved you Ep N".
- **Command:** clarify.

**[P2] 4. Points in a lives pool are never explained.**
- **Where:** archived-riley tabs-W7-mine: the out rows read "Sam 19 points" and "You 19 points", and the buyback reads "back in Ep 11 · −2 points".
- **Why it matters:** grandma doesn't know these points exist, and the data lover can't see the buyback's −2 inside the 19.
- **Fix:** give the out row's line "19 points, the tie-break" (or "tie-break: 19 points"), and give the buyback "−2 tie-break points".
- **Command:** clarify.

**[P2] 5. Pick Two's cells hide who scored.**
- **Where:** end-alex tabs-W6-mine, archived-alex tabs-W6-mine. Two 24 px faces overlap with no names, under a night total.
- **What:** the tap opens only the first pick's sheet (`drill.open({ kind: "cast", id: first.id })`), so the second castaway can't be reached. "+6 ×2" on Ep 1 and 13 reads as "6 times 2", but +6 is already doubled. The grid sums correctly to 56, but only for someone who already knows that.
- **Fix:** move "×2" up to the episode number ("1 ×2" in the caption line) so the points stand alone. Open the night (the Scores tab at that episode) rather than one castaway's sheet. If space allows, give each face its own points in the sheet the tap opens.
- **Command:** clarify, layout.

**[P2] 6. Castaways' "Picked" next to "Yours" mixes whose picks they are.**
- **Where:** end-alex tabs-W7-castaways: Sharonda reads "Last Ep 13 · 20". The 20 is everyone's count, but the eye reads it as yours, since you picked her 8 times.
- **Fix:** in a repeat pool, Yours says "8 times · last Ep 13", and the column header reads "By everyone".
- **Command:** clarify.

### Persona red flags

- **Grandma** (end-alex W7): sees two crosses, a mulligan that "kept your life" and "2 lives lost", and can't find the second loss (issues 1 and 2). In W6 she sees faces without names ("who's that?").
- **The data lover** (archived-riley W7): has to rebuild "4 lives lost" from 3 crosses plus two greyscale faces plus a mulligan plus a buyback. The −2 from the buyback has nothing to subtract from that's on screen. In W6, "+6 ×2" means two different things depending on the reader.
- **Sam (screen reader):** each cell's aria-label carries the full night ("Ep 13 · Sharonda stayed, Ori went home"), which is better than the visual. The badges are aria-hidden, which is right.

### Minor observations

- The pool grid is 5 a row, against R3's "rows of seven". The comment in YourPicks gives the reason (whole first names), so this is a fair deviation, but the PFD doc should say so. A 30-episode season would be 6 rows.
- W2's summary dropped "13 used, 5 never picked". The code returns early when a castaway was picked twice (Sharonda Ep 8 and 13), so the data lover loses the count the intent promised. Say "12 castaways used" anyway.
- W6 says "best night Ep 10, +12" in the line above the ladder and again in Your picks' summary. Your picks could say the worst instead ("0 on Ep 5 and 6").
- The ladder's own row still says "mulligan Ep 4", which Your picks now says better. Keep the row to "Lost a life Ep 13" or the hearts alone.
- Riley's Ep 2 mulligan ring is clear. Riley's buyback isn't marked on any cell (Ep 11).

### Cognitive load

One failure on the checklist (working memory: W7 makes you hold the misses, the lives, the mulligan and the second pick together to reconcile them). It is low to moderate overall. Thirteen cells in rows of five read as three chunks.

### The one batch of fixes

1. **The cell's marks** (YourPicks): a cross badge on a second pick's face when it went home (a shape, never greyscale alone), and a "lost a life" mark on any night that cost one.
2. **The lives summary** (pick-season.ts `poolSeasonOf`): name the nights lives were lost ("lost a life Ep 10 and Ep 13"), never a bare count.
3. **The second pick's line** (`extrasOf`): say what it cost or saved ("cost you a life Ep 13 (Ori went home)").
4. **Tie-break words:** the out row "19 points, the tie-break"; the buyback "−2 tie-break points".
5. **Pick Two cells:** "×2" moves up beside the episode number; the tap opens that night, so both picks are reachable.
6. **Castaways in a repeat pool:** Yours is "8 times · last Ep 13", and the header "Picked" becomes "By everyone".
7. **Small words:** W2's summary keeps "N used" when there are repeats; W6's summary drops the repeated best night.

### Questions for the user (the caller relays)

Questions skipped here: this ran as a sub-agent with no user to ask, and six priority issues were found. The caller should put these
to the user:

- **The night mark in a lives pool:** (a) one mark per night meaning "cost a life or not", with each pick's outcome inside the sheet; or (b) a mark per pick plus a separate life mark.
- **Pick Two's tap:** (a) open the Scores tab at that night; or (b) a sheet listing both picks with their points.
