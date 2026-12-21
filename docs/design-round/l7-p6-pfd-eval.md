## Context discovery (step 0)

- **Audience:** couch members on a phone, mostly people who watch Survivor with friends and play many small games on it (the
  witness world holds 21 on one show). Two readers share the sheet: a grandma who reads the first words of each row and the chip, and
  a data lover who wants the margin and taps through for detail.
- **Intent:** the person opens Games from Home's bar to answer, for each game, "how am I doing, and is anything mine to do?", and to
  open the one that needs them. Operate, not convert: success is that twenty rows read as twenty different games and the due move is
  found without hunting.
- **Positioning:** a free social game app in a bold broadcast look (Prime Time: show art, wide italic score-bug chips, one chyron
  yellow, a win green). Character matters as much as clarity (product principle 8).
- **Business model:** none on this surface; the "conversion" is a tap into a game that needs you, and coming back next episode.
- **What's already working:** the show's art band groups the rows; the band now carries the fact every game on the show shares
  ("Finale next", "20 games start Ep 6"); each row's line is one fact in the game's unit with a name; the chip says the finish, in green
  when you won; the due move is the only yellow on the sheet.
- **Meta-level:** not a self-demonstrating site; execution quality matters as the hub's trust signal (results that read cleanly feel
  true), not as a portfolio.

Evidence: the 390 px frames in `.ui-atlas/stories/game-types/l7p6-after/` (mid-alex, final-alex, before-alex, before-riley, end-riley,
end-alex, archived-riley, draft-riley, draft-alex, mid-riley) and `l7p6-after-short/mid-alex`, against the before frames in
`l7p6-before/`, the requirements R1 to R5 in `l7-p6-games-pfd.md`, and the source (`src/new/couch/start-game.tsx`, YourGames). No
live page was fetched: the sheet renders only on the seeded witness world, so the screenshots and the JSX are the artifact.

## Design system detection

- Framework: Tailwind CSS v4 (utility classes throughout YourGames: `flex min-h-[60px] items-center gap-3 py-2`, `line-clamp-2`,
  `text-muted-foreground`, `border-t border-border`), with the project's own tokens on top (`text-row`, `text-detail`, `type-caption`,
  `bg-chyron-line`, `PlaceChip` tones `ink`/`good`).
- Component library: the app's own (PlaceChip, ShowArt, PartHead); no shadcn data-slot pattern on these rows.
- Confidence: 92.
- Notes: the Tailwind profile applies to spacing and class language; colour and type come from DESIGN.md's named tokens, so fixes
  below name those tokens, not Tailwind's palette.

## Heuristic rules (tier 1)

| Rule | Applies | Result | Evidence |
|---|---|---|---|
| F-CL-001 element count | yes | pass | 21 rows plus Start a new game; 9 to 10 rows a view |
| F-CL-002 / L2-TY-001 font families | yes | pass | two: the condensed display (band, chips, heads) and the body sans |
| F-CL-003 viewport | yes | pass | renders at 390 without horizontal scroll |
| F-CL-004 above-fold density | yes | pass | the band and about nine one-line rows; one block type |
| F-PD-001 progressive disclosure | yes | partial | Archive folds; the archive's open rows carry three facts a line |
| L1-FI-001 hero / opening | adapted | pass | the show's art band opens each group |
| L1-FI-002 primary action above fold | adapted (the due move) | **fail** in mid-alex, final-alex, before-alex | Weekly Calls' move is row 20 of 21 |
| L1-FI-003 hierarchy | yes | pass | name bold, line muted, chip at the right edge |
| L1-FI-004 image quality | yes | pass (draft frames: band has no art, a fixture gap) | |
| L2-TC-001 palette size | yes | pass | ink, muted, one yellow, one green |
| L2-TC-002 near-miss colour | yes | pass | none found |
| L2-SP-001 spacing | yes | pass | 60 px rows, even rules between |
| L2-BT-001 / L2-VS-001 control consistency | yes | minor fail | a won line takes the move's bold white; archive rows have no chip |
| L3-SP-001 social proof | n/a | | not a conversion page; names of the couch do this work |
| L3-FR-001 urgency audit | yes | pass | "locks Thu 8:00 PM" is a real lock |
| L4-CT-001 single dominant action | adapted | **fail** where the move is off-view | the only yellow is two screens down |
| L4-CT-002 label specificity | yes | pass, one fail | "4 playing" on 9 rows before the start says nothing of the game |
| L4-NV-001 trail | yes | pass | every row opens its game; the sheet closes |

## Foundation (L0): 72/100 (pass)

- **Reasoning:** a single-purpose list, chunked by show under its art, one row a game, one line a row. Working memory is spent only on
  each row's first words and its chip. The part's change removes the biggest extraneous load of the before frames: compare
  `l7p6-before/final-alex/games.png`, where 8 of 9 visible lines open "Finale next ·", with the after frame, where each line opens on
  its own fact. What still loads the reader is repetition in two states the band rule didn't reach, and a long list with no ordering
  by need.
- **Violations:**
  - **[Major] V-F-001:** before the start (`l7p6-after/before-alex/games-whole.png`), nine rows read "4 playing" (Couch Cup, Lineup
    League, Pool Party, Best Ball Bash, Bingo Night, Cut & Redraft, Secret Roles, The Market, Weeks Won). The repeated fact is
    extraneous: it can't tell the games apart and is true of every one. *Sweller 1988: extraneous load from presentation competes with
    the task; here the task is telling 21 games apart.*
  - **[Major] V-F-002:** the archive (`l7p6-after/archived-riley/games-whole.png`) opens 18 of 20 lines on "Ended Ep 13 ·" and carries
    three facts a line ("Ended Ep 13 · Alex won by 7 points · you were 3rd"), so the eye parses three chunks a row down 20 rows.
    *Cowan 2010: 3 to 5 chunks; three per row, multiplied by a column, exceeds it before the reader reaches the finish they want.*
  - **[Minor] V-F-003:** 21 rows in a fixed order with no grouping by need; the reader carries "did I see a dot?" across two screens.
    *Hick 1952: choice cost grows with the visible set; a due-first group shrinks the set that matters to one or two.*
- **Strengths:** the band states the shared fact once ("Finale next", `final-alex`); one fact a line mid-season (`mid-alex`); the
  Archive folds 20 finished games behind one 44 px row; the type system is two families.
- **Fixes:** V-F-001, before the start a row says what the game asks, from the same words Join In already shows
  (`l7p6-after/mid-casey/games.png`: "Draft who'll last longest", "Set your lineup each episode", "Pick who stays each episode");
  V-F-002, "ended Ep 13" once on the Archive head and a muted PlaceChip (`tone="ink"` at the muted ink) for the finish, leaving one fact
  a line; V-F-003, see L4.

## Layer 1, first impression: 62/100 (fail)

- **Reasoning:** the first phone view is handsome and legible: the show's art, a sentence-case fact under its name, nine rows in one
  quiet ink with italic chips. For an operate surface the "call to action" is the due move; in three of the states that matter most
  (mid-alex, final-alex, before-alex) the first view has none, because the one move (Weekly Calls) sits at row 20. The first view
  therefore says "nothing needs you", which is false.
- **Violations:**
  - **[Major] V-L1-001:** the due move is below the fold in `mid-alex/games.png`, `final-alex/games.png`, `before-alex/games.png`.
    *Fogg 2003, Prominence-Interpretation: an element that isn't prominent can't be interpreted; the move exists but doesn't register.*
  - **[Minor] V-L1-002:** `before-alex/games.png`'s band reads "20 games start Ep 6" over 21 rows, so the first fact a reader meets asks
    them to count. *Practitioner observation.*
- **Strengths:** the band's line sits on the art in white at 80 %, sentence case, no tag (R2 met); the green chip makes a won game
  visible at the 50 ms glance in `end-alex/games.png` without a word read. *Lindgaard 2006: colour and layout register before text.*
- **Fixes:** put a show's due rows first under its band, ordered by lock (the sports rows already do this, start-game.tsx line 552);
  say the band's count only when it matches what the reader sees ("Every game starts Ep 6"), else no count.

## Layer 2, processing fluency: 74/100 (pass)

- **Reasoning:** one ink for rows, one yellow for the move, one green for a win, consistent 60 px rows, chips in one face. Fluency is
  high where the lines are one fact. A few inconsistencies break the similarity grouping that makes the column read as one system.
- **Violations:**
  - **[Minor] V-L2-001:** a name in two cases on one screen: "Alex's turn in the draft" above "Waiting for alex to start the draft"
    (`draft-riley/games.png`). *Reber & Schwarz 1999: disfluent presentation reads as less true; a lowercased name reads as a glitch.*
  - **[Minor] V-L2-002:** a won line uses the move's treatment (semibold, foreground ink: line 603 against line 574), so in
    `end-alex/games.png` seven of nine first-view lines look like moves without a dot. *Wertheimer 1923, similarity: same look, same
    kind; a result and a task are grouped together.*
  - **[Minor] V-L2-003:** wraps that orphan a word: "locks Thu 8:00 / PM" (`mid-alex/games-whole.png`, Weekly Calls), "you were tied /
    2nd" and "your team was / 2nd" (`archived-riley/games-whole.png`). *Practitioner observation.*
- **Strengths:** no near-miss colours; the band line is the band's own ink, not a tag; the chip's italics are the only display type in a
  row, so the eye lands on the finish at the right edge every time.
- **Fixes:** the draft words take the display name; a won line stays muted (the green chip carries the win) or the bold is kept only
  where no move can be on screen, as the user chooses; a non-breaking space inside "8:00 PM" and between "tied" and its place.

## Layer 3, perception bias: 66/100 (fail)

- **Reasoning:** framing is honest and concrete: "1 point behind Jordan", "Lost to Riley by 2 points", "At risk" on the chip, "You won
  by 7 points" (R3, R4, R5 met mid-season and at the end). The bias risks are in redundancy and in a word that frames the wrong thing.
- **Violations:**
  - **[Major] V-L3-001:** "4 playing" frames a game by its headcount, not by what it asks, on 9 rows before the start; the grandma can't
    tell a pool from a bank (R4 unmet in that state). *Clark 2013: a label that predicts nothing about what comes next produces a
    prediction error on tap.*
  - **[Minor] V-L3-002:** the chip and the line say the same thing: "Out · 2 still in" beside "Out" (`mid-riley`, Guillotine); "Alex and
    Sam won · your team was 2nd" beside "2nd" (`end-riley`, Tribe Lineup); "1st · 1 life ahead of Sam" beside "2 lives" (`final-alex`,
    Nine Lives) opens on a bare place. *Practitioner observation.*
- **Strengths:** loss and gain are stated plainly with their size, never dramatized; "At risk" and "Out" are words, not colour alone
  (*Kahneman & Tversky 1979: the reference point here is the person just above or below, which the line names*).
- **Fixes:** first-night words before the start; drop a clause that repeats the chip ("2 still in", "Alex and Sam won", "1 life ahead
  of Sam").

## Layer 4, decision architecture: 58/100 (fail)

- **Reasoning:** the decision is which row to tap. Information scent is strong (each row names its game and opens it). The signal
  (yellow dot, bold move words) has a high d-prime where it appears, but the choice architecture places it by alphabet, not by need.
- **Violations:**
  - **[Major] V-L4-001:** the only due move is the 20th row in `mid-alex`, `final-alex`, `before-alex`. *Thaler & Sunstein 2008:
    ordering is choice architecture; the row that needs you should be the easiest to reach, and here it is the hardest.*
  - **[Minor] V-L4-002:** in the archive, finishes are inside sentences of differing length, so comparing "you were 3rd" down the column
    is a read, not a glance. *Green & Swets 1966: a finish at a fixed position (a chip) is a cleaner signal than one at a varying
    position in text.*
- **Strengths:** the move line leads with its verb and lock ("Pick who stays · locks Thu 8:00 PM", `before-riley/games.png`) and is the
  only yellow, so when it is on screen it is unmistakable; the ethics tests pass (no false urgency, no hidden state).
- **Fixes:** due rows first under each band; a muted chip on archived rows.

## Cross-layer patterns

- **One element, three layers:** the ordering of the Weekly Calls row is an L1 failure (not in the first view), an L4 failure (choice
  architecture by alphabet) and an L0 cost (memory carried across screens). One change fixes all three.
- **The band rule applied in one state, not its siblings:** the part removed "Finale next" from 18 rows (R1) but left "Ended Ep 13" on
  18 archive rows and "4 playing" on 9 rows before the start. The same mechanism, said once above, finishes R1 everywhere (L0, L3).
- **Backend mechanics surfaced (Learning 18), mildly:** "20 games start Ep 6" is the count the code computed (one game, Together, had
  already started in the fixture); the reader gets the system's tally, not their own situation.

## Overall: 67/100

Foundation 72, L1 62, L2 74, L3 66, L4 58: (72 × 1.5 + 62 + 74 + 66 + 58) / 5.5 = 66.9, rounded to 67. The part did what it set out to
do in mid, final and end: rows now read as different games, one fact each, in their own units. The remaining failure is where the one
thing that needs you sits, and the shared-fact rule not yet reaching the before-start and archive states.

## Top 3 fixes (highest impact)

1. **Due rows first under each show's band** (L1, L4, L0): Weekly Calls' "Make this week's two calls · locks Thu 8:00 PM" moves from
   row 20 to row 1 in mid-alex, final-alex and before-alex. Expected: L1 62 to about 75, L4 58 to about 72, overall to about 72.
2. **Before the start, the game's ask instead of "4 playing"** (L0, L3): nine rows in before-alex get Join In's words. Expected: L0 +4,
   L3 +8.
3. **Archive: "Ended Ep 13" once on the head, a muted chip for the finish, one fact a line** (L0, L2, L4): archived-riley's 20 rows.
   Expected: L0 +4, L2 +3, L4 +3.

## Dependency notes

No caps applied: Foundation is 72 (above 40), L1 is 62 (above 40), and no violation was rated critical. The five scores span 16 points
(58 to 74), just past the 15-point uniformity flag; the spread is real (L0 and L2 are craft, which is solid; L1 and L4 are placement,
which fails in the states with a move). Closest anchor: the "good" example (70), which this sits just under because a decision layer
fails in the states that matter most.

Not done here: the skill's HTML rebuild of the top fixes into the plugin's `corpus/validation/` folder and its insight-log entry, since
this check writes only its three review files.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*

## Changes asked for, ranked

1. `l7p6-after/mid-alex/games.png` (and final-alex, before-alex), Weekly Calls, "Make this week's two calls · locks Thu 8:00 PM": due
   rows first under the band.
2. `l7p6-after/before-alex/games-whole.png`, the nine "4 playing" rows: the game's ask in Join In's words.
3. `l7p6-after/archived-riley/games-whole.png`, the archive rows, "Ended Ep 13 · … · you were 3rd": "ended Ep 13" on the Archive head,
   a muted chip, one fact a line.
4. `l7p6-after/draft-riley/games.png`, Lineup League, "Waiting for alex to start the draft": "Alex".
5. `l7p6-after/end-alex/games.png`, the won lines ("You won by 7 points"): the move's bold kept for moves (the user's call).
6. `l7p6-after/mid-riley/games.png` Guillotine "Out · 2 still in", `end-riley` Tribe Lineup "· your team was 2nd", `final-alex` Nine
   Lives "1st ·": drop the clause the chip already says.
7. `l7p6-after/before-alex/games.png`, the band, "20 games start Ep 6": no count the reader must check against 21 rows.
8. `l7p6-after/mid-alex/games-whole.png`, Weekly Calls, "Thu 8:00 / PM": keep the time whole.
