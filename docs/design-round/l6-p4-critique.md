# Lane 6 part 4: Impeccable critique

2026-12-20. Lane 6's check, step 1 of 3, on part 4: the bell's line when a Call it game is final, the season page's "Your team"
column heads, and Show in a held row's slot. Compared against part 3's [l6-p3-critique.md](l6-p3-critique.md) (28/40); the look is
DESIGN.md (Prime Time); type roles from `redesign:DESIGN.md` Typography.

Frames (390 px, 2x), all under `.ui-atlas/stories/game-types-sports/`:
- `push/alex/bell.png`: the bell after two Call it games are final, alex holding scores (the default shield).
- `push-shown/alex/bell.png`: the same bell after alex showed Bills at Chiefs.
- `p4-tape/Fan/season-points.png` (after) against `type-before-tape/Fan/season-points.png` (before): head to head, Wk 9, Fan last.
- `p4-show/alex/league-whole.png`, `league.png`: the NFL league's Games tab with "This week's picks · 3 results hidden · Show".
- `p4-show/alex/games.png`, `home-sports.png`: Home's Games sheet and Home's sports rows with the same Show.

Method: single context, frames only (the brief named rendered PNGs; no server or browser overlay). Detector: `impeccable detect`
on glance-words.tsx, your-sport-games.tsx, start-game.tsx, scores.tsx, your-games.tsx, game-page.tsx, game-week.tsx,
race-chart.tsx: 0 findings (it checks source patterns, not copy, column meaning or consistency across screens).

Known and waiting: these frames predate the type pass. Game and question names inside lists ("WHO WINS", "MORE THAN 41 POINTS?",
"SEASON LEAGUE · NFL 2026") are still display caps, which DESIGN.md's reading layer turns into 17 px sentence-case card titles.
Not scored here.

## Score: 26/40 (Acceptable)

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Status visible | 3 | Held rows say what's held and how many; the bell's line turns into the result in place. Bell 1 files two 1-minute-old finals under EARLIER beneath "Nothing new"; bell 2 moves the untouched Jets at Giants line to NEW, "now" |
| 2 | Real world | 2 | "Started 0 / Bench 158.5" reads as games started and a score; a bare "Show" reads as "open it"; the league tab's RESULTS list shows alex's picks as if they were results |
| 3 | Control | 3 | Show asks first, per game; holding stays the default |
| 4 | Consistency | 2 | One act, four looks: Home's Scores strip eye icon, the word Show, the league tab's eye-off icons, and live rows with only a chevron. A trophy marks "You were wrong" |
| 5 | Error prevention | 3 | The ask before showing guards the shield; one mis-tap on Show can't spoil |
| 6 | Recognition | 3 | The W-L grid and end labels carry the season at a glance; the Bench column's meaning must be remembered from somewhere else |
| 7 | Flexibility | 3 | Week by week sits one tap down; the stat line now wraps whole instead of "2 ..." |
| 8 | Minimalist | 3 | The explaining sentence is gone (right call), but Home's sports card is now a column of three identical outlined Show buttons |
| 9 | Recovery | 2 | Once shown, nothing on these frames hides a game's score again; the bell offers no way to show from the held line |
| 10 | Help | 2 | With the sentence gone, nothing says the Bench figure didn't count; the column heads have to carry it alone and don't |

Down 2 from part 3: the new controls and words are individually sound but the same act now appears in four forms, and the
season table's heads lost the meaning the sentence carried.

## Design specificity

Authored for this product. The held line in the bell ("Bills at Chiefs is over · Your pick's result is waiting") is the spoiler
shield spoken plainly, and its flip to "You were wrong: Bills won · 27 to 24 · Sam and Riley had them" leads with the verdict,
then the score, then the couch, in the right order. The season card (race lines into end tiles, W-L grid, playoff line) is a
broadcast standings package, not a generic dashboard. The weak spot is the Show button: a plain outlined box with one generic
word, repeated three times on Home, is the least product-specific thing on these screens.

## What's working
- **The bell's result line.** Verdict first, score second, people third, in one line each; held until you show, then rewritten in
  place. Grandma reads "You were wrong: Bills won"; the data lover gets 27 to 24.
- **The explaining sentence is gone and the stat line is whole.** "Only you have them: one owner each. What each scored for you as
  a starter." is cut; Dak's line now wraps to "2 interceptions thrown" instead of "2 ...".
- **Leader lines settle the end-of-race overlap.** In the before frame Fo's and D's lines end on one dot and D's tile floats with
  a stub; now each tile has its own leader, and the redundant "1,231" axis label is gone (the tile already says it).
- **Show holds a 44 px target** (`h-11`) and asks first, so the default shield costs one deliberate tap, never an accidental one.

## Priority issues

### P0
None.

### P1
1. **[P1] The league tab's RESULTS list states alex's wrong pick as the result.** Frame: `p4-show/alex/league-whole.png`, below
   the fold. Under the head RESULTS: "WHO WINS · Chiefs", "WHO SCORES MORE IN THE 1ST HALF? · Chiefs", "MORE THAN 44 POINTS? ·
   Under 44.5". These are alex's picks on Bills at Chiefs (the bell says Bills won), set in the result's slot with only a small
   eye-off icon. Read top to bottom, it says the Chiefs won. That is misinformation in the held state, worse than a spoiler.
   Fix: the held row says what the live rows say, "Your pick: Chiefs · result hidden", with the matchup named once over the group
   (Bills at Chiefs), and the group carries the same Show as Home. Command: clarify.
2. **[P1] "Started / Bench" doesn't say points, and the bench figure is as loud as the one that counted.** Frame:
   `p4-tape/Fan/season-points.png`. Dak: STARTED "0", BENCH "158.5", both white condensed italic at nearly one size. A first
   reader sees "started 0 games" and "158.5 points"; the before frame's "158.5 on the bench" under a big "0" said it right. Fix:
   heads "FOR YOU" and "ON BENCH" (or "PTS STARTED" / "PTS BENCHED"), the bench figure in `muted` at the row's 13.5 px line size,
   not `type-num` white; the counted column keeps `type-num`. Command: clarify.
3. **[P1] "Show" alone reads as "open it", now that it sits where the chevron was.** Frames: `p4-show/alex/league.png`,
   `games.png`, `home-sports.png`. The row lost its only "this opens" cue and gained a button whose one word fits opening as well
   as revealing. A control says its outcome. Fix: "Show score" on a matchup row, "Show 3" or "Show results" on "This week's
   picks"; keep the row's chevron on the far right of the text (or the tap on the row) so opening still reads as opening.
   Command: clarify.
4. **[P1] One act, four forms.** Frames: `home-sports.png` (eye icon on the Scores strip's BUF/KC tile, then three "Show"
   buttons below it for the same games), `league-whole.png` (eye-off icons on RESULTS; live rows "game score hidden" with a
   chevron only), `bell.png` (held lines with no Show). A person learns showing a score once and finds it differently in each
   place. Fix: one held mark and one control everywhere a score is held: the words "game score hidden" / "N results hidden" plus
   the same "Show score" button; the Scores strip's eye becomes that button's compact form with the same label for screen readers
   and the same ask. The live league-tab group header (Eagles at Jets · Live) gets it too. Command: polish.

### P2
5. **[P2] The bell's NEW/EARLIER split is wrong in both frames.** `push/alex/bell.png`: two finals 1 minute old sit under
   EARLIER beneath "Nothing new". `push-shown/alex/bell.png`: Jets at Giants, unchanged, jumps to NEW with "now". A held line
   should stay new until shown or tapped, and showing one game must not touch another's time or group. Verify whether it is the
   fixture's re-send before fixing. Command: harden.
6. **[P2] A trophy on "You were wrong".** `push-shown/alex/bell.png`. The icon promises a win. Fix: a result icon that carries no
   verdict (a final whistle or scoreboard), or the matchup's two team marks, which also tell the games apart at a glance.
   Command: polish.
7. **[P2] Home's sports card is a stack of three identical Show buttons.** `home-sports.png`. The repeated outline is now the
   loudest thing in the block, above the games themselves. Fix: one "Show all 3" at the block's head when more than one row is
   held (asked once, as Show the score already asks), rows keep "game score hidden" in their line. Command: distill.
8. **[P2] An empty Bench cell beside a "0" Started cell.** `p4-tape/Fan/season-points.png`: Goedert has no bench figure, Dak has a
   0. Blank reads as missing data. Fix: one rule for nothing, a muted "0" or a muted dot, in both columns. Command: polish.
9. **[P2] The leaders dive like a last-week crash.** `p4-tape/Fan/season-points.png`: from Wk 8's end dots, lines run steeply down
   to Fo, D and Fa's tiles. At a glance they continue the data lines. Fix: leaders horizontal out of the dot, then a short bend at
   the tile; 1 px, `edge` colour; yours in white so "white = yours" holds to the tile. Command: polish.
10. **[P2] No way back to held.** None of these frames shows how to hide a score again once shown. If a viewer shows Bills at
    Chiefs by mistake (after saying yes to the ask), the shield is gone for that game. Fix: the shown row's line offers "Hide"
    for the rest of that day, or the ask names that it's for good. Command: harden.

### P3
11. **[P3] "Sam and Riley had them"**: "them" has to be traced back to Bills. "Sam and Riley picked Bills" or "Sam and Riley
    were right". `push-shown/alex/bell.png`. Command: clarify.
12. **[P3] Your pick is missing from the bell's result.** "You were wrong: Bills won" without "you had Chiefs" sends the reader
    elsewhere to recall it. `push-shown/alex/bell.png`. Command: clarify.
13. **[P3] "MORE THAN 41 POINTS?" over "Over 41.5"** (and 44 / 44.5): the question and the line disagree by half a point.
    `league.png`. Command: clarify.
14. **[P3] The dashed PLAYOFF LINE.** The user dislikes dashes; a solid 1 px `edge` rule with the label does the same job.
    Pre-existing, in both before and after. Command: polish.
15. **[P3] "POINTS, WEEK BY WEEK" over a running total.** The lines are season totals; "Total points" says what's drawn.
    Command: clarify.
16. **[P3] Chevron-to-Show flash.** HeldShow renders the row's chevron until results load, then swaps in the wider Show; the
    row's text reflows on first paint. Reserve the button's width while loading. Command: harden.
17. **[P3] Small text links.** "Week by week >", "1 more", "Notification settings" read about 20 px tall; give each a 44 px
    hit area. Command: adapt.

## Personas
- **Joanna (forgets):** opens the league tab days later, scrolls to RESULTS, reads "Who wins · Chiefs" and believes her pick
  won (issue 1). On Home she taps "Show" expecting to open Eagles at Jets and gets a question about scores instead (issue 3).
- **Andrew (drives by):** Home's sports card is three Show buttons; he can't tell what each would cost him without reading
  every row (issues 3, 7).
- **The data lover:** gets 27 to 24, the W-L grid and full stat lines; is the one most misled by "Started 0 / Bench 158.5",
  since bench points are a real fantasy stat and the equal weight implies they counted (issue 2).

## Questions to consider
- Should a held score have one visual object across the app (a chip that says "score hidden" and is itself the Show control),
  so the strip, the rows, the bell and the league tab all share it?
- If showing is asked first anyway, is one "Show all" per screen enough, with per-game Show only on the game's own page?
