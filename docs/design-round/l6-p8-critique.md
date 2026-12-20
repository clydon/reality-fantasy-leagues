# Lane 6 part 8: Impeccable critique

2026-12-20. Lane 6's check, step 1 of 3, on part 8: S3's live week, a Season league's week (head to head, 9 starters QB, 2 WR,
2 RB, TE, W/R/T, K, DEF) while it's being played. Built: points so far in the head ("168.3 / of 113.3 proj"), the state line "You
lead by 21.8 · 1 of your 9 still to play", the tag row ("NEXT KICKOFF …", "• LIVE"), a live dot on the head's centre and on a
playing starter's face, the sheet's Actual lens per starter (kickoff / live with "of 15.3" / final / BYE), and a week held for you
under way ("Under way · scores hidden" with the week's Show). Shape: [l6-p6-s3-shape.md](l6-p6-s3-shape.md), its live words and
layout. Look: DESIGN.md (Prime Time). Previous: [l6-p7-critique.md](l6-p7-critique.md), 31/40.

Frames (390 x 844, 2x) under `.ui-atlas/stories/game-types-sports/`: before `p8-before/Tinkerer/{page,matchup}-S3.png` (Wk 10
mostly played, held by the shield, the page reading as before kickoff); after, shown `p8-live1/Tinkerer/{page,matchup}-S3.png`
(Sunday night, 13 of 14 games final, Monday's to come); after, live `p8-after-live/Tinkerer/page-S3{,-whole}.png`,
`matchup-S3{,-whole}.png` (Monday's game on, Jacobs playing); after, held `p8-after-live/Fan/{page,matchup}-S3.png` (scores hidden;
the frame's "All played · scores hidden" has since become "Under way · scores hidden").
Method: assessment A single context, frames and the code they render (`WeekBlock`, `Side`, `PairStrip`, `MatchupBody`, `PairRow`
in `src/new/show/game-week.tsx`; `src/new/show/this-week.ts`), as parts 5 to 7; assessment B a separate agent: the detector on
`src/new/show/game-week.tsx`, exit 0, 0 findings (source patterns only; browser overlay skipped, stills-only review). Not counted:
the fixture's "MON 2:32 AM" kickoff, the condensed-caps names on the sheet (the type pass's known leftover), anything the stills
can't show (the Show's ask, motion, the sticky kicker). The snapshot wasn't persisted to `.impeccable/critique/` (this file is the
record).

## Score: 29/40 (Good)

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Status visible | 3 | Tinkerer's page tells the week's truth now; Fan's held sheet says "final once the box scores are in" (issue 1) |
| 2 | Real world | 3 | "185.5 / of 113.3 proj" and "17.2 / of 15.3" read as fractions past 100%; "allowing 7 to 13" is a scoring bracket |
| 3 | Control | 3 | The sheet gains "Change your lineup"; it stays on the live sheet after the page dropped it; the held sheet has no Show |
| 4 | Consistency | 2 | "You lead by 39" beside "185.5"; page and sheet disagree (lineup link, held words); the pair's winner rule fails against a BYE; the bench ignores the switch |
| 5 | Error prevention | 3 | Held draws nothing made after kickoff on the page; the Show asks and has Hide again (code); "Show all" doesn't say what |
| 6 | Recognition | 3 | "1 of your 9 still to play" never says which; the live pair sits below the sheet's first view |
| 7 | Flexibility | 3 | Projected / Actual per player, ticks against the projection, compare per pair; no bench cost while live |
| 8 | Minimalist | 3 | The page block stays calm (one score pair, one dot); the sheet's head and lineup link push the pairs to row 4 |
| 9 | Recovery | 3 | Nothing fails; a false status (issue 1) is the nearest thing to a dead end |
| 10 | Help | 3 | State lines and sublines carry the explaining; the ticks and bars still have no key |

## Part 7's issues
Fixed: 2 (a starter's bare 0: a quiet BYE tag in the number's place, "No stats" for a played 0), 6 (the sheet now has "Change your
lineup"). Partly: 5 (the Show above "Change your lineup": the ask, in code, now names the lineup it locks; the frames can't show it,
and the order is unchanged), 7 (Projected's higher number is muted ink but still bold italic). Recurs: 3 (one decimal: "You lead by
39", issue 8 below; the Wk 9 plate's "122.1–98"), 4 (the bench louder than the starters, now under Actual: issue 7 below). Open: 1
(no W chip here, the week isn't final; untested), 8 (Actual pairs drop zero stats: Olave "1 rec TD", Collins none), 9 (bars: yours
at 55% when it lost reads as theirs' grey, Allen beside Stafford), 10 and 11 (small things, faces).

## Design specificity
Authored for this product. The live week reads as a broadcast: the score bug's wide italics for "168.3" and "146.5" on the art, a
red dot where "VS" stood, "NEXT KICKOFF" and "• LIVE" in the tag row's caps, BYE as a quiet tag in the number's slot. The weakest
parts are the generic ones: "of 113.3 proj" is a progress-bar's grammar where the week runs past it, and the pair rows' bars and
ticks are chart chrome with no key, not the Prime Time voice.

## What's working
- **The page tells the week's truth** (before `p8-before/Tinkerer/page-S3.png` against `p8-live1/Tinkerer/page-S3.png`): the
  before said "You're set · projected to lose by 13.3" over a week 8 of 9 played; the after leads with the score pair in
  `type-score`, "You lead by 21.8 · 1 of your 9 still to play" under the pairs, "NEXT KICKOFF" in the tag row, and the door row
  renamed "Each player's points". One pair of numbers leads, as R1 asked.
- **Held stays held on the page** (`p8-after-live/Fan/page-S3.png`): no score, no dot, no tag-row state; the totals are "proj"
  muted; one action with an eye. R4 holds on the first view.
- **The Actual lens is a box score with a verdict per player** (`p8-after-live/Tinkerer/matchup-S3-whole.png`): green ticks down
  the column say who beat his projection (Stafford, Diggs, Olave, Collins, Gibbs, McBride, Taylor) and grey who didn't (Allen,
  McCaffrey, Henry) without a word; Jacobs carries a live dot and "of 15.3"; Pickens and J. Williams say BYE where a number would
  be.

## Priority issues

### P0
None seen.

### P1
1. **[P1] The held sheet states a false status and has no Show.** Frame `p8-after-live/Fan/matchup-S3.png`: the page says "All
   played · scores hidden" with its Show (now "Under way · scores hidden"); the sheet one tap down says "You vs Drive-by · final
   once the box scores are in", the shown state's words, under projections only. Grandma reads "the results aren't in yet", which
   is wrong (they're hidden, for her), and the sheet gives her no way to show them; part 7's fix (the held sheet's own Show) doesn't
   reach a week held by the shield. Cause: `matchupWords` (game-week.tsx:848) knows only own-pace holds (`revealFirst`,
   `catchUp`); a shield hold falls to the live branch (851-857) with `weekLive` null, so its count says "final"; `weekShow` comes
   back empty there. Fix: one held test for both holds; held subline "You vs Drive-by · Wk 10's scores are hidden for you" (before
   all have played: "… · under way · scores hidden"), and the page's same Show under the head (the shape's "held: Show once in the
   head"). Command: harden, then clarify.

### P2
2. **[P2] "of 113.3 proj" reads as a fraction the week has passed.** Frames `p8-after-live/Tinkerer/page-S3.png` and
   `matchup-S3.png`: "185.5 / of 113.3 proj", "146.5 / of 126.6 proj"; on the sheet "JACOBS 17.2 / of 15.3". "Of" promises a share
   of a whole; at 164% grandma sees a broken number. Fix: "113.3 proj" (the number, then the word, as before kickoff) muted under
   the points, or, for the data lover, "+72.2 on proj"; the pair row the same ("15.3 proj"). Command: clarify.
3. **[P2] "Still to play" never says who, and says it of a man playing.** Frame `p8-live1/Tinkerer/page-S3.png`: "1 of your 9
   still to play", and nothing in the nine rows marks Jacobs (no kickoff, no tag) between games. In `p8-after-live` Jacobs is
   playing and the line still says "still to play". Fix: name him when it's 1 or 2 ("You lead by 21.8 · Jacobs plays Mon 8:15 PM";
   live: "You lead by 39.0 · Jacobs playing now"), counts only from 3 ("3 playing, 2 to come"); the sheet's subline the same words.
   Command: clarify.
4. **[P2] The live player is below the sheet's first view, under a link that does nothing.** Frame
   `p8-after-live/Tinkerer/matchup-S3.png`: the first 844 px hold the title, a two-line subline, the head, "Change your lineup",
   the switch and pairs 1 to 3; Jacobs, the only thing changing, is pair 5. "Change your lineup" stays on the sheet while the page
   (same moment) has dropped it, every starter's game under way. Fix: one rule for both (`someOpen`, game-week.tsx:953, against the
   page's); once the week is under way the link moves under the pairs; the subline names the live man (issue 3), and tapping it
   scrolls to his pair. Command: layout.
5. **[P2] A pair against a BYE has no winner.** Frame `p8-after-live/Tinkerer/matchup-S3-whole.png`: "J. TAYLOR 48.1", the week's
   biggest score, and "S. DIGGS 13.1" are muted, their bars at 55%, because a BYE's value is null and `win` needs two numbers
   (PairRow, game-week.tsx:1520). The data lover reads two of his best rows as losses. Fix: in Actual a BYE counts 0 for the pair's
   winner; the bar full ink. Command: polish.
6. **[P2] A starter on a BYE keeps a projection.** Before frame `p8-before/Tinkerer/matchup-S3.png`: "13.7 G. PICKENS #3 · 5.1 rec
   · 80 rec yds · 0.5 rec TD"; the after frames show him BYE, and Forgetter's "126.6 proj" in every frame still counts his 13.7.
   An expectation for a game that doesn't exist (R4's trust). Verify whether the fixture's byes are its own (a slate missing that
   team's game); if real data can do it, a BYE's projection is "BYE" in the Projected lens too and leaves the side's total. Command:
   harden.
7. **[P2] The bench ignores the switch, and outshouts the starters.** Same frame: under Actual, "BENCH · PROJECTED" with
   "16.8", "15.9", "16.4" in bold italic full ink, while starters who lost their pair ("20.3", "13.6") are light and muted.
   `lensWord` (game-week.tsx:959) is "projected" whenever the week isn't final. The shape: Actual's kicker "BENCH · THIS WEEK", what
   each scored sitting. Fix: the bench follows the lens; its numbers regular weight, muted; win-green only where a benched man beat
   the starter he could have replaced (bench cost). Command: quieter, then polish.
8. **[P2] Decimals drop on the page.** Frame `p8-after-live/Tinkerer/page-S3.png`: "You lead by 39" between "185.5" and "146.5";
   the Wk 9 plate "122.1–98". this-week.ts:251-252 use `fmt`, the head uses `proj1`. Part 7's issue 3, now on the state line. Fix:
   one formatter for a sport's week, one decimal always ("39.0", "98.0"). Command: polish.
9. **[P2] "Show all" doesn't say what.** Frame `p8-after-live/Fan/page-S3.png`: an outlined "Show all" beside "scores hidden",
   inside one league's week; it shows that week's games (the ask names them and the lineup it locks, with Hide again after), but
   "all" reads as every score on the account, the shield's own button. Fix: "Show Wk 10" in the week block (the shield keeps "Show
   all"); the ask's title for a week ("Watching it live?") becomes "Show Wk 10's scores?". Command: clarify.

### P3
10. **[P3] Sublines orphan a word.** Sheet frames: "1 of your 9 still to / play", "final once the box / scores are in": the arrows
    and close take the line's right third. Fix: shorter words (issue 3) or the subline full width under the title row. Command:
    layout.
11. **[P3] One score, two faces.** The page's head totals are the score bug's wide italics; the sheet's "185.5" is condensed bold
    italic, 34 px. Fix: the sheet's totals in `type-score`. Command: typeset.
12. **[P3] The tag row's LIVE is quieter than the week's tag.** `p8-after-live/Tinkerer/page-S3.png`: the green "WK 10" wedge, then
    "• LIVE" as plain caps; DESIGN.md has a `live-tag` (live-red wedge) for this. Fix: LIVE wears `live-tag` while a starter plays.
    Command: polish.
13. **[P3] Small things.** DEF "allowing 7 to 13" is a scoring bracket, not a stat ("10 pts allowed"); "-3 rush yds" with a hyphen
    (a true minus); "6 SACK" caps among lower-case stats (carried); the 6 px live dot on Jacobs' face sits on the page's outer
    gutter, the page's only per-player sign of live. Command: polish.
14. **[P3] Carried:** the bars' key and Yours Is White (part 7's 9), Actual pairs on the same stats (8), faces (11).

## Personas
- **Grandma (Joanna, forgets):** Tinkerer's page now answers her at a glance: two big numbers, "You lead by 21.8". She doesn't know
  who's still to play (3), and "185.5 of 113.3" looks like a mistake (2). As Fan, held, the page is safe and simple, but the sheet
  tells her the results aren't in (1), and "Show all" might be everything (9).
- **The data lover (Conor, tinkers):** reads the ticks down the Actual column and loves it; scrolls past the dead lineup link to
  find Jacobs (4); sees Taylor's 48.1 drawn as a loss (5) and Pickens projected 13.7 then BYE (6); wants what his bench scored and
  gets projections (7).

## Questions to consider
1. The shape's open choice (A: no points on the page's rows; B: each row's points): now that the week is live, should only the
   live or still-to-come row carry something (Jacobs "17.2" or "MON 8:15"), so the page says who without the sheet?
2. Shield-held and own-pace-held: one held state with one set of words on page and sheet, or two that say why?
3. Should "proj" under a live score become a pace ("+72.2 on proj"), the number the data lover actually wants?

Questions skipped: this ran as the lane's check sub-agent; the questions go to the main session.
