# Lane 6 part 9: Impeccable critique

2026-12-20. Lane 6's check, step 1 of 3, on part 9: S3's live week, a Season league's week (head to head, 9 starters QB, 2 WR,
2 RB, TE, W/R/T, K, DEF) while it's played, on E3's taped NFL season, Wk 10. Built: each starter's points on the page's paired
table once his game starts (a red dot while on, the pair's lower number muted), his projection muted and upright before kickoff,
"Bye" for a bye; the live state line by name ("You've clinched it · up 39.0 · Jacobs on now", "you need …", "X needs …"); the
sheet's "On now: Jacobs ⌄" / "Next: …" that scrolls to his pair and flashes it, "Change your lineup" under the pairs once a game of
yours has kicked off; one bar colour a side; a week's Show named ("Show Wk 10", the ask "Show all of Wk 10?", games to come
included); starters kept secret till each kicks off (hatched on page and sheet, their bench hidden); the compare with the week so
far, projections kept as the week kicked off (no frames). Look: DESIGN.md (Prime Time). Previous: [l6-p8-critique.md](l6-p8-critique.md), 29/40.

Frames (390 x 844, 2x) under `.ui-atlas/stories/game-types-sports/`: before `p8-after-live/{Tinkerer,Fan}/{page,matchup}-S3`,
`p8-live1/Tinkerer/page-S3.png`; after `p9-after-live/Tinkerer/{page,matchup}-S3{,-whole}.png` (Monday night, Jacobs on),
`p9-after-live/Fan/{page,matchup}-S3{,-whole}.png` (held: Show Wk 10), `p9-sun/Tinkerer/{page,matchup}-S3.png` (Sunday night,
Jacobs to come), `p9-secret/Tinkerer/{page,matchup}-S3{,-whole}.png` (starters secret, Sunday 1 PM games on).
Method: assessment A single context (frames and the code they render: `PairStrip`, `WeekBlock`, `MatchupTitle`, `MatchupBody`,
`PairRow`, `PairedLineups`, `CompareBody` in `src/new/show/game-week.tsx`; `liveWords` in `src/new/show/this-week.ts`;
`ShowButton` in `src/new/sports/scores.tsx`; `src/new/sports/show-ask.tsx`; `git diff da938560..HEAD`); assessment B the detector
on `src/new/show/game-week.tsx`: exit 0, 0 findings (source patterns only; stills-only review, no browser overlay). Not counted:
the fixture's kickoff times ("Sun 10:06 AM", "Mon 12:47 PM"), p9-secret's live points equal to finals (the tape's stamp), the
sheet's condensed-caps names (the type pass's leftover), anything the stills can't show (the ask, the jump's scroll and flash, the
toast). Not persisted to `.impeccable/critique/` (this file is the record).

## Score: 30/40 (Good)

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Status visible | 3 | The held sheet tells the truth now; p9-secret's page offers "Show Wk 10" beside shown scores and never says what's hidden (issue 1) |
| 2 | Real world | 3 | The standard fantasy matchup view, read in one pass; "113.3 proj" no longer a fraction; "allowing 7 to 13" carried |
| 3 | Control | 3 | The jump to the live pair; the lineup link moves under; Fan's held sheet has no lineup link the page has (issue 5) |
| 4 | Consistency | 3 | BYE counts 0, one bar colour a side; page and sheet still disagree on a man to come (proj vs kickoff) and the lineup link |
| 5 | Error prevention | 3 | "Show Wk 10" says which and its ask says games to come are included; a secret side's projection undercounts (issue 3) |
| 6 | Recognition | 3 | "Jacobs on now" by name; "1 of yours to come" still doesn't say who on the page, and his projection sits where scores sit (issue 2) |
| 7 | Flexibility | 3 | Jump to his pair, compare with the week so far, Projected / Actual; still no bench cost while live |
| 8 | Minimalist | 3 | The table carries the week without the sheet; rows now crowd: "#17 20.3", "C. MCCAFF…" (issue 4) |
| 9 | Recovery | 3 | Nothing fails; Hide again on the Show covers games to come |
| 10 | Help | 3 | The secret line ("Forgetter's other 6 show as each kicks off") explains itself; bars and ticks still have no key |

## Part 8's issues
Fixed: 1 (the held sheet: "under way · scores hidden" and its own "Show Wk 10"), 2 ("113.3 proj", no "of"), 4 (the jump in the
link's place, the link under the pairs; Jacobs one tap from the first view), 5 (a BYE counts 0: Diggs 13.1 and Taylor 48.1 bold,
full bars), 6 (Forgetter's "97.6 proj", the byes out, kept as it kicked off), 9 ("Show Wk 10"). Partly: 3 (on now by name; to come
counted, "1 of yours to come", issue 2), 7 (live Actual's bench has no numbers now, so no longer louder; the held/projected bench
still bold full ink beside muted starters, `p9-after-live/Fan/matchup-S3-whole.png`; no bench cost), 8 (the state line's "39.0";
the Wk 9 plate's "122.1–98" recurs). Recurs: 10 (orphans: "You've clinched it · / up 39.0", "scores / hidden" on sheet and page).
Open: 11 (two score faces), 12 (LIVE as plain caps, not `live-tag`), 13 ("allowing 7 to 13", "-3 rush yds", "6 SACK"), 14.

## Design specificity
Authored for this product. Part 9 completes the broadcast reading: the table is now a box score you can take in from the couch,
QB against QB with each man's number on the slot's side, a red dot beside the number that's moving, "BYE" in a quiet tag, and the
head's score bug above. The state line speaks like a commentator ("You've clinched it · up 39.0 · Jacobs on now"). The weak parts
are the type: points and jersey numbers in the same italic numerals side by side, and a projection told apart from a score only
by being upright and 3 px smaller.

## What's working
- **The page answers the week without a tap** (`p9-after-live/Tinkerer/page-S3.png` against `p8-after-live/Tinkerer/page-S3.png`):
  every starter's points across the slot, the lower muted, Pickens and J. Williams "BYE", and the line "You've clinched it". The
  data lover reads who won each slot down the centre; grandma reads two numbers and one sentence.
- **The jump puts the one changing thing one tap away** (`p9-after-live/Tinkerer/matchup-S3.png`): "• On now: Jacobs ⌄" where a
  dead lineup link stood; in `p9-sun`, "Next: Jacobs · Sun …" with the link moved under the pairs, so the first view is the week.
- **Held says which and what** (`p9-after-live/Fan/{page,matchup}-S3.png`): "Under way · Wk 10's scores hidden" and "Show Wk 10"
  on both, the sheet no longer claiming "final once the box scores are in".

## Priority issues

### P0
None seen.

### P1
1. **[P1] A Show beside shown scores, with nothing saying what it hides.** Frame `p9-secret/Tinkerer/page-S3.png`: a live week,
   "139.3", nine starters with points, and "You lead by 93.2 · 7 of yours on now · 2 of yours to come" next to an outlined
   "Show Wk 10". Broncos D/ST's game is held (the sheet's whole frame hatches it), but on the page its row is blank: the held
   hatch (`held-hatch h-2.5 w-7`, game-week.tsx:161) doesn't read on the art. Grandma: "I can see the scores, what's Show for?";
   and "7 of yours on now" counts the held man as on (this-week.ts:88), and the lead is stated as if complete. Cause: `begunHeld`
   (game-week.tsx:235) now fires on any held player; `liveWords` has no word for a held one. Fix: say it: "You lead by 93.2 ·
   Broncos D/ST hidden" (two or more: "2 of yours hidden"), the button "Show Broncos D/ST" (or "Show the rest"), the page's hatch
   at the sheet's contrast. Command: clarify, then harden.

### P2
2. **[P2] A man to come shows a projection where scores sit, and isn't named.** `p9-sun/Tinkerer/page-S3.png`: "JACOBS #8 15.3"
   among "13.1", "37.5", "1.4", told apart only by upright 12 px vs italic 15 px (game-week.tsx:157); the line says "1 of yours to
   come". In `p9-secret` Myers "8.8" reads as his score beside Diggs' "13.1". The sheet says the same man's kickoff ("MON 12:47 PM").
   Fix: the page's to-come slot shows his kickoff day ("Mon"), as the sheet does, the projection one tap down; the line names one
   or two ("Jacobs to come"), counts from three (part 8's issue 3). Command: clarify.
3. **[P2] A secret side's projection counts only the men shown.** `p9-secret/Tinkerer/page-S3.png`: Forgetter "46.1 / 31.5 proj"
   against "139.3 / 119.1 proj": a projected 88-point rout that's an artefact of six hatched starters. Cause: `projTotal` over the
   shown ids (game-week.tsx:186, 941). Fix: a secret side's head drops "proj" (or "31.5 proj · 6 to come"), and the line says it:
   "You lead by 93.2 · Forgetter's 6 to come". Command: harden.
4. **[P2] The rows crowd: jersey numbers and points run together, names cut.** `p9-after-live/Tinkerer/page-S3.png`: "J. ALLEN #17
   20.3", "H. HENRY #85 1.4": two italic numerals a space apart; "C. MCCAFF…" truncated to fit "13.6". Fix: on the page's table drop
   the jersey number once a points column is there (the sheet keeps it), or set points in `type-score`'s face so a number reads as
   a score. Command: layout, then typeset.
5. **[P2] The held page offers "Change your lineup"; the held sheet doesn't.** `p9-after-live/Fan/page-S3.png` has it under the
   Show; `matchup-S3-whole.png` has none, top or bottom. Cause: the page reads the move list (`move`, game-week.tsx:332), the sheet
   `someOpen`/`yours` (game-week.tsx:981-982: every game kicked off, so closed). Part 8's issue 4 asked one rule for both. Fix: one
   test of "can I still change it" shared by both. Command: harden.
6. **[P2] The bench still outshouts the starters in Projected.** `p9-after-live/Fan/matchup-S3-whole.png`: "BENCH · PROJECTED"
   with "19.8", "15.7" bold italic full ink below starters whose lower numbers are light. Fix: the bench's numbers regular weight,
   muted; live Actual gets what each scored sitting (bench cost). Command: quieter.

### P3
7. **[P3] A live pair muted mid-game.** "• 17.2" Jacobs muted under Gibbs' 36.7 while on; p9-secret's Diggs muted against a live
   Collins. A verdict before the whistle. Fix: no muting while either man's game is on (game-week.tsx:124-128). Command: polish.
8. **[P3] Orphans.** Sheet sublines "· You've clinched it · / up 39.0", "scores / hidden"; the page's held line "Wk 10's scores /
   hidden" beside the Show. Fix: lower-case after the dot ("you've clinched it"), the subline full width. Command: layout.
9. **[P3] "On now: J. Allen, S. Diggs, N. Collins +6"** names both sides' men without saying whose; with nine on, the jump is less
   use. Fix: yours first, "+6"; theirs only when yours are none. Command: clarify.
10. **[P3] Carried:** the Wk 9 plate's "122.1–98", two score faces, LIVE without `live-tag`, "allowing 7 to 13", "-3", "6 SACK",
    bars' key. Code note: `liveWords` sits between `scoreWords` and its doc comment (this-week.ts:79-84).

## Personas
- **Grandma (Joanna, forgets):** the Monday page is the best yet: her points and theirs per man, "You've clinched it". She takes
  Jacobs' "15.3" on Sunday night for his score (2), and in a secret week sees a Show beside scores she can already see (1) and a
  93-point lead that isn't one (3).
- **The data lover (Conor, tinkers):** reads the slot winners down the centre, taps "On now: Jacobs" straight to his pair, opens
  the compare with the week so far. He trips on "#85 1.4" (4), wants the bench's points (6), and notices "31.5 proj" is nonsense (3).

## Questions to consider
1. A man to come on the page: kickoff day, projection, or both ("Mon · 15.3")? The sheet already says kickoff.
2. A held game inside a shown week: name it in the state line and on its Show, or show it with the rest by default once you've
   shown the week (the main session's "a week's Show covers games kicking off later" suggests the latter)?
3. A secret opponent: drop their projection from the head until all have kicked off, or show it whole (it names no one)?

Questions skipped: this ran as the lane's check sub-agent; the questions go to the main session.
