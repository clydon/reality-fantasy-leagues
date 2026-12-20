# Lane 6 part 6: Impeccable critique

2026-12-20. Lane 6's check, step 1 of 3, on part 6: S3, a Season league's week as one paired table (surname and #number), each
side's projected total under its record, "You're set · projected to lose by 16.6", and the matchup sheet's projected rows (the
number and a projected stat line), its subline per state and projected totals in its head. Intent:
[l6-p6-s3-shape.md](l6-p6-s3-shape.md); the look: DESIGN.md (Prime Time). Configuration: head to head, 9 starters (QB, 2 WR, 2 RB,
TE, W/R/T, K, DEF), playoffs. Tinkerer: Wk 10 before its first kickoff, set, Sleeper projections at this game's table. Fan: own
pace, Wk 9 held; projections are for Wk 10, so Wk 9 shows none.

Frames (390 px, 2x): `.ui-atlas/stories/game-types-sports/p6-{before,after}/Tinkerer/{page,matchup}-S3{,-whole}.png`, `Fan/{page,matchup}-S3.png`.
Method: DEGRADED, single context, frames only (as part 5). Detector on `src/new/show/game-week.tsx`: 0 findings (source patterns
only). Not counted: the 1:15 AM kickoff (fixture), and the switch, tick, live dots and hatch (not built yet).

## Score: 29/40 (Good)

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Status visible | 3 | "You're set · projected to lose by 16.6" is the verdict a fan wants; the sheet's false "locked, results when they're in" is gone |
| 2 | Real world | 3 | Surname, #number and slot read like a box score; the stat lines don't ("6.8 / receptions", "0.7 interceptions thrown") |
| 3 | Control | 3 | Week arrows and close work; the held sheet has no Show and the pre-kickoff sheet no way to change the lineup |
| 4 | Consistency | 2 | ALLEN in caps on the page, "J. Allen" in sentence case one tap down; "14" beside "10.9"; a pair's stats in two different orders |
| 5 | Error prevention | 3 | The held week draws only names and faces (no leak); verify the bench's season pts for a held viewer (issue 7) |
| 6 | Recognition | 3 | All 18 starters are named now (the big gain); the door to the sheet can't be seen, and "PROJECTED" scrolls away by row 2 |
| 7 | Flexibility | 3 | Per-player projections and the compare are there for the data lover; no projected best lineup |
| 8 | Minimalist | 3 | The block is clean and holds the first view; the sheet's rows are noisy with wrapped half-stats |
| 9 | Recovery | 3 | Nothing here can go wrong beyond a dead end (issue 3) |
| 10 | Help | 3 | "proj" is said every time; the hint and the lock subline say what happens; W/R/T unexplained, fine for fans |

The before frames would score about 24: 18 unnamed faces in two strips, an empty sheet before kickoff, and a subline that
contradicted the page. The block is now good; the sheet's new content is right in kind, wrong in its setting.

## Design specificity
Authored for this product. The block reads like the pre-game lower third of a broadcast: two heads, nine slots down a spine, the
projection muted beside the record, a verdict in words. The sheet slips: its stat lines are raw engine nouns joined with dots
("0.7 interceptions thrown", "4.8 receptions"), which no broadcaster or fantasy app prints; a box score's abbreviations would be.

## What's working
- **One paired table** (`p6-after/Tinkerer/page-S3.png`): QB against QB in one glance, every starter named "J. ALLEN #17", the slot
  on the spine; the action still ends at about 640 pt, inside the 844 first view (R2 met). Shape's main restructure, done.
- **The verdict leads, the numbers back it**: "117.7 proj / 134.3 proj" muted under the records and "projected to lose by 16.6"
  in words; no projection wears `type-score` (R1).
- **Held stays held** (`p6-after/Fan/page-S3.png`, `matchup-S3.png`): lineups shown, no totals, no points, and the sheet now says
  "Wk 9's results are held for you" instead of "results when they're in".
- **The sheet's pair rows**: the higher projection in full ink, the lower muted, two aligned columns either side of the slot.

## Priority issues

### P0
None seen. (Issue 7 becomes a P0 if the held bench's season points include Wk 9.)

### P1
1. **[P1] The sheet's stat lines can't be read across a pair.** Frame `p6-after/Tinkerer/matchup-S3.png`: "6.8 / receptions" and
   "4.9 / receptions" break the number from its noun; Stafford's second line opens on an orphan "· 0.7 interceptions thrown"; and
   WR2 reads Diggs "rec yds · receptions · rec TDs" against Collins "rec yds · rec TDs · receptions", so the pair row, built for
   comparing, can't compare. Fix: a fixed order per position (QB pass yds · pass TD · INT · rush yds; RB rush yds · rec yds · TD;
   WR/TE rec · rec yds · TD), box-score words ("6.8 rec", "0.7 INT", "2.2 pass TD"), each part `whitespace-nowrap` with its "·"
   bound to the part before, so a line breaks only between parts (`statWords`, `rule-text.tsx`; a short form for the sheet).
   Command: clarify, then layout.
2. **[P1] The block's door can't be seen.** Frame `p6-after/Tinkerer/page-S3.png`: the head and 9 pairs are one button to the
   sheet, where every player's projection now lives, but nothing says so; the Wk 9 plate right under it has a chevron, so by
   contrast the table reads as static. Tinkerer reads "projected to lose by 16.6" and the only visible move is Change your lineup,
   which doesn't say who is short. Fix: a door row under the pairs, inside the same button, 44 px with a hairline above:
   "Each player's projection ›" before kickoff, "Each player's points ›" once played, "The lineups ›" when held. Command: clarify.

### P2
3. **[P2] The held sheet has no Show.** Frame `p6-after/Fan/matchup-S3.png`: "Wk 9's results are held for you" and nothing to do
   but close. Fix: the shape's eye + "Show" small action after the subline (part 5's ask, one form everywhere). Command: harden.
4. **[P2] Two numbers collide and McCaffrey truncates.** Same frame: "#17 23.7", "#1 16.4" are two italic numbers 6 px apart; the
   right half truncates "C. McC…   #23" at 390, the league's most-drafted back. Fix: move "#n" to the head of line 2 ("#23 · 68
   rush yds · …"), so line 1 is face, surname, points and the surname gains about 30 px. Command: layout.
5. **[P2] "14" in a column of tenths.** Collins' "14" beside "10.9", "13.7" (`fmt` in `game-week.tsx` line 29 drops ".0";
   `live-cards.tsx`'s `fmt` keeps it). A column of one-decimal numbers always shows its decimal. Command: polish.
6. **[P2] Names in two voices.** The block's "J. ALLEN" is condensed caps (`type-caption` 15 px); the sheet's "J. Allen" is 14 px
   semibold normal width (DESIGN, the Three Voices Rule: condensed caps say who). Fix: the sheet's names `type-caption` 15 px.
   Command: typeset.
7. **[P2] The bench still says "season pts".** Frame `p6-after/Fan/matchup-S3.png`: "BENCH · SEASON PTS" (shape step 6: by lens,
   "BENCH · PROJECTED"). For a held viewer, verify `Column`'s `fmt(c?.points)` counts through Wk 8 only; if it includes Wk 9 it
   spoils. Fix: "BENCH · PROJECTED" with each bench player's projection; no season figure in a week's sheet. Command: harden.
8. **[P2] A projection looks like a score once you scroll.** The higher projection is bold full-ink `type-num` 17 px, the same as
   an Actual number; the one "PROJECTED" is an 11 px kicker gone after row 2 (R4: an expectation never reads as a result). Once the
   switch exists it'll be off screen by row 4. Fix: the kicker (later the switch) sticky at the sheet's top while pairs scroll;
   projections at regular weight (the higher in full ink, not bold); bold stays Actual's. Command: polish.
9. **[P2] No lineup move in the sheet before kickoff.** Tinkerer sees Diggs 10.9 against Collins 14 and has to close the sheet to
   act. Fix: "Change your lineup" as an optional button (not yellow) under the pairs while yours can change (`MatchupBody`'s own
   comment promises "Your side, before the lock, opens your lineup"). Command: layout.
10. **[P2] The frames don't show the sheet's lower half.** `matchup-S3-whole.png` is the page behind the sheet; rows 7 to 9 (W/R/T,
    K, DEF stat lines), the bench and the hint's foot are in no frame. Fix: `sports-types-shots.js` scrolls the sheet's own
    scroller and stitches, before the cold read. Command: none (the shot script).

### P3
11. **[P3] Faces drift from their names in the block.** "CHASE" sits about 50 pt from his face (name packed to the spine, face
    pinned at the edge). Fix: the face rides beside the name (6 px gap), at the cost of the aligned face column. Command: layout.
12. **[P3] Yours is unmarked.** Only the word "YOU" says the left side is yours, block and sheet. Fix: your square ringed 2 px in
    white (DESIGN, the Yours Is White Rule). Command: polish.
13. **[P3] The hint splits the kicker from its rows.** "PROJECTED" then "Tap a pair to compare…" then the pairs. Fix: the hint at
    the foot, as the shape has it. Command: layout.
14. **[P3] Athlete faces are 2 px squares** (`rounded-[2px]` in `PairStrip`, `PairRow`); DESIGN and the shape say round. The
    cut-out headshots hide it today; a photo with a background won't. Command: polish.

Not built yet: the tick and Actual switch matter most (issue 8's sticky lens comes first); live dots on game day; the hatch only with Hide on.

## Personas
- **Grandma (Joanna, forgets):** the block works: names she knows, "projected to lose by 16.6", one link. She never finds the
  sheet (issue 2), and if she did, "0.7 interceptions thrown" reads as nonsense (issue 1). Held, she opens the sheet to see, and
  can't (issue 3).
- **The data lover (Conor, tinkers):** gets per-player projections at last, then can't compare WR to WR because the stats swap
  order (1), loses McCaffrey's name (4), reads "14" as an integer stat (5), and closes the sheet to act on it (9).

## Questions to consider
- The shape's open choice (points on the block's rows): A holds for grandma, provided issue 2's door makes the sheet findable.
- Should the sheet offer "Best projected lineup (+6.2)", one tap to start it, the way Bench cost works after the week?
- Once Actual exists, should the lens follow the scroll as a sticky strip with the two totals, so the head's numbers never leave?
