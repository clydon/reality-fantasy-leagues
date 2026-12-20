# Lane 6 part 10: PFD evaluate (S3, a Season league's week while it's played: part 9's leftovers)

Perception-First Design evaluate, 2026-12-20, from frames only (390 x 844, 2x). Frames under `.ui-atlas/stories/game-types-sports/`:
before `p9-after-live/{Tinkerer,Fan}/{page,matchup}-S3{,-whole}.png`, `p9-secret/Tinkerer/…`; after `p10-a/{Tinkerer,Fan}/…`,
`p10-secret/Tinkerer/…` (same names). Judged against [l6-p6-s3-shape.md](l6-p6-s3-shape.md)'s R1-R5 and part 9's top fixes
([l6-p9-pfd-eval.md](l6-p9-pfd-eval.md), **77**). Citations are the plugin corpus's only (`mvs-psychology-reference.md`); rule ids are
its `heuristics/universal/*.yaml`. The plugin's HTML rebuild and insight log were skipped (no code edits asked), as in part 9.

## Context (step 0)
- **Configuration:** head to head, 9 starters, projections kept as the week kicked off, each starter locks at his kickoff. Tinkerer vs
  Forgetter Wk 10, Monday night with Jacobs on (`p10-a`); starters kept secret till each kicks off, Sunday 1 PM games on, Jacobs and
  Myers to come, Broncos D/ST held (`p10-secret`). Fan vs Drive-by under the shield (`p10-a/Fan`).
- **Audience:** grandma's first view (how it stands, who's still playing, anything to do) and the data lover one tap down.
- **Design system:** custom Prime Time tokens on Tailwind; confidence 85.
- **Not scored:** test-clock kickoffs, the sheet's condensed-caps names, the tape's live points equal to finals.
- **Frames:** `p10-a` was shot 4 minutes before the commit: its table carries part 10, its heads don't ("113.3 proj", "107.0 proj"
  still italic; `p10-secret`, shot after, has "119.1 proj" upright). Fan's lineup link is therefore unverified (L4).

## Part 9's top fixes, checked
1. The pre-kickoff cell says it's to come: **met in part** ("15.3 proj", "8.8 proj", worded and upright; the sheet still says the
   kickoff instead, "MON 1:17 PM").
2. Muted means one thing: **met** on the page and in the sheet's names; the sheet's live lower is regular weight (see L2).
3. The sheet's move under the head while a man is to come: **met** ("On now: … ⌄  Lineup ›", `p10-secret/Tinkerer/matchup-S3.png`).
4. One move rule; the held hatch visible: **eye-slash met** (Broncos D/ST); **move rule unverified** (Fan's page still shows it).
5. The season table follows the head; the jersey number truncates before the surname: **met** ("of 97.6"; "C. MCCAFFREY" whole,
   "#23" under). "SET" while live and "of" under a record carried.

## What's noticed first, and the load

| Frame | Noticed first | Load (chunks in the first view) |
|---|---|---|
| Page, Mon | "185.5 / 146.5"; then the white points down the centre (48.1, 37.5, 36.7, 26.9) | Tag, head, table (18 numbers, 9 captions), link, state line, last week (ends 790 of 844) |
| Page, secret | "139.3 / 46.1"; nine red dots; the hatched column | Table, lock line, 3-line state line beside "Show Wk 10", lineup link at the fold; Wk 9 below |
| Sheet, Mon | the two scores; "• On now: Jacobs ⌄" | As part 9 |
| Sheet, secret | "• On now: J. Allen, S. Diggs, N. Coll… ⌄  Lineup ›" | 3½ pairs; live rows 4-5 lines |
| Page, Fan held | "107.0 proj / 119.8 proj"; the outlined Show | No per-player numbers; the lineup link under the Show |

## Foundation (L0): 81
- Strengths: the row is no longer over-full: the surname whole on one line, the number a caption under it; nothing truncates on the
  page's table ("BRONCOS D/ST", "C. MCCAFFREY"). The chunk count holds (Cowan 2010; F-CL-004 passes).
- **Minor:** the table grew about 36 px; on the secret page "Change your lineup" sits on the first view's last line and the Wk 9
  plate leaves it.
- **Minor (carried):** Henry's 1.4 still draws a 6 px square detached from its tick; secret live rows 4-5 lines.

## L1, first impression: 83
- Strengths: unchanged gist, the score then the winners down the middle (Lindgaard 2006); the eye-slash reads as "hidden" at a
  glance, the shield's own symbol rather than a hatch near-invisible on the photo.
- **Minor (carried):** the verdict line ("You've clinched it") is still 15 px muted under nine rows (Fogg 2003).
- **Minor (carried):** nine red dots on the secret page: the dot marks the common case and stops popping.

## L2, processing fluency: 80
- Strengths: part 9's major is fixed. Grey is one meaning on the page (a settled pair's lower: Allen 20.3, McCaffrey 13.6, Henry 1.4,
  Little 13.0); a live man is full ink (Jacobs "• 17.2"); a projection has its own style (upright plain figures plus "proj") and
  the score its own (italic). Similarity now groups like with like (Wertheimer 1923; Reber & Schwarz 1999). Hidden (eye-slash) and
  secret (hatch) no longer share a mark.
- **Minor:** the sheet draws a live pair's lower in regular weight (Jacobs 17.2 against bold 36.7), the page in bold: weight alone
  reads as muted beside bold neighbours, so the sheet keeps a ghost of the old second meaning.
- **Minor:** a projection is now `foreground/90`, brighter than a settled grey score: the expected outranks the real in lightness.
- **Minor (frame):** `p10-a`'s heads still in the score face (stale shot), so the shown and held heads are unproven.

## L3, perception bias: 80
- Strengths: R4's first half now holds on the page: "Jacobs 15.3 proj" is an expectation said as one, not a result among results.
  A secret side's head drops its projection ("46.1" alone) instead of a 31.5 that implied a rout; the season table's "of 97.6"
  agrees with the head (Clark 2013: one prediction per fact).
- **Minor:** page and sheet still give a man to come two different facts (projection vs kickoff); each true, neither whole.
- **Minor (carried):** the season table's Wk 10 "SET" while live, "of 113.3" under a record; Your Team's season total "of 11.7 proj".

## L4, decision architecture: 76
- Strengths: "Lineup ›" beside "On now" keeps the one open move under the head while a man is to come (R5; Thaler & Sunstein 2008).
- **Major (unverified):** Fan's held page still offers "Change your lineup" in the only frame; the code's rule returns "changeable"
  for a lineup with no games data (`lineupChangeable`, game-week.tsx:200) and the page skips the test when the lineup is null
  (game-page.tsx:300). A move offered and then refused costs more than one never shown.
- **Minor:** the secret page's line is four clauses on three lines beside "Show Wk 10", the last ("Forgetter has 6 to come")
  repeating the lock line above it; the Show still names the week, not the one hidden game (Pirolli & Card 1999).
- **Minor:** "On now: J. Allen, S. Diggs, N. Coll…" cut by "Lineup ›"; yours first, "+N".

## Requirements

| | Page (first view) | Sheet / whole |
|---|---|---|
| R1 one pair leads; projections muted, "proj" | Met; projections upright and worded | Met |
| R2 opponent, standing, action without scroll | Met (the secret page's action on the last line) | n/a |
| R3 four chunks; ≤ 3 marks a side | Met: face, name over number, points (+dot) | Met for the pairs |
| R4 expectation ≠ result; held draws nothing | **Met** (proj worded; eye-slash; no proj for a secret side) | Met; to-come differs from page |
| R5 action under its state line; sheet opens right | Met (Tinkerer); **unverified** (Fan held) | Met ("Lineup ›" beside On now) |

## Overall: 80/100
`(81 x 1.5 + 83 + 80 + 80 + 76) / 5.5 = 80.1`. Part 9 scored 77. The batch closes part 9's L2 major and most of L3's; the gain is
held back by an unproven move rule and the sheet's regular-weight live lower. Spread 76-83, no dependency caps. Anchor: "good",
top of band, at the edge of "strong".

## Top fixes
1. Prove the lineup rule: re-shoot Fan; a sport's begun week with no games data is not changeable, a null lineup offers no lineup
   move (game-week.tsx:200, game-page.tsx:300) (L4; R5): about +1.5.
2. One weight rule for an unsettled pair on both surfaces: both bold until settled, then the lower regular and grey together
   (game-week.tsx:1692 against :155) (L2): about +1.
3. One to-come cell on both: "MON · 15.3 proj", the projection in muted ink, never brighter than a settled score
   (game-week.tsx:160-163, :1676-1680) (L3, L2): about +1.
4. The secret line drops the theirs clause while the lock line shows (this-week.ts:116); one hidden game's Show names him (L4): about +1.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
