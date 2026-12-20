# Lane 6 part 10: Impeccable critique

2026-12-20. Lane 6's check, step 1 of 2, on part 10 (commit 268c735e): part 9's leftovers on S3's live week, a Season league's
week (head to head, NFL, 9 starters QB, 2 WR, 2 RB, TE, W/R/T, K, DEF) at 390, Prime Time (DESIGN.md). Built: muted grey is one
thing, a settled pair's lower number; a projection in upright plain figures with "proj", the italic score face only for points
scored (page table, sheet's Projected lens, the heads); a held starter's eye-slash in his points slot; the jersey number under the
surname on the page's table; the sheet's bench a step smaller and its projections plain; one "Change your lineup" rule for page and
sheet (`lineupChangeable`); the season table's projection skips byes. Previous: [l6-p9-critique.md](l6-p9-critique.md), 30/40.

Frames (390 x 844, 2x) under `.ui-atlas/stories/game-types-sports/`: before `p9-after-live/{Tinkerer,Fan}/…`, `p9-secret/Tinkerer/…`;
after `p10-a/{Tinkerer,Fan}/{page,matchup}-S3{,-whole}.png`, `p10-secret/Tinkerer/…`. Method: as part 9, assessment A single context
(frames plus `PairStrip`, `PairRow`, `Column`, `Side`, `MatchupBody` in `src/new/show/game-week.tsx`, `src/new/show/game-page.tsx`,
`liveWords` in `src/new/show/this-week.ts`, `git show 268c735e`); assessment B the detector on `game-week.tsx` and `game-page.tsx`:
exit 0, 0 findings (source patterns only, no browser overlay). Not counted: test-clock kickoffs, the sheet's condensed-caps names,
the tape's live points equal to finals. Not persisted to `.impeccable/critique/` (this file is the record).

**Frame freshness (read first).** `p10-a` was shot at 07:27, four minutes before the commit (07:31); `p10-secret` at 07:32. `p10-a`
carries the table's changes (number under the name, Jacobs' live 17.2 in full ink) but not the heads': "113.3 proj", "107.0 proj"
are still the italic score face there, upright in `p10-secret` ("119.1 proj"). So two claims are unverified in pictures: the heads
in a shown or held week, and Fan's held page losing "Change your lineup" (`p10-a/Fan/page-S3.png` still has it, issue 1).

## Score: 31/40 (Good)

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Status visible | 3 | The held starter's eye-slash says "hidden" where a blank row said nothing; Fan's held page still offers a move he may not have (1) |
| 2 | Real world | 3 | The standard box score; "15.3 proj" now worded; "allowing 7 to 13", "6 SACK" carried |
| 3 | Control | 3 | "Lineup ›" beside On now; no bench cost while live (carried) |
| 4 | Consistency | 3 | Muted means one thing on the page; the sheet's live lower is regular weight where the page's is bold (2); to-come: proj on page, kickoff on sheet (3) |
| 5 | Error prevention | 3 | A secret side's head drops proj (46.1 alone), the table's "of 97.6" matches the head; lineup rule unproven (1) |
| 6 | Recognition | 4 | Every number carries its kind on its face: dot = on, "proj" = expected, BYE, eye-slash = hidden; names whole ("C. MCCAFFREY", "BRONCOS D/ST") |
| 7 | Flexibility | 3 | Jump to the pair, Lineup beside it, compare; still no bench cost |
| 8 | Minimalist | 3 | Rows cleaner but taller (+36 px a page); the secret line runs 3 lines and repeats the lock line (4) |
| 9 | Recovery | 3 | Nothing fails; Hide again on the Show |
| 10 | Help | 3 | The lock line explains secret starters; bars and ticks still have no key |

## Part 9's issues
Fixed: 3 (secret side: "46.1" with no proj; `p10-secret/Tinkerer/page-S3.png`), 4 ("J. ALLEN / #17": number under, small and plain;
"C. MCCAFFREY" whole), 6 (bench projections plain regular, `p10-a/Fan/matchup-S3-whole.png`), 7 (Diggs 13.1 full ink against a live
Collins; Jacobs 17.2 full ink while on). Partly: 2 (the to-come cell now says "15.3 proj", so it no longer reads as a score; page and
sheet still disagree, issue 3), 5 (one rule in code; the only Fan frame predates it, issue 1), 1 (the eye-slash shows on the art;
the Show still says "Show Wk 10", not what it shows). Recurs: 8 (orphans: "· You've clinched it · / up 39.0" on the sheet), 9 ("On
now: J. Allen, S. Diggs, N. Coll…", now cut by "Lineup ›"). Open: 10 (the Wk 9 plate's "122.1–98", LIVE plain caps, "allowing 7 to
13", Henry's 6 px square apart from its tick, the season table's Wk 10 "SET" while live and "of 113.3" under a record).

## Design specificity
Authored for this product and getting quieter in the right way: the table now has two faces doing two jobs, the broadcast's italic
for points and plain upright for anything expected, and one grey that means "lost his pair". The jersey number dropped to a caption
under the surname, as a roster graphic does. The shield's own eye-slash reused in a row ties the spoiler system to the box score.

## What's working
- **Muted has one meaning** (`p10-a/Tinkerer/page-S3.png` against `p9-after-live`): Allen 20.3, Olave 18.9, McCaffrey 13.6, Henry
  1.4, Little 13.0 grey, each a settled loser; Jacobs' "• 17.2" full ink while on. The eye reads winners down the centre honestly.
- **Names whole, numbers apart** (same frame): "#17" under "J. ALLEN" no longer sits beside "20.3" as a second score.
- **The secret page says what's hidden** (`p10-secret/Tinkerer/page-S3.png`): the eye-slash beside "BRONCOS D/ST", a head of "46.1"
  without a fake projection, "15.3 proj" and "8.8 proj" labelled.

## Priority issues

### P1
None seen.

### P2
1. **[P2] Fan's held page: the lineup rule unproven, and a hole in it.** `p10-a/Fan/page-S3.png` still shows "Change your lineup"
   under "Under way · Wk 10's scores hidden"; the frame predates the commit. In code, `lineupChangeable` returns true for a lineup
   with no `games` (game-week.tsx:200: `!games.length ||`), and the page's move line passes when `wg.lineup` is null
   (game-page.tsx:300: `(!!wg.lineup && …)`). A held week whose lineup arrives without its games would keep the link. Fix: re-shoot
   Fan; a sport's week with no games data is not changeable once `weekBegun`; a null lineup offers no lineup move. Command: harden.
2. **[P2] A live pair's lower: bold on the page, regular on the sheet.** Page: Jacobs "• 17.2" bold (game-week.tsx:155, `lower`
   only once settled). Sheet: the same 17.2 regular italic (game-week.tsx:1692, `font-normal text-foreground`), which beside bold
   48.1 and 36.7 still reads as muted (`p10-a/Tinkerer/matchup-S3-whole.png`). Fix: an unsettled pair draws both bold on both
   surfaces; weight and grey change together, once settled. Command: polish.
3. **[P2] A man to come: a projection on the page, a kickoff on the sheet.** `p10-secret`: page "JACOBS 15.3 proj", sheet "MON
   1:17 PM". Both true, never together. And the projection is now `text-foreground/90` (game-week.tsx:163), brighter than a settled
   grey score: an expectation outranks a result. Fix: one cell on both, "Mon · 15.3 proj" (day in caps, projection muted). Command: clarify.
4. **[P2] The secret line: four clauses, three lines, one said twice.** "You lead by 93.2 · 6 of yours on now, 2 to come · Broncos
   D/ST hidden · Forgetter has 6 to come" wraps beside "Show Wk 10"; the lock line above already says "Forgetter's other 6 show as
   each kicks off" (game-week.tsx:319). Fix: drop the theirs clause when the lock line shows (this-week.ts:116); the Show names its
   scope ("Show Broncos D/ST") when one game is held in a shown week. Command: distill, then clarify.

### P3
5. **[P3] The table grew 36 px for a caption.** Two-line rows (min-h-9, game-week.tsx:185) push the secret page's Wk 9 plate below
   the fold and "Change your lineup" to its last line. Acceptable; tighten the number's top margin before adding rows.
6. **[P3] Nine red dots.** `p10-secret`: 6 of yours, 3 of theirs on; the dot marks the common case. Fix: dot only while the minority
   is on (or tint the slot), the head's dot says "live". Command: quieter.
7. **[P3] Carried:** sheet orphans, "On now" names cut by "Lineup ›" (yours first, "+N"), the season table's "SET" while live and
   "of" under a record, Your Team's season total "of 11.7 proj" (a week's projection under a season's points), "allowing 7 to 13".

## Personas
- **Grandma (Joanna):** reads grey as "lost" and white as "won or still going", correctly now; the eye-slash says "hidden" without
  words. She'd still tap "Change your lineup" on a held page if it shows (1), and skims a three-line sentence (4).
- **The data lover (Conor):** gets names whole and numbers distinct; notices the sheet draws Jacobs' live 17.2 thinner than the
  page (2) and wants the to-come cell to say when as well as how much (3).

## Questions to consider
1. A man to come: "Mon · 15.3 proj" on both, or the page keeps the projection and the sheet the kickoff, on purpose?
2. One held game in a shown week: does its Show name him, or does "Show Wk 10" cover it by design?

Questions skipped: this ran as the lane's check sub-agent; the questions go to the main session.
