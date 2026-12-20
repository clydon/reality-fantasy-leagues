# Lane 6 part 11: PFD evaluate (S1, a week of picks before the first lock, over, tied and archived)

Perception-First Design evaluate, 2026-12-20, from frames only (390 x 844, 2x) and each label's `shots.json`. Frames under
`.ui-atlas/stories/game-types-sports/`: `p11-before-after/{alex,riley,casey}/…`, `p11-over/{jordan,alex,riley,sam}/…`,
`p11-over-after/{sam,casey,alex}/…`, `p11-tied/{alex,riley}/…`, `p11-archived-after/alex/league`, `p11-archived/alex/page-S1`.
Judged against [l6-glance-first-view.md](l6-glance-first-view.md)'s R1-R5 and the words in [l6-glance-spec.md](l6-glance-spec.md).
Citations are the plugin corpus's only (`mvs-psychology-reference.md`); rule ids are its `heuristics/universal/*.yaml`. The plugin's
HTML rebuild and insight log were skipped (no code edits asked), as in parts 9 and 10.

## Context (step 0)
- **Configuration:** the couch's NFL Week 12 Pick'em (7 games, a point a right pick, places by points) beside the matchups' question
  games (Who wins, More than 41 points?…). Everyone holds scores by default. alex plays (3 picks left before the first lock), Riley
  all picked, Jordan wins the week alone (`p11-over`) or ties alex (`p11-tied`), Sam holds, casey watches.
- **Audience:** grandma's first view (is a pick due from me, how did I do, is anything hidden) and the data lover one tap down.
- **Design system:** custom Prime Time tokens on Tailwind; confidence 85.
- **Not scored:** display-caps game names inside the league tab's rows (a pending type pass); the test clock's dates.
- **Frames:** the bells in `p11-over` were shot before the "Week 12, never Game 12" fix and were not re-shot; that fix is unverified.

## What's noticed first, and the load

| Frame | Noticed first | Load (chunks in the first view) |
|---|---|---|
| alex home (before) | Survivor's Up next; sports only as "Scores · 1 due · 3 games" | Up next, On TV, Scores strip, Your shows |
| alex games sheet (before) | the yellow dots (five, shows and sports alike) | 4 show rows, 3 sports rows; "Finish your picks (3 to go) · locks Wed 1…" cut |
| alex league (before) | "Bills at Chiefs", then 8 rows of "Your pick: …" already made | 9 rows, none due; the due S1 row and Cowboys Who wins ~2,200 px down |
| alex page-S1 (before) | "This week's picks", "4 of 7 picked · next locks Today 1:00 PM" | Plate, "+1 for each right" on its own line, a "Pick the likely winners · 1 game" box, 4 picked games |
| alex bell (before) | "3 picks left · 1:00 PM" (no day) | 3 lines; good |
| riley page-S1 (before) | "7 of 7 picked · next locks Today 1:00 PM" | Plate and the schedule; no T1 zeros, no scenario |
| casey league / page (before) | 4 outlined Join buttons, "N playing" / the yellow Join | League: a stack of Joins; page: "You're not playing" + Join, a second "Join with the likely winners" box |
| jordan / riley page (over) | the hero "5" / "3 right of 7", then the graph | Plate, verdict line, graph, 4 standings rows |
| alex league (over, tied, over-after) | "Your picks 8 of 16 right this season", then "Week 12 picks · Jordan won · you were 2nd" | Season card, S1 row, a results block of 4 rows with ✕/✓ chips |
| alex bell (over) | three flag lines, right and wrong alike | 4 lines; "Jordan won Game 12 picks" |
| sam bell (over, held) | four flags: "… is over · Your pick's result is waiting", "Results ready: Game 12 picks" | 4 identical lines, no Show |
| sam / casey page (over-after, held) | "Week 12 over" / "Week 12 is over · Alex, Jordan and 2 more played"; "7 scores hidden Show scores" | Plate, a one-line Show link, a sentence, 4 name-only rows |
| casey league (over-after) | "A game · Giants at Eagles", a grid of starters | No trace of the couch's Week 12 |
| alex games sheet (over-after) | "Eagles at Jets · 0 of 4 right · 1 to go" | Week 12 picks gone from Sports |
| alex/riley page (tied) | the tied end of the graph: two faces on one "5" | "It's over: you tied Jordan for 1st"; "1st, 1st, 3rd, 4th" |
| alex league (archived-after) | the season card, then Results | Week 12 picks off the tab; rows' pick first ("Over 41.5 · Riley and Sam …") |

## Foundation (L0): 76
- Strengths: the pages hold to four or five chunks: plate, verdict, graph, standings (Cowan 2010; F-CL-004 passes). Casey's league
  folds 17 joins to four and "13 more to join". The held standings carry no zeros and no T1.
- **Major:** alex's league tab before the first lock leads with nine rows of picks already made under two matchup heads; the two
  rows that need him (Cowboys at Giants' Who wins, "This week's picks · 3 to go") sit at about 2,200 of a 6,300 px page. The settled
  rows are the extraneous load the due ones must be found through (Sweller 1988; F-PD-001).
- **Minor:** the held page spends four 48 px rows on names alone, plus a sentence to say why ("places show once you show the
  scores"); one row of faces with "all 7 picks in" says it in a fifth of the height.

## L1, first impression: 78
- Strengths: the tie reads in one glance on the graph (two faces on one "5", the white line yours); "1st, 1st, 3rd" ranks the tie
  correctly. The held pages lead with the state ("Week 12 over") and the hidden count, not a guess (Lindgaard 2006).
- **Minor (carried):** the over page's loudest mark is the count ("5 right of 7"), the verdict ("It's over: you won the week.")
  regular weight under STANDINGS and repeating "Week 12 over" one line above. A win is the week's news and is not its strongest mark
  (Fogg 2003).
- **Minor:** in the bell a right result, a wrong one, a week's result and a held one share the flag icon; nothing tells them apart
  before reading (L1-FI-003).

## L2, processing fluency: 74
- Strengths: one shield word ("hidden") on every frame; one name a game ("This week's picks" during, "Week 12 picks" after); the
  tied and lost lines match the spec on row, page and push ("You and Jordan tied for 1st", "Jordan won · you were 2nd").
- **Major:** the results row's pick is squeezed to nothing. `shots.json` holds "More than 41 points? · Over 41.5 · · · Riley and Sam
  won · you 3rd", the frame shows "· Riley and Sam won · you 3rd" with an orphan separator (over, tied and over-after alike); on "Who
  scores more in the 1st half?" the ✕ chip lands on "3rd". Three clauses fail R1's six words, and the flex row drops the clause that
  matters most, your pick. The archived frame shows the pick first and cuts the rest ("Riley and Sa…"), so the fix holds only there.
- **Minor:** one line in two grammars: "Finish your picks (3 to go)" on the sheet, "Finish your picks · 3 to go" on the tab; the spec's
  "Pick 3 more" in neither (Reber & Schwarz 1999).
- **Minor:** "+1" still rides glances ("Who wins? · +1 · locks Wed 1:00 PM"; the page's "· +1 for each right" wrapping onto its own
  line led by a dot); the glance spec leaves it out.
- **Minor (unverified):** "Game 12 picks" in both over bells (shot before the fix).

## L3, perception bias: 79
- Strengths: R4 holds. Sam's and casey's held pages show no place, no tick, no order by result; the held bell says only "is over ·
  your pick's result is waiting"; Riley's tied bell names the winners and his own 3rd only after his shield is off (Clark 2013).
- **Minor:** two deadlines for one move: the page says "next locks Today 1:00 PM" (a game alex already picked), the sheet "locks Wed
  1…" (his first unpicked, truncated), the bell "1:00 PM" with no day. Each true; the person can't tell which is his.
- **Minor:** "You +3" on a hidden card's pick bar reads as a +3 score beside "Hidden" and the page's "+1 for each right".
- **Minor:** a final game's sheet line says "0 of 4 right · 1 to go" while the tab says "Settling"; "7 of 15 this week" on the season
  card beside the page's "4 right of 7" gives two "this week" counts.

## L4, decision architecture: 70
- Strengths: casey's page is one clear move ("You're not playing" + the one yellow Join); the over and tied states drop every move;
  the held page's Show is beside its count.
- **Major:** before the first lock the due move is the screen's yellow only on the Games sheet (among four show dots). The league tab
  has no dot on either due row, and the page's first view has no "Pick 3 more" plate and shows four games already picked; the three
  to pick are below the fold. "Pick the likely winners · 1 game" offers one of the three (R5; Thaler & Sunstein 2008).
- **Major:** a week over vanishes from two views: alex's Games sheet (over-after) lists only Eagles at Jets, and casey's league tab
  shows only the starter grid. The spec gives both a row ("Jordan won · you were 2nd"; casey's "Jordan won"). Removing Join was right;
  removing the result leaves the watcher no way to the couch's week (Pirolli & Card 1999).
- **Minor:** the held bell gives four "waiting" lines and no Show; the page's Show is a text link, not a 44 px slot that asks first.
- **Minor:** casey's page offers a second join ("Join with the likely winners · 5 games") under the yellow Join (Hick 1952).

## Requirements

| | League tab / sheet / Home | Page / bell |
|---|---|---|
| R1 three chunks; line ≤ 6 words, one number | **Fails** on results rows (pick · who won · your place, the pick dropped) | Met on the plates; "+1 for each right" an extra line |
| R2 the slot first: dot, chip or eye | Met on results (✕/✓, clock); **not met** on S1's row (the place in the line, no chip) and due rows (no dot) | n/a |
| R3 "hidden", one name, one grammar, one row | Met for "hidden" and the names; two grammars for "3 to go" | "Game 12" unverified |
| R4 held never varies; results only unshielded | **Met** (held pages, sam's bell) | **Met** |
| R5 one yellow on the soonest pick; Show in the slot; one tap to the page | **Not met** on the tab (no dot); the sheet's yellow shared with shows | Page: no due plate; Show a link |

## Overall: 76/100
`(76 x 1.5 + 78 + 74 + 79 + 70) / 5.5 = 76.2`. A different surface from part 10's S3 (80), so not a regression in kind: the held
rule (R4), the tie and the vocabulary are sound; the score is held back by where the due move sits before the first lock, the results
row that drops your pick, and a week over that leaves the sheet and the watcher's tab. Spread 70-79, no dependency caps. Anchor:
"good", middle of band.

## Top fixes
1. The results row says the pick and the chip only ("Over 41.5" + ✕); who won and your place go one tap down; never let flex shrink
   the pick (L2, R1): about +1.5.
2. Due first: on the league tab a "Needs you" group above made picks, each due row with the dot; the page's plate "Pick 3 more ·
   locks Wed 1:00 PM" in the yellow with the three games to pick first (L4, L0, R5): about +2.
3. One deadline everywhere, the first unpicked game, with its day: page, sheet (no truncation) and bell (L3): about +1.
4. A week over keeps its row until archived: the sheet's "Jordan won · 2nd", casey's "Jordan won" (or "Week over · 7 results hidden ·
   Show") (L4, R3): about +1.5.
5. Re-shoot the over bells for "Week 12"; give result and held lines their own marks (tick, cross, eye) (L1, L2): about +0.5.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
