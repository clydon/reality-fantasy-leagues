## Design health score

This was run in a single context (degraded from the skill's two isolated sub-agents): the check is itself a sub-agent that had
already read every frame, so the design review (Assessment A) was written down first and the detector (Assessment B) ran after it.
Browser overlays were not run: the sheet only renders on the seeded zt witness world behind a login, so the evidence is the 390 px
frames under `.ui-atlas/stories/game-types/l7p6-after*/` and `l7p6-before*/`, read against `src/new/couch/start-game.tsx` (YourGames,
lines 486 to 700). No snapshot was persisted to `.impeccable/critique/`, since this check writes only its three review files.

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 2 | The one due move (Weekly Calls, "Make this week's two calls · locks Thu 8:00 PM") is row 20 of 21 in mid-alex, final-alex and before-alex, two screens below the first view |
| 2 | Match system / real world | 3 | Units and names now read as people talk ("5 episodes survived", "Bank 1,047 · 380 ahead of Riley"); "4 playing" before the start and "Out · 2 still in" still don't |
| 3 | User control and freedom | 3 | Every row opens its game, the sheet closes, the Archive folds; nothing to undo here |
| 4 | Consistency and standards | 2 | "Alex's turn in the draft" above "Waiting for alex to start the draft" on one screen; a won line takes the move's bold white ink; the band rule that removed "Finale next" from 18 rows leaves "Ended Ep 13" on 18 archive rows |
| 5 | Error prevention | 3 | Little to get wrong on a list; the game name's `truncate` can cut a long name, against "full names never cut" |
| 6 | Recognition rather than recall | 3 | Each row says its own fact; the band's "20 games start Ep 6" over 21 rows asks the reader to find the one that doesn't |
| 7 | Flexibility and efficiency | 2 | Sports rows sort due first (start-game.tsx line 552); show rows keep their fixed order, so a person with 21 games scrolls to find the move |
| 8 | Aesthetic and minimalist design | 2 | Calm, one ink, good rhythm; but repeated texture survives in three states: "4 playing" on 9 rows before the start, "Ended Ep 13 ·" on 18 archive rows, three facts a line in the archive |
| 9 | Error recovery | 3 | A loading row shows a quiet bar, never a guess; with the hub read failed a row falls back to its name alone, which is honest |
| 10 | Help and documentation | 3 | The rows explain themselves; nothing on the sheet needs help text, and none is added |
| **Total** | | **26/40** | **Acceptable** (one point under Good) |

## Design specificity verdict

**Design review.** The sheet is authored for this product, not interchangeable. The show's art band with its name in the broadcast
display caps, the place chip in the wide italic score-bug face, the green chip for a win and the single yellow needs-you dot are
Prime Time's own vocabulary, and the row's line now speaks each game's unit (episodes survived, lives, lines, dollars, a bank). The
part's own change, the shared fact said once on the band ("Finale next", "20 games start Ep 6"), is the right structural move: compare
`l7p6-before/final-alex/games.png`, where 8 of 9 visible lines open "Finale next ·", with `l7p6-after/final-alex/games.png`, where every
line now opens with what is that game's alone. Mid-season the lines are one fact with a name ("1 point behind Jordan", "Tied with
Riley") where before they were two ("1 point behind Jordan · tied with 2 others").

What is not yet authored is order and grouping: show rows are a fixed alphabetical list, so the sheet's strongest signal (the one
yellow dot) lands wherever its game happens to fall alphabetically.

**Deterministic scan.** `impeccable detect --json src/new/couch/start-game.tsx` returned `[]` (exit 0): no anti-pattern hits in the
file. That agrees with the review on craft (no white blocks, no dashed styling, no decorative gradients beyond the art's scrim, no
second accent). The detector can't see copy or order, which is where every issue below sits; no false positives to discount.

**Visual overlays.** Not run (see the score's note); no overlay is visible anywhere.

## Overall impression

A real improvement in reading: mid, final and end now read as twenty different games, which they did not before. The biggest
remaining opportunity is not in the words of a row but in where the one row that needs you sits. After that, the same "said once
above" rule the band applies to "Finale next" should be applied to the two states it missed: before the start (where 9 rows still say
"4 playing") and the archive (where 18 rows open "Ended Ep 13 ·").

## What's working

- **The band carries the shared fact.** "Finale next" in white at 80 % under "ZT SURVIVOR", sentence case, no tag, no colour
  (`l7p6-after/final-alex/games.png`). It is placed by position on the art, not by a second yellow, so the dot stays the only yellow.
- **One fact a row in its own unit, with a name.** "Bank 1,047 · 380 ahead of Riley", "5 episodes survived", "Worth $106 · $74 behind
  Riley", "Tied 1st with Sam · 1 life ahead of Riley" (`l7p6-after/mid-alex/games-whole.png`). The data lover reads the margin; the
  grandma reads "ahead" or "behind".
- **The end says how it ended, with the margin.** "You won by 7 points" beside a green "1st", "Jordan won by 2 points" beside "2nd"
  (`l7p6-after/end-alex/games.png`). Close or clear is answered without a tap.

## Priority issues

- **[P1] The due move is off the first view.** In `l7p6-after/mid-alex`, `final-alex` and `before-alex` the only move, Weekly Calls
  ("Make this week's two calls · locks Thu 8:00 PM"), is the 20th of 21 rows. Grandma's first view (`games.png`) shows nine calm rows
  and no yellow at all. **Why:** the sheet's job (the shape) is to find one that needs you; the sheet's only yellow is invisible where it
  matters, and the sports rows below already sort due first (line 552), so the two halves of the sheet disagree. **Fix:** under each
  show's band, rows with a due move first (in deadline order), then the rest in their order; the shape listed "the order of rows" as
  untouched, so this goes to the user as a named choice. **Suggested command:** /impeccable layout.
- **[P1] Before the start, 9 rows still read "4 playing".** `l7p6-after/before-alex/games-whole.png`: Couch Cup, Lineup League, Pool
  Party, Best Ball Bash, Bingo Night, Cut & Redraft, Secret Roles, The Market and Weeks Won all say "4 playing", the same texture R1
  and R4 set out to remove, and a fact every game shares (everyone's four) is again said on each row. The words that say what each
  asks already exist: the Join In sheet (`l7p6-after/mid-casey/games.png`) reads "Draft who'll last longest", "Set your lineup each
  episode", "Pick who stays each episode". **Fix:** before the start, a row's line is the game's ask from the same source Join In
  uses; "4 playing" only where nothing else is known. **Suggested command:** /impeccable clarify.
- **[P1] The archive repeats what the band rule removed.** `l7p6-after/archived-riley/games-whole.png`: 18 of 20 archive rows open
  "Ended Ep 13 ·", and each line carries three facts ("Ended Ep 13 · Alex won by 7 points · you were 3rd"), three of which wrap to
  leave an orphan ("you were tied / 2nd" on Nine Lives and Race to 50, "your team was / 2nd" on Tribe Lineup). **Fix:** say the shared
  end once on the Archive head ("Archive · 20 games · ended Ep 13"), keep "Ended Ep 10" only on a row that differs (Race to 50,
  Guillotine's "Ended Ep 6"), and give archived rows the place chip in the muted tone so the line is one fact ("Alex won by 7 points").
  **Suggested command:** /impeccable distill.
- **[P2] A name in the wrong case on the draft.** `l7p6-after/draft-riley/games.png`: "Alex's turn in the draft" on Couch Cup, then
  "Waiting for alex to start the draft" on Lineup League (the draft-words title from `draftSoonWords`, line 598). Rule 8 of the deck:
  a name keeps its own case everywhere. Home's card behind the sheet has the same "Waiting for alex". **Fix:** the draft words take the
  person's display name, not the username. **Suggested command:** /impeccable clarify.
- **[P2] A won line takes the move's ink.** `l7p6-after/end-alex/games.png`: seven of the nine first-view lines are bold white ("You
  won by 7 points", "You won", "You won by 900"), the same weight and ink as a due move's line (line 603 against line 574). The green
  chip already marks the win; with the line also bold, a won row and a move row differ only by the small dot. **Fix:** keep the won
  line in the muted ink and let the green chip carry the win; or, if the user wants the celebration, keep the bold only at the end and
  never mid-season. Goes to the user as a named choice (they pick motion-rich wins over calm when close). **Suggested command:**
  /impeccable quieter.

## Persona red flags

**The grandma who watches Survivor (Joanna forgets).** Opens the sheet at mid-season to see if anything needs her: nine calm rows, no
yellow, closes it (`mid-alex/games.png`). The calls for the week are below. Before the start, the band says "20 games start Ep 6" and
she counts 21 rows; then nine rows say "4 playing", so she can't tell Pool Party from Couch Cup.

**The data lover (Andrew drives by).** Reads the margins and is well served mid-season. In the archive, three facts a line and "you
were tied 2nd" wrapping make the finishes hard to compare down the column; a muted chip on the right would line them up.

**The power user.** No way to see only games that need something; the dot's position depends on the alphabet. Sorting moves first
fixes it without a control.

**Accessibility.** Rows are 60 px, the Archive toggle 44 px; muted text (#9aa4b8 on #131824) is about 7:1. The dot is an `<i>` with
`aria-label="Needs you"` (line 570) and the move's words follow it, so the move isn't colour-only; a win is said in words as well as
green. No red flags beyond the order.

## Minor observations

- `l7p6-after/mid-alex/games-whole.png`, Weekly Calls: "locks Thu 8:00 PM" wraps between "8:00" and "PM". A non-breaking space between a
  time and its AM/PM.
- `l7p6-after/mid-riley/games.png`, Guillotine: "Out · 2 still in" beside the chip "Out" says Out twice; "2 still in" alone.
- `l7p6-after/end-riley/games-whole.png`, Tribe Lineup: "Alex and Sam won · your team was 2nd" beside the chip "2nd"; the second clause
  repeats the chip.
- `l7p6-after/final-alex/games.png`, Nine Lives: "1st · 1 life ahead of Sam" opens on a bare place beside the chip "2 lives"; the deck
  had "Tied 1st with Sam · …"; "1 life ahead of Sam" alone is enough when the chip is lives.
- `l7p6-after/before-alex/games.png`: the band says "20 games start Ep 6" over 21 rows because Together is already running. True, but
  it asks the reader to find the odd one; "Every game starts Ep 6" is not possible here, so consider dropping the count ("Most start
  Ep 6") or saying it only when every row shares it.
- Game names are `truncate` (line 616) and the band's show name too (line 647): every name in the witness world fits, but a 30-letter
  name beside a chip would be cut, against "full names never cut". Two lines for the name, like the fact.
- `l7p6-after/draft-*`: the band is black (the Draft Night fixture has no art); a fixture gap, not the design's.
- The frames show the Archive open; the fold's closed state ("Archive · 20 games" with the chevron right) is not in a frame.

## Questions to consider

- What if a show's rows that need you came first under its band, the way the sports rows already do? (Options: due first under each
  band; a "Needs you" group above all shows; keep the order and rely on Home's strip.)
- Should a win be bold on the row at the end, or does the green chip say enough? (Options: bold line and green chip at the end only;
  green chip alone; both everywhere a win shows.)
- Does an archived row need its finish as a chip, or is a sentence the right register for the past? (Options: muted chip and one-fact
  line; keep the sentence but drop "Ended Ep 13" to the head.)

Questions were not asked live: the session is unattended. They are left above for the user.

## Changes asked for, ranked

1. `l7p6-after/mid-alex/games.png` (and final-alex, before-alex), Weekly Calls, "Make this week's two calls · locks Thu 8:00 PM": move a
   show's due rows to the top under its band (the user's call, since the shape kept the order).
2. `l7p6-after/before-alex/games-whole.png`, the nine "4 playing" rows (Couch Cup, Lineup League, Pool Party, Best Ball Bash, Bingo
   Night, Cut & Redraft, Secret Roles, The Market, Weeks Won): say what each asks, from Join In's words.
3. `l7p6-after/archived-riley/games-whole.png`, every archive row, "Ended Ep 13 · … · you were 3rd": "Ended Ep 13" once on the Archive
   head, a muted chip for the finish, one fact a line.
4. `l7p6-after/draft-riley/games.png`, Lineup League, "Waiting for alex to start the draft": "Alex".
5. `l7p6-after/end-alex/games.png`, the won lines ("You won by 7 points"): muted ink, the green chip carries the win (the user's call).
6. `l7p6-after/mid-riley/games.png`, Guillotine, "Out · 2 still in": "2 still in".
7. `l7p6-after/end-riley/games-whole.png`, Tribe Lineup, "Alex and Sam won · your team was 2nd": "Alex and Sam won".
8. `l7p6-after/mid-alex/games-whole.png`, Weekly Calls, "Thu 8:00 / PM": keep a time whole on one line.
9. `l7p6-after/before-alex/games.png`, the band, "20 games start Ep 6": a band line the reader doesn't have to count against.
